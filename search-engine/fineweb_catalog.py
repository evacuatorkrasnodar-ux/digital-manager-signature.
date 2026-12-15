"""V165: resumable FineWeb2 URL metadata catalog. Local isolated pilot only."""
import json
import os
import sqlite3
import tempfile
import time
from collections import Counter
from contextlib import closing, contextmanager
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit
from fineweb_pilot import DATASET, BATCH, convert, fetch, selftest as previous_selftest
from index import build, search

TARGET=10000
MAX_REQUESTS=80
MAX_BYTES=64*1024*1024
MAX_OFFSET=20000

@contextmanager
def locked(root):
    root.mkdir(parents=True,exist_ok=True)
    lock=root/".writer.lock"
    lock.mkdir()
    try:
        yield
    finally:
        lock.rmdir()

def seed_from_v164(base):
    """Reuse only a fully completed, matching V164 sample; never guess offset."""
    for folder in sorted(base.glob("fineweb-*")):
        try:
            if folder.is_symlink():
                continue
            report=json.loads((folder/"report.json").read_text(encoding="utf-8"))
            attempts=report["attempts"]
            if (report.get("dataset")!=DATASET or report.get("config")!="rus_Cyrl"
                or len(attempts)!=4 or any(a.get("offset")!=i*BATCH or a.get("rows")!=BATCH
                     or a.get("http_status")!=200 or "error" in a for i,a in enumerate(attempts))):
                continue
            rows={}
            path=folder/"url-metadata.jsonl"
            if path.stat().st_size>2*1024*1024:
                continue
            with path.open(encoding="utf-8") as f:
                for line in f:
                    row=json.loads(line)
                    if row.get("dataset")!=DATASET or row.get("content_kind")!="url_metadata_only":
                        raise ValueError("Unexpected seed provenance")
                    # Reconstruct metadata from source identifiers, not stored text.
                    meta,_=convert({"url":row["url"],"date":row["archive_date"],
                                    "dump":row["collection"],"language":"rus"})
                    if not meta or meta["url"]!=row["url"]:
                        raise ValueError("Invalid seed")
                    rows[meta["url"]]=meta
            if len(rows)!=report["metadata_documents"] or not 0<len(rows)<=200:
                continue
            return rows,4*BATCH
        except (OSError,ValueError,TypeError,KeyError):
            continue
    return {},0

def count(conn):
    return conn.execute("SELECT COUNT(*) FROM captures").fetchone()[0]

def cursor(conn):
    return conn.execute("SELECT next_offset FROM progress WHERE id=1").fetchone()[0]

def put(conn,row):
    conn.execute("INSERT OR IGNORE INTO captures(url,record) VALUES(?,?)",
                 (row["url"],json.dumps(row,ensure_ascii=False)))

def initialize(conn,base):
    with conn:
        conn.execute("CREATE TABLE IF NOT EXISTS captures(url TEXT PRIMARY KEY,record TEXT NOT NULL) WITHOUT ROWID")
        conn.execute("CREATE TABLE IF NOT EXISTS progress(id INTEGER PRIMARY KEY CHECK(id=1), next_offset INTEGER NOT NULL, seeded INTEGER NOT NULL)")
        if conn.execute("SELECT 1 FROM progress WHERE id=1").fetchone() is None:
            rows,offset=seed_from_v164(base)
            for row in rows.values():
                put(conn,row)
            conn.execute("INSERT INTO progress VALUES(1,?,?)",(offset,len(rows)))
    return conn.execute("SELECT seeded FROM progress WHERE id=1").fetchone()[0]

def advance(conn,rows,offset,diagnostics,*,target=TARGET,batch=BATCH):
    if cursor(conn)!=offset:
        raise RuntimeError("Checkpoint changed")
    if len(rows)!=batch or any(not isinstance(item,dict) or item.get("row_idx")!=offset+i
                              or not isinstance(item.get("row"),dict) for i,item in enumerate(rows)):
        raise ValueError("Incomplete or unexpected row sequence; checkpoint unchanged")
    with conn:
        saved=count(conn)
        for i,item in enumerate(rows):
            if saved>=target:
                conn.execute("UPDATE progress SET next_offset=? WHERE id=1",(offset+i,))
                return
            meta,_=convert(item["row"],diagnostics)
            if meta:
                changes=conn.total_changes
                put(conn,meta)
                saved+=conn.total_changes-changes
        conn.execute("UPDATE progress SET next_offset=? WHERE id=1",(offset+len(rows),))

def rebuild(conn,root):
    expected=count(conn)
    if not expected:
        return {"documents":0}
    with tempfile.TemporaryDirectory(prefix="build-",dir=root) as tmp:
        folder=Path(tmp)
        source=folder/"captures.jsonl"
        with source.open("x",encoding="utf-8") as f:
            for record, in conn.execute("SELECT record FROM captures ORDER BY url"):
                f.write(record+"\n")
        db=folder/"url-metadata.sqlite"
        start=time.perf_counter()
        build(str(db),source,allow_http_archive_metadata=True)
        with closing(sqlite3.connect(db)) as check:
            assert check.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
            assert check.execute("SELECT COUNT(*) FROM pages").fetchone()[0]==expected
            with check:
                check.execute("INSERT INTO pages(pages) VALUES('integrity-check')")
        ms=round((time.perf_counter()-start)*1000,3)
        os.replace(db,root/"url-metadata.sqlite")
    first=conn.execute("SELECT record FROM captures ORDER BY url LIMIT 1").fetchone()[0]
    q=json.loads(first)["title"]
    start=time.perf_counter()
    found=search(str(root/"url-metadata.sqlite"),q)
    elapsed=round((time.perf_counter()-start)*1000,3)
    return {"documents":expected,"index_bytes":(root/"url-metadata.sqlite").stat().st_size,
            "build_ms":ms,"sample_search_ms":elapsed,"sample_query":q,"sample_results":len(found),
            "hosts":len({urlsplit(url).hostname for url, in conn.execute("SELECT url FROM captures")})}

def pilot(base,*,target=TARGET,batch=BATCH,max_requests=MAX_REQUESTS,max_bytes=MAX_BYTES,max_offset=MAX_OFFSET):
    # Keep the existing V165 directory and checkpoint, not a new empty catalog.
    root=base/"FineWebCatalogV165"
    with locked(root),closing(sqlite3.connect(root/"catalog.sqlite")) as conn:
        seeded=initialize(conn,base)
        before=count(conn)
        initial_offset=cursor(conn)
        attempts=[]
        diagnostics=Counter()
        total=0
        for i in range(max_requests):
            offset=cursor(conn)
            if count(conn)>=target or offset>=max_offset or total>=max_bytes:
                break
            if i:
                time.sleep(3)
            info={}
            attempts.append(info)
            try:
                rows=fetch(offset,max_bytes-total,info,batch=batch)
                advance(conn,rows,offset,diagnostics,target=target,batch=batch)
                info["saved_total"]=count(conn)
                print("Saved",count(conn),"/",target,flush=True)
            except (OSError,ValueError,TypeError,KeyError) as exc:
                info["error"]=type(exc).__name__+": "+str(exc)
                print(info["error"],flush=True)
                break
            finally:
                total+=info.get("received_bytes",0)
        index=rebuild(conn,root)
        return {"dataset":DATASET,"target":target,"seeded_from_v164":seeded,
                "before":before,"added":count(conn)-before,"metadata_documents":count(conn),
                "start_offset":initial_offset,"next_offset":cursor(conn),"target_reached":count(conn)>=target,
                "attempts":attempts,"diagnostics":dict(diagnostics),"downloaded_body_bytes":total,
                "catalog_bytes":(root/"catalog.sqlite").stat().st_size,"index":index,
                "directory":str(root),"text_documents":0,"published_to_browser":False}

def selftest():
    assert previous_selftest()
    with tempfile.TemporaryDirectory(prefix="seyveo-v165-test-") as tmp:
        base=Path(tmp)
        root=base/"store"
        root.mkdir()
        def row(i):
            return {"row_idx":i,"row":{"url":"http://example.org/article/"+str(i),
                "date":"2024-03-10T12:00:00Z","dump":"CC-MAIN-2024-10","language":"rus"}}
        with closing(sqlite3.connect(root/"catalog.sqlite")) as conn:
            assert initialize(conn,base)==0
            advance(conn,[row(i) for i in range(BATCH)],0,Counter())
            assert cursor(conn)==BATCH and count(conn)==BATCH
            try:
                advance(conn,[row(BATCH)],BATCH,Counter())
            except ValueError:
                pass
            else:
                raise AssertionError("Incomplete batch accepted")
            assert cursor(conn)==BATCH and count(conn)==BATCH
        with closing(sqlite3.connect(root/"catalog.sqlite")) as conn:
            assert initialize(conn,base)==0 and cursor(conn)==BATCH
            rows=[row(i) for i in range(BATCH,2*BATCH)]
            rows[0]["row"]["url"]=row(0)["row"]["url"]
            advance(conn,rows,BATCH,Counter())
            assert count(conn)==2*BATCH-1 and cursor(conn)==2*BATCH
            report=rebuild(conn,root)
            assert report["documents"]==2*BATCH-1
            assert search(str(root/"url-metadata.sqlite"),"example.org")
    return {"ok":True,"checks":["previous V164 tests","complete batch commit","incomplete batch rejection",
            "reopen checkpoint","duplicate suppression","verified index rebuild","search"]}

if __name__=="__main__":
    report={"version":"V166","ok":False,"production_changed":False,"errors":[]}
    try:
        import wiki_text_pilot as wiki
        report["offline"]=selftest()
        report["offline"]["wiki_text"]=wiki.selftest()
        base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"
        report["archive"]=pilot(base)
        report["ok"]=report["archive"]["target_reached"] or report["archive"]["added"]>0
        if not any("error" in a for a in report["archive"]["attempts"]):
            try:
                print("Separate Russian Wikipedia text sample.",flush=True)
                report["wiki_text"]=wiki.pilot(base)
            except Exception as exc:
                report["wiki_text"]={"documents":0,"error":type(exc).__name__+": "+str(exc)}
        else:
            report["wiki_text"]={"deferred":True,"reason":"Catalog request failed; avoid additional requests this run"}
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
                psapi=ctypes.WinDLL("psapi",use_last_error=True)
                fn=psapi.GetProcessMemoryInfo
                fn.argtypes=[wintypes.HANDLE,ctypes.POINTER(Counters),wintypes.DWORD]
                fn.restype=wintypes.BOOL
                if fn(kernel.GetCurrentProcess(),ctypes.byref(counters),counters.cb):
                    report["peak_process_working_set_bytes"]=counters.PeakWorkingSetSize
            else:
                import resource
                import sys
                report["peak_process_working_set_bytes"]=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*(1 if sys.platform=="darwin" else 1024)
        except Exception as exc:
            report["memory_measurement_error"]=str(exc)
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    path=Path("SEYVEO_Browser_V166_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
