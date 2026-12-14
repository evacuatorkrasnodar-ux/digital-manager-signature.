"""V157 expanded quality audit. No production index or ranking changes."""
import argparse
import hashlib
import json
import os
import re
import tempfile
import time
import unicodedata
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
    def normalized(value):
        return unicodedata.normalize("NFC", " ".join(value.split()))
    for row in rows:
        parsed = urlsplit(row["url"])
        # Preserve query parameters and case-sensitive content differences.
        key = (parsed.scheme, parsed.netloc, parsed.query,
               hashlib.sha256(json.dumps([normalized(row["title"]),normalized(row["text"])],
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

def extended_test(root):
    db = root/"extended.sqlite"
    docs = [
        ("sound","Домашняя акустика","Настройка домашней акустики и звука"),
        ("music","Музыка","Музыка и музыкальные инструменты"),
        ("calc","Расчёт мощности","Расчёт мощности усилителя"),
        ("sqlite","SQLite JSON","База данных SQLite JSON"),
        ("map","Карта","Карта местности"),
        ("karma","Карма","Карма и философия"),
        ("literal","ghbdtn","ghbdtn exact identifier"),
        ("history","История России","История России и архивы")
    ]
    write_index(db,[{"url":"https://example.org/"+u,"title":t,"text":b} for u,t,b in docs])
    cases=[
        ("домашняя акустика","sound",None,False),
        ("музыка","music",None,False),
        ("история России","history",None,False),
        ("расчет мощности","calc",None,False),
        ("SQLite JSON","sqlite",None,False),
        ("frecnbrf","sound","акустика",False),
        ("vepsrf","music","музыка",False),
        ("ыйдшеу","sqlite","sqlite",False),
        ("акустка","sound","акустика",False),
        ("акуситка","sound","акустика",False),
        ("акусттика","sound","акустика",False),
        ("sqltie JSON","sqlite","sqlite json",False),
        ("ghbdtn","literal",None,False),
        ("SQLite JSON unknownterm","sqlite",None,True),
        ("карпа",None,None,False),
        ("zzqnotfoundx",None,None,False),
        ("!!!",None,None,False)
    ]
    results=[]
    for q, target, corrected, partial in cases:
        found=exact_title_first(search(str(db),q),q)
        row=found[0] if found else None
        actual=row["url"].rsplit("/",1)[-1] if row else None
        passed=(actual==target and (row is None or
            (row.get("corrected_query")==corrected and bool(row.get("partial"))==partial)))
        results.append({"query":q,"expected":target,"actual":actual,
                        "expected_correction":corrected,"correction":row.get("corrected_query") if row else None,
                        "partial":row.get("partial") if row else None,"ok":passed})
    a={"url":"https://example.org/a","title":"Расчёт","text":"Точный текст"}
    variants=[a,dict(a,url="https://example.org/copy",text="Точный   текст"),
              dict(a,url="https://example.org/a?id=2"),dict(a,url="https://example.org/other",text="точный текст")]
    kept,aliases=unique_rows(variants)
    assert len(kept)==3 and len(aliases)==1
    return {"passed":sum(x["ok"] for x in results),"total":len(results),
            "cases":results,"duplicate_guards":True,"scope":"constructed independent fixtures"}

def audit(seed, queries, demo):
    report={"version":"V157","site":urlsplit(seed).netloc,"ok":False,
            "production_changed":False,"errors":[],"queries":[]}
    original=crawler.page_record
    captures={}
    try:
        with tempfile.TemporaryDirectory(prefix="seyveo-v157-") as tmp:
            root=Path(tmp)
            report["offline"]=selftest(root)
            report["extended_offline"]=extended_test(root)
            def capture(url,raw,stamps):
                row,links=original(url,raw,stamps)
                try:
                    candidate=clean_record(url,raw,stamps)
                except (ValueError,UnicodeError):
                    candidate=None
                captures[url]=candidate or row
                print("Captured",len(captures),"/ 100",flush=True)
                return row,links
            with patch.object(crawler,"page_record",capture):
                report["crawl"]=run(seed,root/"baseline",max_pages=100,delay=2)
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
            expected={"books":"books_1","music":"music_14","travel":"travel_2","science":"science_22","science fiction":"science-fiction_16","history":"history_32","sports and games":"sports-and-games_17","historical fiction":"historical-fiction_4","parenting":"parenting_28","religion":"religion_12","art":"art_25","business":"business_35"}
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
            assessed=[q for q in report["queries"] if q["expected_page_captured"]]
            report["top1"]={"assessed":len(assessed),"before":sum(q["before_top1_correct"] for q in assessed),"after":sum(q["after_top1_correct"] for q in assessed)}
            report["ok"]=report["extended_offline"]["passed"]==report["extended_offline"]["total"]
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
    report=audit("https://books.toscrape.com/",["books","music","travel","science","history","science fiction","sports and games","historical fiction","parenting","religion","art","business","travel books","science books","zzqnotfoundx"],True)
    path=Path("SEYVEO_Browser_V157_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
