"""V156 experimental quality audit. No production index or ranking changes."""
import argparse
import hashlib
import json
import os
import re
import tempfile
import time
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit
import crawler
from index_manager import run
from index import build, search

class CleanPage(crawler.Page):
    """Exclude explicitly identified site chrome, retaining discovery links."""
    def handle_starttag(self, tag, attrs):
        super().handle_starttag(tag, attrs)
        if tag in self.VOID:
            return
        attrs = dict(attrs)
        role = (attrs.get("role") or "").strip().lower()
        classes = set((attrs.get("class") or "").lower().split())
        ident = (attrs.get("id") or "").lower()
        # Explicit navigation/sidebar and advertising markers, not generic
        # substring matches. Article headers and footers remain intact.
        chrome = (role in {"navigation", "search", "complementary", "banner", "contentinfo"}
                  or bool(classes & {"side_categories", "breadcrumb", "site-navigation",
                                      "site-footer", "site-header", "advertisement"})
                  or ident in {"site-navigation", "site-footer", "site-header"})
        if chrome:
            name, hidden, _, main, head, title = self._stack[-1]
            self._stack[-1] = (name, hidden, True, main, head, title)

def clean_record(url, raw, stamps):
    page = CleanPage()
    page.feed(raw)
    page.close()
    # If extraction is too aggressive, retain original extraction.
    text = " ".join(" ".join(page.body).split())
    if not text:
        return None
    return {"url": url, "title": " ".join(" ".join(page.title).split())[:300],
            "text": text[:100000], "fetched_at": time.time(), **stamps}

def unique_rows(rows):
    """Only merge same-origin, same-title, same-text captures in this pilot."""
    seen, out, aliases = {}, [], []
    for row in rows:
        key = (urlsplit(row["url"]).netloc,
               hashlib.sha256(json.dumps([row["title"],row["text"]],
                         ensure_ascii=False).encode("utf-8")).digest())
        if key in seen:
            aliases.append({"duplicate": row["url"], "kept": seen[key]})
        else:
            seen[key] = row["url"]
            out.append(row)
    return out, aliases

def title_key(text):
    # A pipe-delimited site name is not the page's main title.
    return " ".join(re.findall(r"[^\W_]+", text.split("|",1)[0].casefold()))

def exact_title_first(rows, query):
    key = title_key(query)
    return sorted(rows, key=lambda row: not (
        key and not row.get("partial") and not row.get("corrected_query")
        and title_key(row["label"]) == key))

def write_index(path, rows):
    source = path.with_suffix(".jsonl")
    with source.open("x", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row,ensure_ascii=False)+"\n")
    build(str(path), source)

def selftest(root):
    html = """<title>Наука | Demo</title><div class="side_categories">
    <a href="/music">Музыка</a></div><article><header>Заголовок</header>
    <p>Научные открытия и исследования</p><footer>Автор статьи</footer>
    <div class="advertisement">Купить рекламу</div></article>"""
    p = CleanPage()
    p.feed(html)
    p.close()
    text = " ".join(p.body)
    assert "/music" in p.links and "Музыка" not in text
    assert "Заголовок" in text and "Автор статьи" in text and "исследования" in text
    assert "Купить рекламу" not in text
    a = clean_record("https://example.org/science",html,{})
    b = dict(a,url="https://example.org/science-copy")
    c = dict(a,url="https://example.org/other",title="Другая статья")
    rows, aliases = unique_rows([a,b,c])
    assert len(rows)==2 and len(aliases)==1
    db = root/"russian.sqlite"
    rows = [a, {"url":"https://example.org/music","title":"Музыка | Demo",
               "text":"Музыкальные инструменты и акустика"},
            {"url":"https://example.org/history","title":"История | Demo",
               "text":"История России и исторические события"}]
    write_index(db,rows)
    checks=[]
    for q, suffix in [("наука","science"),("музыка","music"),("история","history"),("акустика","music")]:
        result=exact_title_first(search(str(db),q),q)
        assert result and result[0]["url"].endswith("/"+suffix),q
        checks.append(q)
    assert not search(str(db),"zzqnotfoundx")
    return {"ok":True,"russian_queries":checks,"scope":"local constructed HTML fixtures, not a Russian website"}

def audit(seed, queries, demo):
    report={"version":"V156","site":urlsplit(seed).netloc,"ok":False,
            "production_changed":False,"errors":[],"queries":[]}
    original=crawler.page_record
    captures={}
    try:
        with tempfile.TemporaryDirectory(prefix="seyveo-v156-") as tmp:
            root=Path(tmp)
            report["offline"]=selftest(root)
            def capture(url,raw,stamps):
                row,links=original(url,raw,stamps)
                try:
                    candidate=clean_record(url,raw,stamps)
                except (ValueError,UnicodeError):
                    candidate=None
                captures[url]=candidate or row
                print("Captured",len(captures),"/ 30",flush=True)
                return row,links
            with patch.object(crawler,"page_record",capture):
                report["crawl"]=run(seed,root/"baseline",max_pages=30,delay=2)
            with (root/"baseline"/"pages.jsonl").open(encoding="utf-8") as f:
                baseline=[json.loads(line) for line in f]
            cleaned=[captures[row["url"]] for row in baseline]
            deduped,aliases=unique_rows(cleaned)
            db=root/"clean.sqlite"
            write_index(db,deduped)
            report["quality"]={"before_documents":len(baseline),"after_documents":len(deduped),
                "aliases":aliases,"before_text_chars":sum(len(r["text"]) for r in baseline),
                "after_text_chars":sum(len(r["text"]) for r in deduped),
                "before_index_bytes":report["crawl"]["database_bytes"],"after_index_bytes":db.stat().st_size,
                "live_cyrillic_pages":sum(bool(re.search("[а-яёА-ЯЁ]",r["text"])) for r in deduped)}
            expected={"books":"books_1","music":"music_14","travel":"travel_2","science":"science_22"}
            for q in queries:
                t=time.perf_counter()
                before=search(str(root/"baseline"/"seyveo-index.sqlite"),q)
                old_ms=(time.perf_counter()-t)*1000
                t=time.perf_counter()
                after=exact_title_first(search(str(db),q),q)
                new_ms=(time.perf_counter()-t)*1000
                target=expected.get(q) if demo else None
                present=bool(target and any("/"+target+"/" in r["url"] for r in baseline))
                def top(rows):
                    return [{"url":r["url"],"title":r["label"]} for r in rows[:5]]
                report["queries"].append({"query":q,"before_ms":round(old_ms,3),"after_ms":round(new_ms,3),
                    "before_count":len(before),"after_count":len(after),"before_top":top(before),"after_top":top(after),
                    "expected_category":target,"expected_page_captured":present,
                    "before_top1_correct":bool(before and "/"+target+"/" in before[0]["url"]) if present else None,
                    "after_top1_correct":bool(after and "/"+target+"/" in after[0]["url"]) if present else None})
            report["ok"]=True
            report["note"]="Audit completed; quality metrics are observations, not a guarantee of relevance. No publication."
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
    return report

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--books-demo",action="store_true",help="run authorized Books to Scrape sandbox pilot")
    args=p.parse_args()
    if not args.books_demo:
        p.error("Use --books-demo for this explicit sandbox test")
    report=audit("https://books.toscrape.com/",["books","music","travel","science","history","zzqnotfoundx"],True)
    path=Path("SEYVEO_Browser_V156_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
