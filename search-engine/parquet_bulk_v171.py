"""V171: optional Parquet column-projection import for the local URL catalog.

Separate checkpoint from the rows API. No text columns, AI, site crawling or
production upload. DuckDB HTTP range support is required; failures stop the run.
"""
import json
import os
import re
import sqlite3
import time
from collections import Counter
from contextlib import closing
from pathlib import Path
from fineweb_catalog import locked, initialize, count, put, rebuild
from fineweb_pilot import convert

# A separate split, pinned to a reported FineWeb2 source revision.
# Availability and schema are verified at runtime, never assumed.
SOURCE="https://huggingface.co/datasets/HuggingFaceFW/fineweb-2/resolve/af9c13333eb981300149d5ca60a8e9d659b276b9/data/rus_Cyrl/test/000_00000.parquet"
TARGET=100000
SCAN_LIMIT=125000
BATCH=1000
QUERY="SELECT url, date, dump, language, language_script FROM read_parquet(?) LIMIT ? OFFSET ?"

def offset(conn):
    row=conn.execute("SELECT next_offset FROM bulk_progress WHERE source=?",(SOURCE,)).fetchone()
    return row[0] if row else 0

def apply_batch(conn,rows,start,diagnostics):
    if offset(conn)!=start:
        raise ValueError("Bulk checkpoint changed")
    saved=count(conn)
    consumed=0
    with conn:
        for url,date,dump,language,script in rows:
            if saved>=TARGET:
                break
            consumed+=1
            if date is not None and not isinstance(date,str):
                date=date.isoformat()
            meta,_=convert({"url":url,"date":date,"dump":dump,
                           "language":language,"language_script":script},diagnostics)
            if meta:
                meta["bulk_source"]=SOURCE
                changes=conn.total_changes
                put(conn,meta)
                saved+=conn.total_changes-changes
        conn.execute("INSERT OR REPLACE INTO bulk_progress(source,next_offset) VALUES(?,?)",
                     (SOURCE,start+consumed))
    return consumed,saved

def pilot(base):
    import duckdb
    root=base/"FineWebCatalogV165"
    with locked(root),closing(sqlite3.connect(root/"catalog.sqlite")) as conn:
        initialize(conn,base)
        with conn:
            conn.execute("CREATE TABLE IF NOT EXISTS bulk_progress(source TEXT PRIMARY KEY,next_offset INTEGER NOT NULL)")
        before=count(conn)
        initial=offset(conn)
        diagnostics=Counter()
        error=None
        exhausted=False
        started=time.perf_counter()
        if before<TARGET:
            try:
                # The dependency is used only by this importer, never by the browser.
                with closing(duckdb.connect(":memory:",config={"threads":1,"memory_limit":"256MB","preserve_insertion_order":True})) as remote:
                    remote.execute("INSTALL httpfs")
                    remote.execute("LOAD httpfs")
                    remote.execute("SET force_download=false")
                    remote.execute("SET auto_fallback_to_full_download=false")
                    remote.execute("SET http_retries=0")
                    remote.execute("SET http_timeout=60")
                    remote.execute("SET enable_curl_server_cert_verification=true")
                    result=remote.execute(QUERY,[SOURCE,SCAN_LIMIT,initial])
                    scanned=0
                    while scanned<SCAN_LIMIT:
                        rows=result.fetchmany(min(BATCH,SCAN_LIMIT-scanned))
                        if not rows:
                            exhausted=True
                            break
                        used,saved=apply_batch(conn,rows,initial+scanned,diagnostics)
                        scanned+=used
                        print("Parquet: saved",saved,"/",TARGET,"; scanned",scanned,flush=True)
                        if saved>=TARGET or used<len(rows):
                            break
            except Exception as exc:
                error=type(exc).__name__+": "+re.sub(r"https?://[^\s\"\x27]+","[remote URL]",str(exc))[:1000]
                print("Bulk import stopped:",error,flush=True)
        index=rebuild(conn,root)
        return {"source":SOURCE,"target":TARGET,"before":before,"added":count(conn)-before,
                "metadata_documents":count(conn),"target_reached":count(conn)>=TARGET,
                "bulk_start_offset":initial,"bulk_next_offset":offset(conn),
                "scan_limit":SCAN_LIMIT,"source_exhausted":exhausted,
                "elapsed_seconds":round(time.perf_counter()-started,2),
                "diagnostics":dict(diagnostics),"error":error,"index":index,
                "directory":str(root),"text_documents":0,
                "network_bytes_measured":False,
                "note":"Only selected metadata columns are requested; actual transferred bytes depend on server and DuckDB."}

def selftest():
    import tempfile
    with tempfile.TemporaryDirectory() as tmp,closing(sqlite3.connect(":memory:")) as conn:
        initialize(conn,Path(tmp))
        with conn:
            conn.execute("CREATE TABLE bulk_progress(source TEXT PRIMARY KEY,next_offset INTEGER NOT NULL)")
        row=("http://example.org/article","2024-03-10T12:00:00Z","CC-MAIN-2024-10","rus","Cyrl")
        assert apply_batch(conn,[row,row],0,Counter())==(2,1)
        assert offset(conn)==2 and count(conn)==1
        assert apply_batch(conn,[row],2,Counter())==(1,1)
        assert offset(conn)==3
        try:
            apply_batch(conn,[row],0,Counter())
        except ValueError:
            pass
        else:
            raise AssertionError("Stale checkpoint accepted")
    return True

if __name__=="__main__":
    report={"version":"V171","ok":False,"errors":[],"design_changed":False,"production_changed":False}
    try:
        report["offline"]=selftest()
        base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"
        report["archive"]=pilot(base)
        report["ok"]=report["archive"]["added"]>0 or report["archive"]["target_reached"]
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    path=Path("SEYVEO_Browser_V171_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
