"""V170: offline quality benchmark of completed local archive indexes.
No network, no AI, no writes to search databases. No UI changes.
"""
import json
import os
import re
import sqlite3
import statistics
import time
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
from index import search

def signature(path):
    s=path.stat()
    return s.st_size,s.st_mtime_ns,s.st_ino

def connect(path):
    return sqlite3.connect(path.resolve().as_uri()+"?mode=ro",uri=True)

def choose_text(base):
    expanded=base/"WikiTextCatalogV169"/"articles.sqlite"
    if expanded.is_file():
        return expanded,"V169"
    root=base/"WikiTextPilotV166"
    pointer=root/"CURRENT.json"
    if not pointer.is_file():
        raise FileNotFoundError("No text index")
    name=json.loads(pointer.read_text(encoding="utf-8"))["generation"]
    if not isinstance(name,str) or not re.fullmatch(r"sample-[a-zA-Z0-9_-]+",name):
        raise ValueError("Invalid snapshot pointer")
    return root/name/"articles.sqlite","V166"

def sample_cases(db,kind):
    with closing(connect(db)) as conn:
        if conn.execute("PRAGMA quick_check").fetchone()[0]!="ok":
            raise ValueError("SQLite quick_check failed")
        total=conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
        if total<1:
            raise ValueError("Empty index")
        n=min(30,total)
        # Deterministic evenly spaced rows; do not load the corpus into memory.
        ids=[i*(total-1)//max(1,n-1) for i in range(n)]
        cases=[]
        for i in ids:
            row=conn.execute("SELECT url,title,substr(text,1,4000) FROM pages ORDER BY rowid LIMIT 1 OFFSET ?",(i,)).fetchone()
            url,title,body=row
            if title and len(title)<=400:
                cases.append({"query":title,"url":url,"kind":"title"})
            if kind=="text" and body:
                title_words=set(re.findall(r"[а-яё]+",title.casefold()))
                words=[w for w in re.findall(r"[а-яё]{5,}",body.casefold())
                       if w not in title_words]
                # Body-derived queries check lexical retrieval only, not meaning.
                if len(set(words))>=3 and len(cases)<60:
                    terms=list(dict.fromkeys(words))[2:5]
                    if len(terms)>=2:
                        cases.append({"query":" ".join(terms),"url":url,"kind":"body"})
        return total,cases

def run_cases(db,cases,quality):
    results=[]
    with patch.dict(os.environ,{"SEYVEO_SEARCH_QUALITY":str(quality)}):
        for case in cases:
            start=time.perf_counter()
            rows=search(str(db),case["query"],read_only=True)
            ms=round((time.perf_counter()-start)*1000,3)
            rank=next((i for i,row in enumerate(rows,1) if row["url"]==case["url"]),None)
            results.append({"kind":case["kind"],"query":case["query"],"rank":rank,
                            "ms":ms,"results":len(rows)})
    def summary(kind):
        rows=[r for r in results if r["kind"]==kind]
        return {"cases":len(rows),"top1":sum(r["rank"]==1 for r in rows),
                "top5":sum(r["rank"] is not None and r["rank"]<=5 for r in rows),
                "top20":sum(r["rank"] is not None for r in rows),
                "median_ms":round(statistics.median(r["ms"] for r in rows),3) if rows else None}
    return {"title":summary("title"),"body":summary("body"),"cases":results}

def audit(db,kind):
    before=signature(db)
    total,cases=sample_cases(db,kind)
    baseline=run_cases(db,cases,0)
    candidate=run_cases(db,cases,1)
    negative=search(str(db),"zzqv170xkqzj99887766",read_only=True)
    if signature(db)!=before:
        raise RuntimeError("Index changed during benchmark. Retry after importer completes.")
    return {"documents":total,"index_bytes":before[0],"baseline":baseline,
            "exact_title_mode":candidate,"negative_results":len(negative),
            "stable_during_test":True,
            "scope":"Sampled known-item lexical retrieval, not independent relevance grading"}

if __name__=="__main__":
    report={"version":"V170","ok":False,"errors":[],"design_changed":False,
            "production_changed":False,"network_requests":0}
    base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"
    try:
        db,version=choose_text(base)
        report["text_source"]=version
        print("Checking text index",version,flush=True)
        report["text"]=audit(db,"text")
        print("Checking URL catalog",flush=True)
        report["catalog"]=audit(base/"FineWebCatalogV165"/"url-metadata.sqlite","metadata")
        report["ok"]=report["text"]["negative_results"]==0 and report["catalog"]["negative_results"]==0
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    path=Path("SEYVEO_Browser_V170_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
