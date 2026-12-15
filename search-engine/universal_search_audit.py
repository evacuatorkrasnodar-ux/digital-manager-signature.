"""V159: heterogeneous HTML fixtures plus a second authorized live sandbox.
No publication, no JavaScript execution, no new dependencies.
"""
import json
import os
import sqlite3
import tempfile
import time
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit, urljoin
import crawler
from index import search
from index_manager import run
from quality_integration_audit import offline, FLAG
from search_quality_audit import write_index

# Independently specified useful terms and forbidden chrome terms.
FIXTURES = [
    ("shop", "Интернет-магазин", """<title>Усилитель Aurora</title>
      <div role="banner">баннермаркер</div><main><h1>Усилитель Aurora</h1>
      <p>Мощность 120 Вт</p><p>Цена 24900 рублей</p><p>Гарантия два года</p>
      <div class="advertisement">рекламамаркер</div></main>""",
      ["120 Вт","24900 рублей","Гарантия"], ["баннермаркер","рекламамаркер"],
      ["усилитель Aurora","24900 рублей"]),
    ("news", "Новости", """<title>Открытие обсерватории</title>
      <header class="site-header">шапкамаркер</header><article>
      <header><h1>Открытие обсерватории</h1><time>15 декабря 2026</time></header>
      <p>Новый телескоп исследует галактики.</p><footer>Автор: редакция</footer>
      </article><footer class="site-footer">подвалмаркер</footer>""",
      ["15 декабря 2026","телескоп","Автор: редакция"], ["шапкамаркер","подвалмаркер"],
      ["открытие обсерватории","телескоп галактики"]),
    ("encyclopedia","Энциклопедия", """<title>Резонанс</title><main>
      <nav>оглавлениемаркер</nav><h1>Резонанс</h1>
      <p>Колебания усиливаются при совпадении частот.</p>
      <table><tr><th>Величина</th><td>Герц</td></tr></table>
      <p>Примечание: механические системы.</p></main>""",
      ["совпадении частот","Герц","механические системы"], ["оглавлениемаркер"],
      ["резонанс","механические системы"]),
    ("docs","Техническая документация", """<title>SQLite backup</title>
      <div class="site-navigation">менюмаркер</div><article>
      <h1>SQLite backup</h1><p>Use a separate database file.</p>
      <pre><code>sqlite3 source.db ".backup copy.db"</code></pre>
      <p>Verify integrity before migration.</p></article>""",
      ["sqlite3 source.db","backup copy.db","Verify integrity"], ["менюмаркер"],
      ["SQLite backup","integrity migration"]),
    ("forum","Форум", """<title>Настройка сабвуфера</title><div role="main">
      <article><h2>Вопрос</h2><p>Как выбрать частоту среза?</p></article>
      <article><h2>Ответ</h2><p>Измерьте фазу и задержку.</p></article>
      <div aria-hidden="true">скрытыймаркер</div></div>""",
      ["частоту среза","фазу и задержку","Ответ"], ["скрытыймаркер"],
      ["настройка сабвуфера","фазу задержку"]),
    ("plain","Страница без main", """<title>Старинный город</title>
      <div><h1>Старинный город</h1><p>Каменный мост через реку.</p></div>
      <script>scriptmarker</script><style>stylemarker</style>""",
      ["Каменный мост"], ["scriptmarker","stylemarker"], ["каменный мост"]),
    ("broken","Неполная разметка", """<title>Садовые растения</title>
      <main><div hidden><span>невидимыймаркер</div><p>Можжевельник и сосна</p></main>""",
      ["Можжевельник и сосна"], ["невидимыймаркер"], ["садовые растения"]),
    ("links","Ссылки и вложенный текст", """<title>Горный маршрут</title>
      <div role="navigation"><a href="/news">linkmarker</a></div>
      <main><p>Маршрут через <b>перевал</b> и долину.</p>
      <a href="/plain">Карта тропы</a></main>""",
      ["перевал","Карта тропы"], ["linkmarker"], ["горный маршрут","карта тропы"])
]

def universal(root):
    root.mkdir()
    rows, checks = [], []
    def check(name, passed):
        checks.append({"name":name,"ok":bool(passed)})
    with patch.dict(os.environ,{FLAG:"1"}):
        for key, label, html, required, forbidden, queries in FIXTURES:
            row, links = crawler.page_record("https://example.org/"+key,html,{})
            rows.append(row)
            for term in required:
                check(key+":retain:"+term,term in row["text"])
            for term in forbidden:
                check(key+":exclude:"+term,term not in row["text"])
            if key=="links":
                check("navigation remains discoverable",set(links)=={"/news","/plain"})
        db=root/"universal.sqlite"
        write_index(db,rows)
        for key,label,html,required,forbidden,queries in FIXTURES:
            for q in queries:
                result=search(str(db),q)
                check("search:"+q,bool(result and result[0]["url"].endswith("/"+key)
                                       and not result[0]["partial"]))
        for q in ("баннермаркер","скрытыймаркер","scriptmarker","zzqnotfoundx"):
            check("no false result:"+q,not search(str(db),q))
        with closing(sqlite3.connect(db)) as conn:
            check("integrity",conn.execute("PRAGMA integrity_check").fetchone()[0]=="ok")
            check("all eight documents indexed",conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]==len(FIXTURES))
    return {"types":[x[1] for x in FIXTURES],"passed":sum(x["ok"] for x in checks),
            "total":len(checks),"checks":checks,"scope":"synthetic HTML, not real commercial/news sites"}

def second_site(root):
    seed="https://quotes.toscrape.com/"
    original=crawler.page_record
    def restricted(url,raw,stamps):
        row,links=original(url,raw,stamps)
        # Public static pages only, no login, API or off-site requests.
        allowed=[]
        for link in links:
            try:
                p=urlsplit(urljoin(url,link))
                if (p.scheme=="https" and p.netloc=="quotes.toscrape.com"
                    and not p.query and (p.path=="/" or p.path.startswith(("/page/","/tag/","/author/")))):
                    allowed.append(link)
            except ValueError:
                continue
        print("Captured",url,flush=True)
        return row,allowed
    with patch.dict(os.environ,{FLAG:"1"}),patch.object(crawler,"page_record",restricted):
        build=run(seed,root,max_pages=25,delay=2)
        db=str(root/"seyveo-index.sqlite")
        cases=[]
        for q in ["Albert Einstein","Jane Austen","Marilyn Monroe","Mark Twain","love","life","books","zzqnotfoundx"]:
            start=time.perf_counter()
            rows=search(db,q)
            ms=(time.perf_counter()-start)*1000
            cases.append({"query":q,"ms":round(ms,3),"count":len(rows),
                "top":[{"title":x["label"],"url":x["url"]} for x in rows[:3]],
                "partial":rows[0]["partial"] if rows else None})
        return {"build":build,"queries":cases,"negative_control_ok":cases[-1]["count"]==0,
                "scope":"authorized static quotes sandbox; author/topic relevance not independently graded"}

if __name__=="__main__":
    report={"version":"V159","ok":False,"production_changed":False,"errors":[]}
    try:
        with tempfile.TemporaryDirectory(prefix="seyveo-v159-") as tmp:
            root=Path(tmp)
            with patch.dict(os.environ,{FLAG:"0"}):
                result=unittest.TextTestRunner(verbosity=1).run(
                    unittest.defaultTestLoader.loadTestsFromNames(["test_index","test_crawler"]))
            report["regression"]={"total":result.testsRun,"ok":result.wasSuccessful()}
            assert result.wasSuccessful()
            report["integration"]=offline(root/"integration")
            report["universal"]=universal(root/"universal")
            print("Universal fixtures:",report["universal"]["passed"],"/",report["universal"]["total"],flush=True)
            print("Second authorized live sandbox: up to 25 pages.",flush=True)
            report["live"]=second_site(root/"quotes")
            report["ok"]=(report["universal"]["passed"]==report["universal"]["total"]
                          and report["live"]["negative_control_ok"])
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    path=Path("SEYVEO_Browser_V159_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
