"""V161 persistent pilot memory. Explicit local commands, single writer.
Only use with authorized HTTPS sources. Not the browser's production index.
"""
import argparse
import json
import math
import os
import re
import shutil
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit
from crawler import fresh_capture
from index import search
from index_manager import run, validate_snapshot
from multi_site_index import assemble, current

FLAG="SEYVEO_SEARCH_QUALITY"
BUDGET=64*1024*1024
MAX_GENERATIONS=2
NAME=re.compile(r"generation-[a-zA-Z0-9_-]+")

@contextmanager
def writer(store):
    store=Path(store).resolve()
    store.mkdir(parents=True,exist_ok=True)
    lock=store/".memory.lock"
    lock.mkdir()
    try:
        yield store
    finally:
        lock.rmdir()

def generations(store):
    return [p for p in Path(store).iterdir() if NAME.fullmatch(p.name)
            and p.is_dir() and not p.is_symlink()]

def sources(store):
    folder=current(store).parent
    report=json.loads((folder/"report.json").read_text(encoding="utf-8"))
    out=[]
    for site in report["sites"]:
        seed=site["seed"]
        name=site["snapshot"]
        if not re.fullmatch(r"source-[0-7]\.jsonl",name):
            raise ValueError("Invalid snapshot name")
        path=folder/name
        if path.is_symlink():
            raise ValueError("Unexpected snapshot symlink")
        validate_snapshot(path,urlsplit(seed))
        out.append((seed,path))
    return out

def status(store):
    store=Path(store).resolve()
    db=current(store)
    report=json.loads((db.parent/"report.json").read_text(encoding="utf-8"))
    now=time.time()
    sites=[]
    for seed,path in sources(store):
        count=fresh=0
        with path.open(encoding="utf-8") as f:
            for line in f:
                count+=1
                fresh+=fresh_capture(json.loads(line),now,86400)
        sites.append({"seed":seed,"captured":count,"fresh_24h":fresh})
    return {"generation":db.parent.name,"documents":report["documents"],"sites":sites,
            "generation_count":len(generations(store)),
            "stored_bytes":sum(p.stat().st_size for g in generations(store)
                               for p in g.iterdir() if p.is_file()),
            "generation_budget_bytes":BUDGET,"max_generations":MAX_GENERATIONS}

def publish(store, inputs):
    if len(generations(store))>=MAX_GENERATIONS:
        raise RuntimeError("Backup limit reached; run explicit offline prune first")
    return assemble(store,inputs,retain_sources=True,max_generation_bytes=BUDGET)

def initialize(store, inputs):
    with writer(store) as root:
        if (root/"CURRENT.json").exists():
            raise FileExistsError("Memory already initialized")
        return publish(root,inputs)

def refresh_site(store, seed, max_pages=30, min_age=86400):
    if type(max_pages) is not int or not 1<=max_pages<=1000 or not math.isfinite(min_age) or not 0<=min_age<=30*86400:
        raise ValueError("Invalid refresh limits")
    with writer(store) as root:
        old=sources(root)
        matches=[i for i,(s,_) in enumerate(old) if s==seed]
        if len(matches)!=1:
            raise ValueError("Choose an existing exact seed from status")
        i=matches[0]
        now=time.time()
        count=fresh=0
        with old[i][1].open(encoding="utf-8") as f:
            for line in f:
                count+=1
                fresh+=fresh_capture(json.loads(line),now,min_age)
        if count==fresh:
            return {"changed":False,"reason":"all captures fresh","documents":count}
        if len(generations(root))>=MAX_GENERATIONS:
            raise RuntimeError("Backup limit reached; run explicit offline prune first")
        with tempfile.TemporaryDirectory(prefix="seyveo-refresh-") as tmp:
            out=Path(tmp)/"site"
            with patch.dict(os.environ,{FLAG:"1"}):
                # index_manager requires a previous directory named pages.jsonl.
                previous=Path(tmp)/"previous"
                previous.mkdir()
                shutil.copyfile(old[i][1],previous/"pages.jsonl")
                result=run(seed,out,previous_dir=previous,max_pages=max_pages,min_age=min_age)
            old[i]=(seed,out/"pages.jsonl")
            report=publish(root,old)
            return {"changed":True,"refresh":result,"generation":report}

def prune(store):
    """Explicit OFFLINE operation. Stop readers before invoking.
    Retain current generation; delete only other valid generation directories.
    """
    with writer(store) as root:
        keep=current(root).parent
        removed=[]
        for folder in generations(root):
            if folder==keep:
                continue
            # Refuse unknown/incomplete directories; manual inspection required.
            report=json.loads((folder/"report.json").read_text(encoding="utf-8"))
            if report.get("generation")!=folder.name or not (folder/"seyveo-index.sqlite").is_file():
                raise ValueError("Unrecognized backup generation")
            shutil.rmtree(folder)
            removed.append(folder.name)
        return {"removed":removed,"kept":keep.name}

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("store")
    sub=p.add_subparsers(dest="action",required=True)
    init=sub.add_parser("init")
    init.add_argument("--source",nargs=2,action="append",required=True)
    sub.add_parser("status")
    query=sub.add_parser("query")
    query.add_argument("text")
    refresh=sub.add_parser("refresh")
    refresh.add_argument("seed")
    refresh.add_argument("--max-pages",type=int,default=30)
    refresh.add_argument("--min-age",type=float,default=86400)
    clean=sub.add_parser("prune")
    clean.add_argument("--offline",action="store_true",required=True)
    a=p.parse_args()
    if a.action=="init":
        result=initialize(a.store,a.source)
    elif a.action=="status":
        result=status(a.store)
    elif a.action=="query":
        with patch.dict(os.environ,{FLAG:"1"}):
            result=search(str(current(a.store)),a.text)
    elif a.action=="refresh":
        result=refresh_site(a.store,a.seed,a.max_pages,a.min_age)
    else:
        result=prune(a.store)
    print(json.dumps(result,ensure_ascii=False,indent=2))
