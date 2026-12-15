"""V116: one-command, isolated crawl/refresh and index build.

Only crawl authorized HTTPS sites. Output must be a NEW directory.
No automatic promotion into the running browser's index.
"""
import argparse
import json
import math
import os
import hashlib
import unicodedata
import shutil
import sqlite3
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit

from crawler import crawl, refresh
from index import build, MAX_RECORD_BYTES


def validate_snapshot(path, origin):
    urls = set()
    with Path(path).open("rb") as stream:
        while True:
            line = stream.readline(MAX_RECORD_BYTES + 1)
            if not line:
                break
            if len(line) > MAX_RECORD_BYTES:
                raise ValueError("Oversized capture")
            row = json.loads(line.decode("utf-8"))
            if not isinstance(row, dict):
                raise ValueError("Invalid capture")
            url = row.get("url")
            if not isinstance(url, str) or not 0 < len(url) <= 8192:
                raise ValueError("Invalid URL")
            p = urlsplit(url)
            if p.scheme != "https" or p.netloc != origin.netloc or p.fragment or url in urls:
                raise ValueError("Foreign or duplicate URL")
            if not isinstance(row.get("title"), str) or not isinstance(row.get("text"), str) or not row["text"].strip():
                raise ValueError("Missing document text")
            if len(row["title"]) > 300 or len(row["text"]) > 100000:
                raise ValueError("Document exceeds index limits")
            stamp = row.get("fetched_at")
            if type(stamp) not in (int, float) or not math.isfinite(stamp) or stamp <= 0:
                raise ValueError("Missing capture date")
            urls.add(url)
            if len(urls) > 1000:
                raise ValueError("Snapshot exceeds 1000 documents")
    if not urls:
        raise ValueError("No usable documents; index not published")
    return urls


def deduplicate_snapshot(snapshot, destination):
    """Deduplicate a NEW index only; retain all captures for future refresh."""
    def normalized(value):
        return unicodedata.normalize("NFC", " ".join(value.split()))
    seen, aliases, kept = {}, [], set()
    with Path(snapshot).open(encoding="utf-8") as source, Path(destination).open("x", encoding="utf-8") as out:
        for line in source:
            row = json.loads(line)
            parsed = urlsplit(row["url"])
            key = (parsed.scheme, parsed.netloc, parsed.query, bool(row.get("archive")),
                   hashlib.sha256(json.dumps([normalized(row["title"]), normalized(row["text"])],
                                             ensure_ascii=False).encode("utf-8")).digest())
            if key in seen:
                aliases.append({"duplicate": row["url"], "kept": seen[key]})
            else:
                seen[key] = row["url"]
                kept.add(row["url"])
                out.write(line)
    return kept, aliases


def run(seed, output_dir, previous_dir=None, max_pages=30, delay=2, min_age=0):
    origin = urlsplit(seed)
    if origin.scheme != "https" or not origin.hostname or origin.username or origin.password:
        raise ValueError("An authorized HTTPS seed is required")
    if type(max_pages) is not int or not 1 <= max_pages <= 1000:
        raise ValueError("max_pages must be 1..1000")
    if not math.isfinite(delay) or delay < 2:
        raise ValueError("delay must be at least two seconds")
    if not math.isfinite(min_age) or not 0 <= min_age <= 30*86400:
        raise ValueError("min_age must be 0..2592000 seconds")
    previous = Path(previous_dir)/"pages.jsonl" if previous_dir is not None else None
    if previous is not None:
        validate_snapshot(previous, origin)
    out = Path(output_dir)
    out.mkdir(exist_ok=False)
    try:
        snapshot, db = out/"pages.jsonl", out/"seyveo-index.sqlite"
        if previous is None:
            crawl(seed, snapshot, max_pages, delay)
            stats = {}
        else:
            stats = refresh(seed, previous, snapshot, max_pages, delay, min_age=min_age)
        urls = validate_snapshot(snapshot, origin)
        captured_count = len(urls)
        quality = os.environ.get("SEYVEO_SEARCH_QUALITY") == "1"
        aliases = []
        if quality:
            index_source = out/"indexed-pages.jsonl"
            urls, aliases = deduplicate_snapshot(snapshot, index_source)
            build(str(db), index_source)
            index_source.unlink()
        else:
            build(str(db), snapshot)
        with closing(sqlite3.connect(db)) as conn:
            actual = {row[0] for row in conn.execute("SELECT url FROM pages")}
            count = conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
            if actual != urls or count != len(urls):
                raise RuntimeError("Indexed documents differ from snapshot")
            if conn.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise RuntimeError("Index integrity check failed")
            with conn:
                conn.execute("INSERT INTO pages(pages) VALUES('integrity-check')")
        report = {"schema":1,"mode":"refresh" if previous is not None else "crawl",
                  "documents":count,"database_bytes":db.stat().st_size,
                  "integrity":"ok","refresh":stats,"production_changed":False,
                  "notes":"Separate snapshot and rebuilt index; retained captures may be stale."}
        if quality:
            report.update({"quality_mode":True,"captured_documents":captured_count,"aliases":aliases})
        (out/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        return report
    except BaseException:
        shutil.rmtree(out)
        raise


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("seed")
    p.add_argument("--output-dir",required=True)
    p.add_argument("--previous-dir")
    p.add_argument("--max-pages",type=int,default=30)
    p.add_argument("--delay",type=float,default=2)
    p.add_argument("--min-age",type=float,default=0)
    args = p.parse_args()
    print(json.dumps(run(args.seed,args.output_dir,args.previous_dir,args.max_pages,args.delay,args.min_age),ensure_ascii=False,indent=2))
