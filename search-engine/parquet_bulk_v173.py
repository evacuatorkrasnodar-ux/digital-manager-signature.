"""V173: 10M URL goal, bounded initial multi-shard import sessions.
Uses the existing catalog and V172 checkpoint. No text payloads or UI changes.
"""
import json
import os
import re
import shutil
import sqlite3
import time
from collections import Counter
from contextlib import closing
from pathlib import Path
from urllib.request import Request
from urllib.parse import urlsplit
from common_crawl_pilot import opener
from fineweb_catalog import locked, initialize, count, put, rebuild
from fineweb_pilot import convert

REV="af9c13333eb981300149d5ca60a8e9d659b276b9"
PREFIX="https://huggingface.co/datasets/HuggingFaceFW/fineweb-2/resolve/"+REV+"/"
TREE="https://huggingface.co/api/datasets/HuggingFaceFW/fineweb-2/tree/"+REV+"/data/rus_Cyrl/train?limit=100"
FIRST=PREFIX+"data/rus_Cyrl/train/000_00000.parquet"
TARGET=10_000_000
RUN_LIMIT=500_000
BATCH=5000
MAX_FILES=4
MIN_FREE=2*1024**3

def checkpoint(conn,source):
    row=conn.execute("SELECT next_offset FROM bulk_progress WHERE source=?",(source,)).fetchone()
    return row[0] if row else 0

def apply(conn,source,rows,start,saved,diagnostics):
    if checkpoint(conn,source)!=start:
        raise ValueError("Checkpoint changed")
    used=0
    with conn:
        for url,date,dump,language,script in rows:
            if saved>=TARGET:
                break
            used+=1
            if date is not None and not isinstance(date,str):
                date=date.isoformat()
            meta,_=convert({"url":url,"date":date,"dump":dump,
                           "language":language,"language_script":script},diagnostics)
            if meta:
                meta["bulk_source"]=source
                previous=conn.total_changes
                put(conn,meta)
                saved+=conn.total_changes-previous
        conn.execute("INSERT OR REPLACE INTO bulk_progress VALUES(?,?)",(source,start+used))
    return used,saved

def manifest():
    # Bounded initial manifest window; additional pages require a later extension.
    with opener.open(Request(TREE,headers={"User-Agent":"SEYVEO-ArchivePilot/0.1",
                      "Accept":"application/json","Accept-Encoding":"identity"}),timeout=30) as r:
        if r.status!=200:
            raise ValueError("Manifest HTTP status")
        raw=r.read(1024*1024+1)
        more=bool(r.headers.get("Link"))
    if len(raw)>1024*1024:
        raise ValueError("Manifest exceeds size cap")
    items=json.loads(raw)
    if not isinstance(items,list):
        raise ValueError("Unexpected manifest")
    paths=sorted({x["path"] for x in items if isinstance(x,dict)
                 and x.get("type")=="file" and isinstance(x.get("path"),str)
                 and re.fullmatch(r"data/rus_Cyrl/train/[0-9]+_[0-9]+\.parquet",x["path"])})
    if not paths:
        raise ValueError("No matching archive files")
    return [PREFIX+p for p in paths],more

def free_check(root):
    catalog=root/"catalog.sqlite"
    current=catalog.stat().st_size if catalog.exists() else 0
    # Conservative temporary-space floor for the full index rebuild, not an exact estimate.
    free=shutil.disk_usage(root).free
    if free<max(MIN_FREE,3*current+512*1024**2):
        raise OSError("Insufficient free space for catalog growth and index rebuild")
    return free

def import_run(base):
    import duckdb
    root=base/"FineWebCatalogV165"
    with locked(root),closing(sqlite3.connect(root/"catalog.sqlite")) as conn:
        initialize(conn,base)
        with conn:
            conn.execute("CREATE TABLE IF NOT EXISTS bulk_progress(source TEXT PRIMARY KEY,next_offset INTEGER NOT NULL)")
            conn.execute("CREATE TABLE IF NOT EXISTS bulk_done(source TEXT PRIMARY KEY)")
        before=count(conn)
        saved=before
        scanned=0
        attempts=[]
        diagnostics=Counter()
        free_before=free_check(root)
        start=time.perf_counter()
        error=None
        manifest_error=None
        more=None
        sources=[FIRST]
        try:
            extra,more=manifest()
            sources=list(dict.fromkeys([FIRST]+extra))
        except Exception as exc:
            manifest_error=type(exc).__name__+": "+str(exc)[:300]
        if saved<TARGET:
            try:
                with closing(duckdb.connect(":memory:",config={"threads":1,"memory_limit":"256MB","preserve_insertion_order":True})) as remote:
                    remote.execute("LOAD httpfs")
                    for setting in ("force_download=false","auto_fallback_to_full_download=false","http_retries=0","http_timeout=60","enable_curl_server_cert_verification=true"):
                        remote.execute("SET "+setting)
                    for source in sources:
                        if saved>=TARGET or scanned>=RUN_LIMIT or len(attempts)>=MAX_FILES:
                            break
                        if conn.execute("SELECT 1 FROM bulk_done WHERE source=?",(source,)).fetchone():
                            continue
                        free_check(root)
                        offset=checkpoint(conn,source)
                        info={"source":source,"start_offset":offset,"scanned":0,"exhausted":False}
                        attempts.append(info)
                        remaining=RUN_LIMIT-scanned
                        result=remote.execute("SELECT url,date,dump,language,language_script FROM read_parquet(?) LIMIT ? OFFSET ?",[source,remaining,offset])
                        while scanned<RUN_LIMIT and saved<TARGET:
                            rows=result.fetchmany(min(BATCH,RUN_LIMIT-scanned))
                            if not rows:
                                with conn:
                                    conn.execute("INSERT OR IGNORE INTO bulk_done VALUES(?)",(source,))
                                info["exhausted"]=True
                                break
                            used,saved=apply(conn,source,rows,offset+info["scanned"],saved,diagnostics)
                            scanned+=used
                            info["scanned"]+=used
                            info["next_offset"]=offset+info["scanned"]
                            print("Parquet: saved",saved,"/",TARGET,"; scanned this run",scanned,flush=True)
                        if info["exhausted"] and scanned<RUN_LIMIT and saved<TARGET:
                            time.sleep(2)
            except Exception as exc:
                error=type(exc).__name__+": "+re.sub(r"https?://[^\s\"']+","[remote URL]",str(exc))[:500]
                print("Import stopped:",error,flush=True)
        free_check(root)
        index=rebuild(conn,root)
        return {"target":TARGET,"run_scan_limit":RUN_LIMIT,"before":before,"added":count(conn)-before,
                "metadata_documents":count(conn),"target_reached":count(conn)>=TARGET,
                "scanned":scanned,"attempts":attempts,"error":error,"manifest_error":manifest_error,
                "manifest_sources":len(sources),"manifest_more_pages":more,"diagnostics":dict(diagnostics),
                "elapsed_seconds":round(time.perf_counter()-start,2),"index":index,
                "catalog_bytes":(root/"catalog.sqlite").stat().st_size,
                "free_bytes_before":free_before,"free_bytes_after":shutil.disk_usage(root).free,
                "network_bytes_measured":False,"directory":str(root),"text_documents":0}

def selftest():
    import tempfile
    with tempfile.TemporaryDirectory() as tmp,closing(sqlite3.connect(":memory:")) as conn:
        initialize(conn,Path(tmp))
        with conn:
            conn.execute("CREATE TABLE bulk_progress(source TEXT PRIMARY KEY,next_offset INTEGER NOT NULL)")
            conn.execute("INSERT INTO bulk_progress VALUES(?,?)",(FIRST,86183))
        a=("https://example.org/article","2024-03-10T12:00:00Z","CC-MAIN-2024-10","rus","Cyrl")
        assert apply(conn,FIRST,[a,a],86183,0,Counter())==(2,1)
        assert checkpoint(conn,FIRST)==86185
        second=PREFIX+"data/rus_Cyrl/train/000_00001.parquet"
        assert apply(conn,second,[a],0,1,Counter())==(1,1)
        assert checkpoint(conn,second)==1 and checkpoint(conn,FIRST)==86185
        assert count(conn)==1
    return True

if __name__=="__main__":
    report={"version":"V173","ok":False,"errors":[],"design_changed":False,"production_changed":False}
    try:
        report["offline"]=selftest()
        base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"
        report["archive"]=import_run(base)
        report["ok"]=report["archive"]["added"]>0 or report["archive"]["target_reached"]
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    path=Path("SEYVEO_Browser_V173_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
