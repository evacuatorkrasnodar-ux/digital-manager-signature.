"""V160: bounded, isolated multi-site index generations. Single writer.
Only local, previously authorized captures are imported. No crawling here.
"""
import argparse
import json
import os
import re
import shutil
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit
from index import build, search
from index_manager import validate_snapshot, deduplicate_snapshot

MAX_SITES = 8

def current(store):
    store = Path(store).resolve()
    data = json.loads((store/"CURRENT.json").read_text(encoding="utf-8"))
    name = data["generation"]
    if not isinstance(name,str) or not re.fullmatch(r"generation-[a-zA-Z0-9_-]+",name):
        raise ValueError("Invalid generation name")
    path = store/name/"seyveo-index.sqlite"
    if not path.is_file():
        raise FileNotFoundError("Current generation is missing")
    return path

def assemble(store, sources, retain_sources=False, max_generation_bytes=None):
    """Build new generation, verify, then atomically replace CURRENT pointer.
    sources: [(authorized HTTPS origin URL, path to pages.jsonl), ...].
    All source snapshots remain untouched. Caller supplies complete source list.
    Old generations retained; no implicit deletion. Not a production publisher.
    """
    sources = list(sources)
    if not 1 <= len(sources) <= MAX_SITES:
        raise ValueError("Supply 1..8 independent site snapshots")
    store = Path(store).resolve()
    store.mkdir(parents=True,exist_ok=True)
    lock = store/".writer.lock"
    lock.mkdir()  # fail closed if another writer or stale lock exists
    generation = None
    pointer_tmp = None
    published = False
    try:
        generation = Path(tempfile.mkdtemp(prefix="generation-",dir=store))
        merged = generation/"combined.jsonl"
        expected, sites, domains = set(), [], set()
        with merged.open("xb") as target:
            for i,(seed,source) in enumerate(sources):
                origin = urlsplit(seed)
                if (origin.scheme!="https" or not origin.hostname or origin.username
                    or origin.password or origin.netloc in domains):
                    raise ValueError("Distinct authorized HTTPS origins required")
                domains.add(origin.netloc)
                source = Path(source)
                if retain_sources:
                    saved = generation/("source-"+str(i)+".jsonl")
                    shutil.copyfile(source,saved)
                    source = saved
                captured = validate_snapshot(source,origin)
                cleaned = generation/("site-"+str(i)+".jsonl")
                kept,aliases = deduplicate_snapshot(source,cleaned)
                if not kept or not kept <= captured or expected & kept:
                    raise RuntimeError("Invalid merged URL set")
                expected.update(kept)
                with cleaned.open("rb") as stream:
                    for line in stream:
                        target.write(line.rstrip(b"\r\n")+b"\n")
                cleaned.unlink()
                sites.append({"origin":origin.netloc,"captured":len(captured),
                              "indexed":len(kept),"aliases":aliases})
                if retain_sources:
                    sites[-1].update({"seed":seed,"snapshot":source.name})
        db=generation/"seyveo-index.sqlite"
        build(str(db),merged)
        with closing(sqlite3.connect(db)) as conn:
            count=conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
            actual={r[0] for r in conn.execute("SELECT url FROM pages")}
            if count!=len(expected) or actual!=expected:
                raise RuntimeError("Merged index does not match verified sources")
            if conn.execute("PRAGMA integrity_check").fetchone()[0]!="ok":
                raise RuntimeError("SQLite integrity check failed")
            with conn:
                conn.execute("INSERT INTO pages(pages) VALUES('integrity-check')")
        merged.unlink()
        report={"schema":1,"generation":generation.name,"sites":sites,
                "documents":count,"database_bytes":db.stat().st_size,"integrity":"ok"}
        with (generation/"report.json").open("x",encoding="utf-8") as f:
            json.dump(report,f,ensure_ascii=False,indent=2)
            f.flush()
            os.fsync(f.fileno())
        if max_generation_bytes is not None:
            if sum(p.stat().st_size for p in generation.iterdir() if p.is_file()) > max_generation_bytes:
                raise ValueError("Generation exceeds configured disk budget")
        fd,name=tempfile.mkstemp(prefix=".current-",dir=store)
        pointer_tmp=Path(name)
        with os.fdopen(fd,"w",encoding="utf-8") as f:
            json.dump({"generation":generation.name},f)
            f.flush()
            os.fsync(f.fileno())
        os.replace(pointer_tmp,store/"CURRENT.json")
        published=True
        return report
    finally:
        if pointer_tmp is not None:
            pointer_tmp.unlink(missing_ok=True)
        if generation is not None and not published:
            shutil.rmtree(generation)
        lock.rmdir()

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("store")
    p.add_argument("--source",nargs=2,action="append",metavar=("HTTPS_ORIGIN","PAGES_JSONL"))
    p.add_argument("--query")
    args=p.parse_args()
    if args.source and args.query is not None:
        p.error("Choose build or search")
    if args.source:
        result=assemble(args.store,args.source)
    elif args.query is not None:
        result=search(str(current(args.store)),args.query)
    else:
        p.error("Supply --source or --query")
    print(json.dumps(result,ensure_ascii=False,indent=2))
