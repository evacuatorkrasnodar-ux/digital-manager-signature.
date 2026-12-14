"""V111: bounded live-web pilot using openly licensed Python documentation.

Default: temporary files, no publication and no production index changes.
To retain a separate pilot database locally, pass --output-dir NEW_DIRECTORY.
Python documentation: PSF License Version 2, copyright Python Software Foundation.
The license page is included in the capture; retain the license and notices.
"""
import argparse
import json
import sqlite3
import tempfile
import time
from pathlib import Path
from contextlib import closing

from crawler import crawl
from index import build, search

BASE = "https://docs.python.org/3/"
PAGES = ("license.html", "library/sqlite3.html", "library/json.html",
         "library/urllib.robotparser.html", "library/hashlib.html",
         "library/gzip.html", "library/zipfile.html", "library/pathlib.html",
         "library/tempfile.html", "library/collections.html")
CHECKS = {"sqlite3": "library/sqlite3.html",
          "JSONEncoder": "library/json.html",
          "RobotFileParser": "library/urllib.robotparser.html",
          "hashlib sha256": "library/hashlib.html",
          "gzip GzipFile": "library/gzip.html",
          "zipfile ZipFile": "library/zipfile.html",
          "pathlib Path": "library/pathlib.html",
          "tempfile TemporaryDirectory": "library/tempfile.html",
          "collections deque": "library/collections.html"}

def run(root):
    root = Path(root)
    combined = root / "pages.jsonl"
    db = root / "seyveo-index.sqlite"
    count = 0
    with combined.open("x", encoding="utf-8") as out:
        for i, path in enumerate(PAGES):
            capture = root / ("capture-%d.jsonl" % i)
            # One exact page per invocation; crawler checks robots.txt,
            # waits at least two seconds and refuses redirects.
            crawl(BASE + path, capture, max_pages=1, delay=2)
            records = [json.loads(line) for line in capture.read_text(encoding="utf-8").splitlines()]
            if len(records) != 1 or records[0]["url"] != BASE + path or not records[0]["text"].strip():
                raise RuntimeError("No valid capture: " + path)
            out.write(json.dumps(records[0], ensure_ascii=False) + "\n")
            count += 1
            capture.unlink()
    build(str(db), combined)
    with closing(sqlite3.connect(db)) as conn:
        actual = conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
        if actual != count or conn.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise RuntimeError("Index integrity or document count mismatch")
    checks = {}
    for query, path in CHECKS.items():
        start = time.perf_counter()
        rows = search(str(db), query)
        elapsed_ms = round((time.perf_counter() - start) * 1000, 3)
        ranks = [i for i, row in enumerate(rows, 1) if row["url"] == BASE + path and not row["partial"]]
        if not ranks or ranks[0] > 3:
            raise RuntimeError("Expected page not found: " + query)
        checks[query] = {"expected_url": BASE + path, "rank": ranks[0], "result_count": len(rows), "search_ms": elapsed_ms}
    if search(str(db), "seyveopilotnomatch987654321"):
        raise RuntimeError("Unexpected result for absent term")
    return {"documents": count, "database_bytes": db.stat().st_size,
            "integrity": "ok", "checks": checks, "missing_query": "ok",
            "top1": sum(row["rank"] == 1 for row in checks.values()),
            "top3": sum(row["rank"] <= 3 for row in checks.values()),
            "mean_reciprocal_rank": round(sum(1 / row["rank"] for row in checks.values()) / len(checks), 4),
            "source": BASE, "license": BASE+"license.html",
            "notes": "Live pilot only; no broad crawl, no production index, no raw pages in logs."}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, help="new directory for retained pilot data")
    args = parser.parse_args()
    if args.output_dir:
        args.output_dir.mkdir(parents=False, exist_ok=False)
        result = run(args.output_dir)
    else:
        with tempfile.TemporaryDirectory(prefix="seyveo-real-web-") as directory:
            result = run(directory)
    print(json.dumps(result, ensure_ascii=False, indent=2))
