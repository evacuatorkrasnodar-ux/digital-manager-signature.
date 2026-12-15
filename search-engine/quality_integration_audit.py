"""V158: test the actual opt-in quality integration, without publishing an index."""
import argparse
import json
import os
import sqlite3
import tempfile
import time
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
import crawler
from index import search
from index_manager import run
from search_quality_audit import selftest, extended_test

FLAG = "SEYVEO_SEARCH_QUALITY"
SITE = "https://example.org/"
PAGES = {
    "/": '<title>Home</title><div role="navigation"><a href="/a">Музыка</a><a href="/copy">Copy</a><a href="/b">Other</a></div><article>Главная страница</article>',
    "/a": '<title>Акустика | Demo</title><div class="side_categories">музыка реклама</div><article><header>Настройка</header>Полезная акустика<footer>Автор статьи</footer></article>',
    "/copy": '<title>Акустика | Demo</title><div class="side_categories">музыка реклама</div><article><header>Настройка</header>Полезная акустика<footer>Автор статьи</footer></article>',
    "/b": '<title>Музыка | Demo</title><main>Музыкальные инструменты</main>'
}
def offline(root):
    root.mkdir()
    pages = dict(PAGES)
    calls = []
    def fetch(url, delay, html_only=False, conditional=None):
        from urllib.parse import urlsplit
        path = urlsplit(url).path
        calls.append(path)
        if path == "/robots.txt":
            return "User-agent: *\nDisallow: /blocked\n", "text/plain", {}
        return pages[path], "text/html", {}
    with patch.object(crawler,"fetch",side_effect=fetch):
        with patch.dict(os.environ,{FLAG:"0"}):
            legacy = run(SITE,root/"legacy",max_pages=10)
        with patch.dict(os.environ,{FLAG:"1"}):
            improved = run(SITE,root/"clean",max_pages=10)
            assert improved["captured_documents"] == 4 and improved["documents"] == 3
            assert improved["aliases"] == [{"duplicate":SITE+"copy","kept":SITE+"a"}]
            assert legacy["documents"] == 4
            snapshot = [json.loads(x) for x in (root/"clean"/"pages.jsonl").read_text(encoding="utf-8").splitlines()]
            assert len(snapshot)==4
            a = next(x for x in snapshot if x["url"]==SITE+"a")
            assert "реклама" not in a["text"] and "Автор статьи" in a["text"]
            db = str(root/"clean"/"seyveo-index.sqlite")
            assert search(db,"акустика")[0]["url"]==SITE+"a"
            assert not search(db,"реклама")
            pages["/copy"]='<title>Новый документ</title><main>уникальныймаркер</main>'
            refreshed=run(SITE,root/"refreshed",previous_dir=root/"clean",max_pages=10,min_age=0)
            assert refreshed["documents"]==4 and not refreshed["aliases"]
            assert search(str(root/"refreshed"/"seyveo-index.sqlite"),"уникальныймаркер")[0]["url"]==SITE+"copy"
        with patch.dict(os.environ,{FLAG:"0"}):
            rollback=run(SITE,root/"rollback",previous_dir=root/"clean",max_pages=10,min_age=86400)
            assert rollback["documents"]==4
    with patch.dict(os.environ,{FLAG:"1"}):
        row,links=crawler.page_record(SITE,'<div class="advertisement">Единственный текст</div>',{})
        assert row["text"]=="Единственный текст"
        p=crawler.Page(clean=True)
        p.feed('<div role="navigation"><a href="/a">Link</a></div><main>Content</main>')
        assert "/a" in p.links and "Link" not in p.body
        language=extended_test(root)
        assert language["passed"]==language["total"]
    return {"ok":True,"checks":["legacy build","clean build","full source retention","alias tracking",
        "navigation discovery","content preservation","changed duplicate reappears","rollback rebuild","empty-clean fallback"],
        "language":language,"scope":"mock HTTPS responses and constructed language fixtures"}

def live(root):
    with patch.dict(os.environ,{FLAG:"1"}):
        result=run("https://books.toscrape.com/",root,max_pages=100,delay=2)
        db=str(root/"seyveo-index.sqlite")
        targets={"books":"books_1","music":"music_14","travel":"travel_2","science":"science_22",
                 "history":"history_32","science fiction":"science-fiction_16","sports and games":"sports-and-games_17",
                 "historical fiction":"historical-fiction_4","parenting":"parenting_28","religion":"religion_12",
                 "art":"art_25","business":"business_35"}
        with closing(sqlite3.connect(db)) as conn:
            urls={r[0] for r in conn.execute("SELECT url FROM pages")}
        tests=[]
        for q,category in targets.items():
            present=any("/"+category+"/" in u for u in urls)
            start=time.perf_counter()
            rows=search(db,q)
            ms=(time.perf_counter()-start)*1000
            with patch.dict(os.environ,{FLAG:"0"}):
                legacy=search(db,q)
            assert {r["url"] for r in rows}=={r["url"] for r in legacy}
            tests.append({"query":q,"ms":round(ms,3),"target_present":present,
                          "top":rows[0]["label"] if rows else None,
                          "top1_correct":bool(rows and "/"+category+"/" in rows[0]["url"]) if present else None})
        return {"build":result,"queries":tests,"assessed":sum(t["target_present"] for t in tests),
                "correct":sum(t["top1_correct"] is True for t in tests),
                "note":"Ranking rollback compared on identical cleaned index; restoring removed duplicate captures requires rebuilding."}

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--books-demo",action="store_true")
    args=parser.parse_args()
    report={"version":"V158","ok":False,"production_changed":False,"errors":[]}
    try:
        with tempfile.TemporaryDirectory(prefix="seyveo-v158-") as tmp:
            root=Path(tmp)
            with patch.dict(os.environ,{FLAG:"0"}):
                suite=unittest.defaultTestLoader.loadTestsFromNames(["test_index","test_crawler"])
                reg=unittest.TextTestRunner(verbosity=1).run(suite)
            report["regression"]={"total":reg.testsRun,"failures":len(reg.failures),"errors":len(reg.errors),"ok":reg.wasSuccessful()}
            assert reg.wasSuccessful()
            report["offline"]=offline(root/"offline")
            print("Offline integration checks passed.",flush=True)
            if args.books_demo:
                print("Authorized Books to Scrape sandbox: up to 100 pages.",flush=True)
                report["live"]=live(root/"live")
            report["ok"]=True
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    path=Path("SEYVEO_Browser_V158_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
