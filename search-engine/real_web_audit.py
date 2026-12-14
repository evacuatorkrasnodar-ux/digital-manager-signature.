"""V155: explicit authorized-site quality audit. Never publishes the index."""
import argparse
import collections
import hashlib
import json
import os
import re
import statistics
import tempfile
import time
from pathlib import Path
from urllib.parse import urlsplit
from index_manager import run
from index import search

def audit(seed, queries, max_pages=30):
    origin = urlsplit(seed)
    if origin.scheme != "https" or not origin.hostname or origin.username or origin.password:
        raise ValueError("Use an authorized HTTPS site")
    if not 1 <= max_pages <= 30:
        raise ValueError("Pilot limit: 1..30")
    report = {"version": "V155", "site": origin.netloc, "production_changed": False,
              "ok": False, "errors": [], "queries": []}
    old_mode = os.environ.get("SEYVEO_SEARCH_RANK_MODE")
    try:
        with tempfile.TemporaryDirectory(prefix="seyveo-v155-") as tmp:
            first, second = Path(tmp)/"first", Path(tmp)/"refresh"
            start = time.perf_counter()
            report["crawl"] = run(seed, first, max_pages=max_pages, delay=2)
            report["crawl_seconds"] = round(time.perf_counter()-start, 3)
            rows = []
            with (first/"pages.jsonl").open(encoding="utf-8") as stream:
                for line in stream:
                    rows.append(json.loads(line))
            groups = collections.Counter()
            lengths, russian = [], 0
            for row in rows:
                normalized = " ".join(row["text"].casefold().split())
                groups[hashlib.sha256(normalized.encode("utf-8")).hexdigest()] += 1
                lengths.append(len(row["text"]))
                russian += bool(re.search("[а-яё]", normalized))
            report["quality"] = {
                "documents": len(rows),
                "exact_duplicate_text_extra_pages": sum(n-1 for n in groups.values()),
                "pages_with_cyrillic": russian,
                "missing_titles": sum(not r["title"].strip() for r in rows),
                "median_text_characters": statistics.median(lengths),
                "short_text_pages_under_200_characters": sum(n<200 for n in lengths)
            }
            db = str(first/"seyveo-index.sqlite")
            for q in queries:
                outputs, timings = {}, {}
                for mode in ("legacy", "direct", "auto"):
                    os.environ["SEYVEO_SEARCH_RANK_MODE"] = mode
                    t = time.perf_counter()
                    outputs[mode] = search(db, q)
                    timings[mode] = round((time.perf_counter()-t)*1000, 3)
                parity = outputs["legacy"] == outputs["direct"] == outputs["auto"]
                report["queries"].append({"query": q, "ms": timings, "count": len(outputs["auto"]),
                    "parity": parity, "top_results": [{"url": x["url"], "title": x["label"]} for x in outputs["auto"][:5]]})
            # Verify fresh-capture skipping and rebuilt snapshot integrity;
            # this is not a forced conditional HTTP revalidation.
            report["refresh"] = run(seed, second, previous_dir=first,
                                    max_pages=max_pages, delay=2, min_age=86400)
            report["fresh_refresh_test"] = report["refresh"]["refresh"].get("fresh", 0) == len(rows)
            report["ok"] = (report["fresh_refresh_test"] and
                            all(q["parity"] for q in report["queries"]))
    except Exception as exc:
        report["errors"].append(type(exc).__name__ + ": " + str(exc))
    finally:
        if old_mode is None:
            os.environ.pop("SEYVEO_SEARCH_RANK_MODE", None)
        else:
            os.environ["SEYVEO_SEARCH_RANK_MODE"] = old_mode
    return report

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", default="SEYVEO_Browser_V155_audit.json")
    args = parser.parse_args()
    seed = input("Authorized HTTPS site (example: https://your-site.example/): ").strip()
    if input("Do you have permission to crawl this site? Type YES: ").strip() != "YES":
        print("Cancelled. No network requests made.")
        raise SystemExit(1)
    raw = input("Search queries separated by semicolons (or Enter for defaults): ").strip()
    queries = [q.strip()[:400] for q in raw.split(";") if q.strip()][:12] or ["музыка", "звук", "контакты", "SEYVEO"]
    try:
        report = audit(seed, queries)
    except ValueError as exc:
        report = {"version": "V155", "ok": False, "production_changed": False, "errors": [str(exc)]}
    Path(args.output).write_text(json.dumps(report, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    print("Report: "+args.output)
    raise SystemExit(0 if report["ok"] else 1)
