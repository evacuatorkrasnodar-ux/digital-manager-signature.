"""Build and query the SEYVEO local search index using Python and SQLite FTS5."""
import argparse
import json
import re
import sqlite3
from contextlib import closing
import time
import math
from urllib.parse import urlsplit

def build(db, source):
    with closing(sqlite3.connect(db)) as conn, conn:
        conn.execute("CREATE VIRTUAL TABLE IF NOT EXISTS pages USING fts5(url UNINDEXED, title, text, tokenize='unicode61')")
        conn.execute("CREATE TABLE IF NOT EXISTS page_meta(url TEXT PRIMARY KEY, fetched_at REAL, archive INTEGER NOT NULL DEFAULT 0)")
        if "archive" not in {row[1] for row in conn.execute("PRAGMA table_info(page_meta)")}:
            conn.execute("ALTER TABLE page_meta ADD COLUMN archive INTEGER NOT NULL DEFAULT 0")
        with open(source, encoding="utf-8") as file:
            for line in file:
                try:
                    item = json.loads(line)
                    url = item["url"]
                    parsed = urlsplit(url)
                    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
                        continue
                    title = str(item.get("title", ""))[:300]
                    body = str(item.get("text", ""))[:100000]
                except (ValueError, KeyError, TypeError, AttributeError):
                    continue
                try:
                    fetched = float(item.get("fetched_at", 0))
                    if not math.isfinite(fetched) or not 0 < fetched <= time.time():
                        fetched = None
                except (ValueError, TypeError, OverflowError):
                    fetched = None
                previous = conn.execute("SELECT fetched_at,archive FROM page_meta WHERE url=?", (url,)).fetchone()
                # Archive imports must not overwrite live or newer captures.
                # A legacy entry without a known date is also protected.
                if item.get("archive") is True:
                    if fetched is None:
                        continue
                    exists = conn.execute("SELECT 1 FROM pages WHERE url=? LIMIT 1", (url,)).fetchone()
                    if exists and (not previous or not previous[1] or previous[0] is None or previous[0] >= fetched):
                        continue
                elif previous and not previous[1] and previous[0] is not None and (fetched is None or previous[0] > fetched):
                    continue
                conn.execute("DELETE FROM pages WHERE url=?", (url,))
                conn.execute("INSERT INTO pages(url,title,text) VALUES(?,?,?)", (url,title,body))
                conn.execute("INSERT OR REPLACE INTO page_meta(url,fetched_at,archive) VALUES(?,?,?)", (url,fetched,int(item.get("archive") is True)))

def search(db, query, limit=20):
    terms = re.findall(r"[^\W_]+", query[:400], flags=re.UNICODE)[:12]
    if not terms:
        return []
    terms = list(dict.fromkeys(t.casefold() for t in terms))
    expression = " AND ".join('"' + term + '"*' for term in terms)
    limit = max(1,min(int(limit),50))
    with closing(sqlite3.connect(db)) as conn, conn:
        has_meta = conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='page_meta'").fetchone()
        stamp = "m.fetched_at" if has_meta else "NULL"
        archived = "m.archive" if has_meta and "archive" in {row[1] for row in conn.execute("PRAGMA table_info(page_meta)")} else "NULL"
        join = " LEFT JOIN page_meta m ON m.url=pages.url" if has_meta else ""
        sql = ("SELECT pages.url,title,snippet(pages,2,'','',' … ',24),bm25(pages,0,5,1)," + stamp + "," + archived +
               " FROM pages" + join + " WHERE pages MATCH ? ORDER BY bm25(pages,0,5,1) LIMIT ?")
        rows = list(conn.execute(sql,(expression, min(250,limit*5))))
        partial = False
        if not rows and len(terms)>1:
            partial = True
            rows = list(conn.execute(sql,(" OR ".join('"' + t + '"*' for t in terms),min(250,limit*5))))
    if not rows:
        return []
    peak = max(1e-12,max(-row[3] for row in rows))
    now = time.time()
    results = []
    for url,title,snippet,rank,fetched,archived in rows:
        title_words = re.findall(r"[^\W_]+",title.casefold())
        coverage = sum(any(w.startswith(t) for w in title_words) for t in terms)/len(terms)
        exact = " ".join(terms) in " ".join(title_words)
        freshness = math.exp(-max(0,now-fetched)/(30*86400)) if fetched else 0
        score = 0.75*(-rank/peak)+0.15*coverage+0.07*exact+0.03*freshness
        results.append({"url":url,"label":title or urlsplit(url).hostname,"snippet":snippet,
                        "score":round(score,6),"partial":partial,"fetched_at":fetched,"archive":bool(archived)})
    return sorted(results,key=lambda x:(-x["score"],x["url"]))[:limit]

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", default="seyveo-index.sqlite")
    sub = parser.add_subparsers(dest="command", required=True)
    b = sub.add_parser("build")
    b.add_argument("source")
    q = sub.add_parser("search")
    q.add_argument("query")
    q.add_argument("--limit", type=int, default=20)
    args = parser.parse_args()
    if args.command == "build":
        build(args.db,args.source)
    else:
        print(json.dumps(search(args.db,args.query,args.limit),ensure_ascii=False,indent=2))
