"""Sayvi research pipeline: crawl authorized HTTPS sites, index them, store evidence candidates."""
import argparse, json, re, sqlite3, sys, tempfile
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"search-engine"))
from crawler import crawl
from index import build
DB=Path(__file__).with_name("knowledge.sqlite")
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("seed",help="HTTPS site you own or are authorized to crawl")
    p.add_argument("--max-pages",type=int,default=5)
    p.add_argument("--delay",type=float,default=5)
    a=p.parse_args()
    u=urlsplit(a.seed)
    if u.scheme!="https" or not u.hostname or u.username or u.password or u.query or u.fragment:
        p.error("Provide a clean authorized HTTPS site URL")
    limit=max(1,min(a.max_pages,10))
    with tempfile.TemporaryDirectory() as d:
        archive=Path(d)/"pages.jsonl"
        crawl(a.seed,archive,limit,max(5,a.delay))
        if not archive.exists() or archive.stat().st_size==0:
            raise SystemExit("No pages collected; no knowledge was added.")
        build(str(ROOT/"search-engine"/"seyveo-index.sqlite"),str(archive))
        c=sqlite3.connect(DB)
        c.execute("CREATE TABLE IF NOT EXISTS sources(url TEXT PRIMARY KEY,title TEXT NOT NULL,content TEXT NOT NULL,fetched_at REAL)")
        c.execute("""CREATE TABLE IF NOT EXISTS candidates(
          id INTEGER PRIMARY KEY,url TEXT NOT NULL,title TEXT NOT NULL,excerpt TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending_review',created_at TEXT NOT NULL,
          UNIQUE(url,excerpt))""")
        added=0
        with archive.open(encoding="utf-8") as src:
            for line in src:
                try: page=json.loads(line)
                except json.JSONDecodeError: continue
                url=page.get("url","")
                title=str(page.get("title",""))[:300]
                body=str(page.get("text",""))[:100000]
                c.execute("INSERT OR REPLACE INTO sources VALUES(?,?,?,?)",(url,title,body,page.get("fetched_at")))
                sentences=[x.strip() for x in re.split(r"(?<=[.!?])\s+|\n+",body) if len(x.strip())>=80]
                for excerpt in sentences[:80]:
                    cur=c.execute("INSERT OR IGNORE INTO candidates(url,title,excerpt,status,created_at) VALUES(?,?,?,'pending_review',datetime('now'))",(url,title,excerpt[:1200]))
                    added+=cur.rowcount
        c.commit()
        print("Pages indexed and stored:",c.execute("SELECT COUNT(*) FROM sources").fetchone()[0])
        print("New evidence candidates awaiting review:",added)
        print("Knowledge status: pending_review; no facts auto-approved and no model weights changed.")
        c.close()
if __name__=="__main__": main()
