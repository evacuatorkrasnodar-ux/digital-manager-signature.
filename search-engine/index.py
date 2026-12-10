"""Build and query the SEYVEO local search index using Python and SQLite FTS5."""
import argparse
import json
import re
import sqlite3
from urllib.parse import urlsplit

def build(db, source):
    with sqlite3.connect(db) as conn:
        conn.execute("CREATE VIRTUAL TABLE IF NOT EXISTS pages USING fts5(url UNINDEXED, title, text, tokenize='unicode61')")
        with open(source, encoding="utf-8") as file:
            for line in file:
                try:
                    item = json.loads(line)
                    url = item["url"]
                    if urlsplit(url).scheme != "https" or not urlsplit(url).hostname:
                        continue
                    title = str(item.get("title", ""))[:300]
                    body = str(item.get("text", ""))[:100000]
                except (ValueError, KeyError, TypeError, AttributeError):
                    continue
                conn.execute("DELETE FROM pages WHERE url=?", (url,))
                conn.execute("INSERT INTO pages(url,title,text) VALUES(?,?,?)", (url,title,body))

def search(db, query, limit=20):
    terms = re.findall(r"[^\W_]+", query[:400], flags=re.UNICODE)[:12]
    if not terms:
        return []
    expression = " AND ".join('"' + term + '"*' for term in terms)
    with sqlite3.connect(db) as conn:
        rows = conn.execute(
            "SELECT url,title,snippet(pages,2,'','',' … ',24),bm25(pages,0,5,1) "
            "FROM pages WHERE pages MATCH ? ORDER BY bm25(pages,0,5,1) LIMIT ?",
            (expression,max(1,min(int(limit),50))))
        return [{"url":u,"label":t or urlsplit(u).hostname,"snippet":s,"score":-rank}
                for u,t,s,rank in rows]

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
