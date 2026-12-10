"""Run explicitly on the local PC with authorized HTTPS seeds."""
import argparse
import json
import os
from pathlib import Path
import tempfile
import time
from crawler import crawl
from index import build

ROOT = Path(__file__).resolve().parent

def refresh(seeds, pages, delay):
    with tempfile.TemporaryDirectory(dir=ROOT) as temp:
        for i, seed in enumerate(seeds):
            try:
                output = Path(temp) / f"{i}.jsonl"
                crawl(seed, str(output), pages, delay)
                if output.stat().st_size:
                    build(str(ROOT / "seyveo-index.sqlite"), str(output))
            except Exception as exc:
                print("Refresh skipped:", type(exc).__name__, flush=True)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seeds", required=True, help="JSON file containing authorized HTTPS URLs")
    parser.add_argument("--interval", type=int, default=3600)
    parser.add_argument("--pages", type=int, default=30)
    parser.add_argument("--delay", type=float, default=5)
    parser.add_argument("--once", action="store_true")
    args = parser.parse_args()
    seeds = json.loads(Path(args.seeds).read_text(encoding="utf-8"))
    if not isinstance(seeds, list) or not seeds or len(seeds) > 20 or not all(isinstance(s, str) and s.startswith("https://") for s in seeds):
        parser.error("Provide 1–20 authorized HTTPS seeds")
    lock = ROOT / ".crawler-worker.lock"
    try:
        fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError:
        parser.error("Worker lock exists. Verify no worker is running before removing it.")
    try:
        with os.fdopen(fd, "w") as file:
            file.write(str(os.getpid()))
        while True:
            refresh(seeds, max(1,min(args.pages,100)), max(5,args.delay))
            if args.once:
                break
            time.sleep(max(1800,args.interval))
    except KeyboardInterrupt:
        pass
    finally:
        lock.unlink(missing_ok=True)

if __name__ == "__main__":
    main()
