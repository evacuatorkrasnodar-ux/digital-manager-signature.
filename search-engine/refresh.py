"""Refresh authorized HTTPS seeds sequentially; no automatic startup."""
import argparse
import tempfile
import time
from pathlib import Path
from crawler import crawl
from index import build

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("seed", help="HTTPS site you have permission to crawl")
    parser.add_argument("--db", default=str(Path(__file__).with_name("seyveo-index.sqlite")))
    parser.add_argument("--max-pages", type=int, default=5)
    parser.add_argument("--interval", type=int, default=3600)
    parser.add_argument("--once", action="store_true")
    args = parser.parse_args()
    db = Path(args.db).resolve()
    lock = db.with_suffix(db.suffix + ".refresh-lock")
    try:
        lock.mkdir()
    except FileExistsError:
        parser.error("Refresh lock exists; check for another worker before removing it")
    try:
        while True:
            ok = False
            try:
                with tempfile.TemporaryDirectory() as tmp:
                    pages = Path(tmp) / "pages.jsonl"
                    crawl(args.seed, pages, max(1, min(args.max_pages, 30)), 5)
                    if pages.stat().st_size:
                        build(db, pages)
                        print("SEYVEO refresh OK", flush=True)
                        ok = True
                    else:
                        print("No pages collected; index unchanged", flush=True)
            except Exception as exc:
                print("Refresh failed:", type(exc).__name__, str(exc), flush=True)
            if args.once:
                return 0 if ok else 1
            time.sleep(max(3600, args.interval))
    except KeyboardInterrupt:
        return 0
    finally:
        lock.rmdir()

if __name__ == "__main__":
    raise SystemExit(main())
