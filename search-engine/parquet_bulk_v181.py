"""V181: 10M URL goal, bounded initial multi-shard import sessions.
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
from urllib.error import HTTPError
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit
from common_crawl_pilot import opener
from fineweb_catalog import locked, initialize, count, put, rebuild
from fineweb_pilot import convert

REV="af9c13333eb981300149d5ca60a8e9d659b276b9"
PREFIX="https://huggingface.co/datasets/HuggingFaceFW/fineweb-2/resolve/"+REV+"/"
TREE="https://huggingface.co/api/datasets/HuggingFaceFW/fineweb-2/tree/"+REV+"/data/rus_Cyrl/train?limit=100"
FIRST=PREFIX+"data/rus_Cyrl/train/000_00000.parquet"
TARGET=10_000_000
RUN_LIMIT=10_000_000
BATCH=5000
MAX_FILES=24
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

def retry_delay(header, now):
    if header:
        try:
            return max(1,int(header))
        except (ValueError,TypeError):
            try:
                return max(1,int(parsedate_to_datetime(header).timestamp()-now)+1)
            except (ValueError,TypeError,OverflowError):
                pass
    return 600

def save_setting(conn,key,value):
    with conn:
        conn.execute("INSERT OR REPLACE INTO bulk_settings VALUES (?,?)",(key,json.dumps(value)))

def setting(conn,key,default):
    row=conn.execute("SELECT value FROM bulk_settings WHERE key=?",(key,)).fetchone()
    return json.loads(row[0]) if row else default

def cached_manifest(conn):
    value=setting(conn,"manifest:"+REV,None)
    if isinstance(value,dict):
        sources=value.get("sources",[])
        if isinstance(sources,list) and sources and all(isinstance(s,str) and re.fullmatch(re.escape(PREFIX)+r"data/rus_Cyrl/train/[0-9]+_[0-9]+\.parquet",s) for s in sources):
            return sources,bool(value.get("more")),True
    sources,more=manifest()
    save_setting(conn,"manifest:"+REV,{"sources":sources,"more":more})
    return sources,more,False

def current_index(conn,root):
    path=root/"url-metadata.sqlite"
    if not path.exists():
        return None
    try:
        with closing(sqlite3.connect(path.resolve().as_uri()+"?mode=ro",uri=True)) as check:
            n=check.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
        if n==count(conn):
            return {"documents":n,"index_bytes":path.stat().st_size,"build_ms":0,"reused":True,"verification":"row count only"}
    except (OSError,sqlite3.Error):
        pass
    return None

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
            conn.execute("CREATE TABLE IF NOT EXISTS bulk_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL)")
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
        sources=[]
        cached=False
        retry_at=float(setting(conn,"retry_at",0))
        if saved<TARGET and retry_at>time.time():
            manifest_error="Rate limit cooldown active; no requests made"
        elif saved<TARGET:
            try:
                sources,more,cached=cached_manifest(conn)
                sources=list(dict.fromkeys([FIRST]+sources))
            except HTTPError as exc:
                manifest_error="HTTP "+str(exc.code)
                if exc.code==429:
                    retry_at=time.time()+retry_delay(exc.headers.get("Retry-After"),time.time())
                    save_setting(conn,"retry_at",retry_at)
            except Exception as exc:
                manifest_error=type(exc).__name__+": "+str(exc)[:300]
        if manifest_error:
            print("Manifest unavailable:",manifest_error,flush=True)
        if saved<TARGET and not manifest_error:
            try:
                with closing(duckdb.connect(":memory:",config={"threads":1,"memory_limit":"256MB","preserve_insertion_order":True})) as remote:
                    remote.execute("LOAD httpfs")
                    for option in ("force_download=false","auto_fallback_to_full_download=false","http_retries=0","http_timeout=60","enable_curl_server_cert_verification=true"):
                        remote.execute("SET "+option)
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
                if re.search(r"\b429\b|too many requests",error,re.I):
                    retry_at=time.time()+600
                    save_setting(conn,"retry_at",retry_at)
        index=current_index(conn,root) if count(conn)==before else None
        if index is None:
            free_check(root)
            index=rebuild(conn,root)
        return {"target":TARGET,"run_scan_limit":RUN_LIMIT,"before":before,"added":count(conn)-before,
                "metadata_documents":count(conn),"target_reached":count(conn)>=TARGET,
                "scanned":scanned,"attempts":attempts,"error":error,"manifest_error":manifest_error,
                "manifest_sources":len(sources),"manifest_more_pages":more,"manifest_cached":cached,
                "retry_after_seconds":max(0,int(retry_at-time.time()+1)),"diagnostics":dict(diagnostics),
                "elapsed_seconds":round(time.perf_counter()-start,2),"index":index,
                "catalog_bytes":(root/"catalog.sqlite").stat().st_size,
                "free_bytes_before":free_before,"free_bytes_after":shutil.disk_usage(root).free,
                "network_bytes_measured":False,"directory":str(root),"text_documents":0}

def selftest():
    import tempfile
    assert retry_delay("120",0)==120 and retry_delay(None,0)==600
    assert retry_delay("Thu, 01 Jan 1970 00:01:00 GMT",0)==61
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
    # Exercise the actual import startup and persisted cooldown without network.
    with tempfile.TemporaryDirectory() as tmp:
        base=Path(tmp)
        root=base/"FineWebCatalogV165"
        with locked(root),closing(sqlite3.connect(root/"catalog.sqlite")) as conn:
            initialize(conn,base)
            with conn:
                conn.execute("CREATE TABLE bulk_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL)")
            save_setting(conn,"retry_at",time.time()+3600)
            assert setting(conn,"retry_at",0)>time.time()
            save_setting(conn,"manifest:"+REV,{"sources":[FIRST],"more":True})
            assert cached_manifest(conn)==([FIRST],True,True)
        result=import_run(base)
        assert result["scanned"]==0 and result["attempts"]==[]
        assert result["manifest_error"]=="Rate limit cooldown active; no requests made"
        assert result["retry_after_seconds"]>0
    return True

if __name__=="__main__":
    report={"version":"V181","ok":False,"errors":[],"design_changed":False,"production_changed":False}
    try:
        report["offline"]=selftest()
        base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"
        report["archive"]=import_run(base)
        a=report["archive"]
        report["ok"]=not a["error"] and not a["manifest_error"] and (a["added"]>0 or a["target_reached"])
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    try:
        if os.name=="nt":
            import ctypes
            from ctypes import wintypes
            class Counters(ctypes.Structure):
                _fields_=[("cb",wintypes.DWORD),("PageFaultCount",wintypes.DWORD)]+[(k,ctypes.c_size_t) for k in ("PeakWorkingSetSize","WorkingSetSize","QuotaPeakPagedPoolUsage","QuotaPagedPoolUsage","QuotaPeakNonPagedPoolUsage","QuotaNonPagedPoolUsage","PagefileUsage","PeakPagefileUsage")]
            counters=Counters()
            counters.cb=ctypes.sizeof(counters)
            kernel=ctypes.WinDLL("kernel32",use_last_error=True)
            kernel.GetCurrentProcess.restype=wintypes.HANDLE
            fn=ctypes.WinDLL("psapi",use_last_error=True).GetProcessMemoryInfo
            fn.argtypes=[wintypes.HANDLE,ctypes.POINTER(Counters),wintypes.DWORD]
            fn.restype=wintypes.BOOL
            if fn(kernel.GetCurrentProcess(),ctypes.byref(counters),counters.cb):
                report["peak_process_working_set_bytes"]=counters.PeakWorkingSetSize
        else:
            import resource,sys
            report["peak_process_working_set_bytes"]=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*(1 if sys.platform=="darwin" else 1024)
    except Exception as exc:
        report["memory_measurement_error"]=str(exc)
    path=Path("SEYVEO_Browser_V181_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
