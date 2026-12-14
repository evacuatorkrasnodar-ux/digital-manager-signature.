"""V98: opt-in, offline performance check on a temporary synthetic index.

Run from repository root: python search-engine/benchmark.py --pages 10000
No production database, network access, background jobs or extra dependencies.
"""
import argparse
import json
import math
import platform
import sqlite3
import tempfile
import time
import tracemalloc
from pathlib import Path
from contextlib import closing
from index import build, search, compact


def timed(call):
    start, cpu = time.perf_counter(), time.process_time()
    result = call()
    return result, {"wall_ms": round((time.perf_counter()-start)*1000, 3),
                    "cpu_ms": round((time.process_time()-cpu)*1000, 3)}


def summarize(samples):
    ordered = sorted(samples)
    def percentile(p):
        return round(ordered[max(0, math.ceil(len(ordered)*p)-1)], 3)
    return {"samples": len(ordered), "p50_ms": percentile(.5),
            "p95_ms": percentile(.95), "max_ms": percentile(1)}


def benchmark(pages=1000, repeats=10):
    if not 100 <= pages <= 50000 or not 1 <= repeats <= 100:
        raise ValueError("pages: 100..50000, repeats: 1..100")
    with tempfile.TemporaryDirectory(prefix="seyveo-bench-") as temp:
        root = Path(temp)
        db, source = root/"test.sqlite", root/"pages.jsonl"
        topics = ("акустика", "музыка", "браузер", "календарь",
                  "радио", "наушники", "документы", "поиск")
        with source.open("w", encoding="utf-8") as stream:
            for i in range(pages):
                topic = topics[i % len(topics)]
                row = {"url": "https://example.invalid/"+str(i),
                       "title": topic+" doc"+str(i).zfill(6),
                       "text": ("Настройка и полезные материалы "+topic+" ")*20,
                       "fetched_at": 1700000000}
                stream.write(json.dumps(row, ensure_ascii=False)+"\n")

        _, initial = timed(lambda: build(str(db), source))
        size_initial = db.stat().st_size
        _, unchanged = timed(lambda: build(str(db), source))
        size_repeat = db.stat().st_size
        with closing(sqlite3.connect(db)) as conn:
            count = conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
            integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
        if count != pages or integrity != "ok":
            raise RuntimeError("index integrity or document count mismatch")

        queries = {
            "unique": ("doc000000", lambda rows: len(rows)==1 and rows[0]["url"].endswith("/0")),
            "common": ("акустика", lambda rows: bool(rows) and not any(r["partial"] for r in rows)),
            "missing": ("zznomatch987654321", lambda rows: not rows),
            "partial": ("акустика zznomatch987654321", lambda rows: bool(rows) and all(r["partial"] for r in rows)),
        }
        results = {}
        for name, (query, check) in queries.items():
            # One warm-up, followed by separate timed calls. No server cache.
            if not check(search(str(db), query)):
                raise RuntimeError("unexpected search result: "+name)
            wall, cpu = [], []
            for _ in range(repeats):
                rows, timing = timed(lambda: search(str(db), query))
                if not check(rows):
                    raise RuntimeError("unexpected search result: "+name)
                wall.append(timing["wall_ms"])
                cpu.append(timing["cpu_ms"])
            results[name] = {"wall": summarize(wall), "cpu": summarize(cpu),
                             "result_count": len(rows)}

        # V105: maintenance runs on this temporary database only.
        # Compare complete returned records, not just result counts.
        before_compact = {name: search(str(db), query)
                          for name, (query, _) in queries.items()}
        _, maintenance = timed(lambda: compact(str(db)))
        size_compacted = db.stat().st_size
        after_compact = {name: search(str(db), query)
                         for name, (query, _) in queries.items()}
        if before_compact != after_compact:
            raise RuntimeError("compaction changed search results")
        with closing(sqlite3.connect(db)) as conn:
            if conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0] != pages:
                raise RuntimeError("compaction changed document count")

        # Separate pass: tracing must not distort the latency measurements.
        tracemalloc.start()
        try:
            search(str(db), queries["common"][0])
            _, python_peak = tracemalloc.get_traced_memory()
        finally:
            tracemalloc.stop()
        rss = None
        try:
            import resource
            peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
            rss = peak if platform.system()=="Darwin" else peak*1024
        except (ImportError, AttributeError, OSError):
            pass
        # V106: paired storage comparison on the same input and runner.
        # Build a legacy rowid metadata table explicitly; do not touch real data.
        legacy = root/"legacy.sqlite"
        with closing(sqlite3.connect(legacy)) as conn, conn:
            conn.execute("CREATE TABLE page_meta(url TEXT PRIMARY KEY,fetched_at REAL,archive INTEGER NOT NULL DEFAULT 0)")
        build(str(legacy), source)
        compact(str(legacy))
        if {name: search(str(legacy), query) for name, (query, _) in queries.items()} != after_compact:
            raise RuntimeError("metadata layout changed search results")
        legacy_bytes = legacy.stat().st_size
        def storage_profile(path):
            with closing(sqlite3.connect(path)) as conn:
                try:
                    return dict(conn.execute("SELECT name,sum(pgsize) FROM dbstat GROUP BY name"))
                except sqlite3.OperationalError:
                    return None
        storage = {"legacy_compacted_bytes": legacy_bytes,
                   "new_compacted_bytes": size_compacted,
                   "saved_bytes": legacy_bytes-size_compacted,
                   "results_unchanged": True,
                   "legacy_objects_bytes": storage_profile(legacy),
                   "new_objects_bytes": storage_profile(db)}
        return {"schema": 1, "dataset": "synthetic-v1",
                "python": platform.python_version(), "sqlite": sqlite3.sqlite_version,
                "platform": platform.platform(), "pages": pages, "repeats": repeats,
                "integrity": integrity, "initial_build": initial, "unchanged_import": unchanged,
                "database_bytes_initial": size_initial, "database_bytes_repeat": size_repeat,
                "compaction": {**maintenance, "database_bytes_after": size_compacted,
                               "saved_bytes": size_repeat-size_compacted,
                               "results_unchanged": True},
                "storage_comparison": storage,
                "queries": results, "python_query_peak_allocated_bytes": python_peak,
                "process_lifetime_peak_rss_bytes": rss,
                "notes": ["Synthetic data only; not a live web or browser benchmark.",
                          "Wall and CPU times exclude process launch and HTTP.",
                          "Python traced memory excludes native SQLite allocations.",
                          "RSS is process lifetime peak; null when unsupported."]}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pages", type=int, default=1000)
    parser.add_argument("--repeats", type=int, default=10)
    args = parser.parse_args()
    print(json.dumps(benchmark(args.pages,args.repeats), ensure_ascii=False, indent=2))
