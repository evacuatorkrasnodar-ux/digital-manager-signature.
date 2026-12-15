"""V230 Deep Index: isolated, bounded Wikipedia full-text evaluation.
Never publishes to browser or modifies V165/V166/V228/V229 databases.
Source: existing pinned 2023-11-01 Russian Wikipedia dataset importer.
"""
import json
import os
import re
import sqlite3
import shutil
import sys
import time
from pathlib import Path
from contextlib import closing
from collections import Counter

import wiki_text_catalog as wiki
from wiki_text_pilot import DATASET, CONFIG, LICENSE, convert_article
from fineweb_catalog import locked
from index import search
from search_benchmark_v215 import EXPANDED_TOPICS, QUALITY_TOPICS, percentile
from article_quality_v229 import ranked, selftest as rank_selftest

TARGET = 30000
MAX_REQUESTS = 1100
MAX_BYTES = 1024 * 1024 * 1024
MAX_OFFSET = 60000
MIN_FREE_BYTES = 5 * 1024**3
IMPORT_SECONDS = 5400
EXAM_SECONDS = 1200

def readonly(path):
    return sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True, timeout=2)

def initialize(conn, base):
    # Reuse an existing local V229 checkpoint only when every stored article
    # has the expected provenance. Never infer offsets from a document count.
    conn.execute("CREATE TABLE IF NOT EXISTS articles(url TEXT PRIMARY KEY,record TEXT NOT NULL) WITHOUT ROWID")
    conn.execute("CREATE TABLE IF NOT EXISTS progress(id INTEGER PRIMARY KEY CHECK(id=1),next_offset INTEGER NOT NULL,seeded INTEGER NOT NULL)")
    if conn.execute("SELECT 1 FROM progress WHERE id=1").fetchone():
        return "resumed_v230"
    old = base / "DeepIndexV229" / "catalog.sqlite"
    if old.is_file():
        if not old.resolve().is_relative_to(base.resolve()):
            raise ValueError("Unexpected V229 path")
        with closing(readonly(old)) as source, source:
            source.execute("BEGIN")
            offset = wiki.cursor(source)
            total = wiki.count(source)
            if not 0 <= total <= TARGET or not total <= offset <= MAX_OFFSET:
                raise ValueError("Unexpected V229 checkpoint")
            with conn:
                for url, raw in source.execute("SELECT url,record FROM articles"):
                    if len(raw.encode("utf-8")) > 2 * 1024 * 1024:
                        raise ValueError("Oversize V229 record")
                    row = json.loads(raw)
                    if row.get("source") != DATASET or row.get("dataset_config") != CONFIG:
                        raise ValueError("Unexpected V229 provenance")
                    checked = convert_article(dict(row,id=row.get("article_id")))
                    if checked is None or checked["url"] != url:
                        raise ValueError("Invalid V229 article")
                    checked["truncated"] = bool(row.get("truncated"))
                    wiki.put(conn,checked)
                if wiki.count(conn)!=total:
                    raise ValueError("V229 copy count mismatch")
                conn.execute("INSERT INTO progress VALUES(1,?,?)",(offset,total))
        return "copied_v229_readonly"
    raise ValueError("Run V229 first: verified seed catalog not found")

def known_cases(conn, limit=100):
    total=wiki.count(conn)
    if not total:
        return []
    size=min(total,limit)
    positions={i*(total-1)//max(1,size-1) for i in range(size)}
    cases=[]
    for n,(raw,) in enumerate(conn.execute("SELECT record FROM articles ORDER BY url")):
        if n not in positions:
            continue
        row=json.loads(raw)
        cases.append(("title",row["title"],row["url"]))
        # An excerpt retrieval probe, not an independent user relevance label.
        body=row["text"]
        phrases=re.findall(r"[^\W_]+",body[100:2000].casefold())
        words=[w for w in phrases if len(w)>=4]
        if len(words)>=6:
            q=" ".join(words[2:6])
            cases.append(("body",q,row["url"]))
    return cases

def exam(db,conn):
    cases=known_cases(conn,limit=400)
    cases += [("topic",topic,None) for bank in (EXPANDED_TOPICS,QUALITY_TOPICS) for topics in bank.values() for topic in topics]
    rows=[]
    exam_started=time.monotonic()
    for i,(kind,q,target) in enumerate(cases,1):
        if time.monotonic()-exam_started>=EXAM_SECONDS:
            print('Exam time budget reached; preserving partial report',flush=True)
            break
        start=time.perf_counter()
        raw=search(str(db),q,limit=20,read_only=True)
        results=ranked(q,raw)
        elapsed=round((time.perf_counter()-start)*1000,3)
        rank=next((j for j,r in enumerate(results,1) if r["url"]==target),None) if target else None
        rows.append({"kind":kind,"query":q,"expected_url":target,"rank":rank,
                     "count":len(results),"ms":elapsed,
                     "original_rank":next((j for j,r in enumerate(raw,1) if r["url"]==target),None) if target else None,
                     "full_match_count":sum(not r.get("partial") and not r.get("corrected_query") for r in results),
                     "top5":[{"url":r["url"],"title":r.get("label",""),"partial":bool(r.get("partial"))} for r in results[:5]]})
        if i%20==0 or i==len(cases):
            print("Deep Index exam:",i,"/",len(cases),flush=True)
    stats={}
    for kind in ("title","body","topic"):
        group=[r for r in rows if r["kind"]==kind]
        times=[r["ms"] for r in group]
        stats[kind]={"cases":len(group),"nonempty":sum(r["count"]>0 for r in group),
                     "p50_ms":percentile(times,.5),"p95_ms":percentile(times,.95),
                     "max_ms":max(times,default=None),
                     "nonpartial_uncorrected":sum(r["full_match_count"]>0 for r in group)}
        if kind!="topic":
            stats[kind].update(original_top1=sum(r["original_rank"]==1 for r in group),
                               top1=sum(r["rank"]==1 for r in group),
                               top5=sum(r["rank"] is not None and r["rank"]<=5 for r in group),
                               top20=sum(r["rank"] is not None for r in group))
    return {"planned_max":1000,"planned":len(cases),"executed":len(rows),"complete":len(rows)==len(cases),"summary":stats,"rows":rows,
            "note":"Known titles and excerpt probes are constructed from indexed documents; topical coverage is nonempty only. Not independent relevance or live website validation."}

def peak_memory():
    try:
        if os.name=="nt":
            import ctypes
            from ctypes import wintypes
            class Counters(ctypes.Structure):
                _fields_=[("cb",wintypes.DWORD),("faults",wintypes.DWORD)]+[(n,ctypes.c_size_t) for n in
                    ("peak_ws","ws","quota_peak_paged","quota_paged","quota_peak_nonpaged","quota_nonpaged","pagefile","peak_pagefile")]
            c=Counters()
            c.cb=ctypes.sizeof(c)
            k=ctypes.windll.kernel32.GetCurrentProcess
            k.restype=wintypes.HANDLE
            fn=ctypes.windll.psapi.GetProcessMemoryInfo
            fn.argtypes=[wintypes.HANDLE,ctypes.POINTER(Counters),wintypes.DWORD]
            fn.restype=wintypes.BOOL
            if fn(k(),ctypes.byref(c),c.cb):
                return int(c.peak_ws)
        else:
            import resource
            value=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
            return int(value if sys.platform=="darwin" else value*1024)
    except (OSError,AttributeError,ImportError):
        pass
    return None

def pilot(base):
    root=base/"DeepIndexV230"
    if not root.resolve().is_relative_to(base.resolve()) or root.is_symlink():
        raise ValueError("Unexpected pilot path")
    started=time.monotonic()
    if shutil.disk_usage(base).free < MIN_FREE_BYTES:
        raise OSError("At least 5 GiB free disk space required")
    with locked(root),closing(sqlite3.connect(root/"catalog.sqlite")) as conn:
        seed=initialize(conn,base)
        before=wiki.count(conn)
        initial=wiki.cursor(conn)
        total_bytes=0
        attempts=[]
        stop_reason='request_budget'
        for i in range(MAX_REQUESTS):
            offset=wiki.cursor(conn)
            if wiki.count(conn)>=TARGET:
                stop_reason="target_reached"
                break
            if offset>=MAX_OFFSET or MAX_BYTES-total_bytes<1024*1024:
                stop_reason="offset_or_byte_budget"
                break
            if time.monotonic()-started>=IMPORT_SECONDS:
                stop_reason="import_time_budget"
                break
            if shutil.disk_usage(root).free<MIN_FREE_BYTES:
                stop_reason="low_disk_space"
                break
            if i:
                time.sleep(3)
            info={}
            attempts.append(info)
            try:
                rows=wiki.fetch(offset,MAX_BYTES-total_bytes,info)
                info["rejected"]=wiki.advance(conn,rows,offset,target=TARGET)
                info["saved_total"]=wiki.count(conn)
                print("Deep Index:",info["saved_total"],"/",TARGET,flush=True)
            except (OSError,ValueError,TypeError,KeyError) as exc:
                info["error"]=type(exc).__name__+": "+str(exc)
                print("Import stopped:",info["error"],flush=True)
                stop_reason="import_error"
                break
            finally:
                total_bytes+=info.get("received_bytes",0)
        documents=wiki.count(conn)
        if documents>=TARGET:
            stop_reason="target_reached"
        # Avoid starting a rebuild if the disk reserve has been exhausted.
        if shutil.disk_usage(root).free<MIN_FREE_BYTES:
            index={"documents":0,"skipped":"low_disk_space"}
            tested=None
        else:
            index=wiki.rebuild(conn,root)
            tested=exam(root/"articles.sqlite",conn) if documents else None
        return {"version":"V230 Deep Index","dataset":DATASET,"config":CONFIG,
                "snapshot_date":"2023-11-01","license_note":LICENSE,
                "source_action":seed,"before":before,"added":documents-before,
                "documents":documents,"target":TARGET,"target_reached":documents>=TARGET,
                "start_offset":initial,"next_offset":wiki.cursor(conn),
                "downloaded_response_body_bytes":total_bytes,"attempts":attempts,
                "stop_reason":stop_reason,"import_budget_seconds":IMPORT_SECONDS,"exam_budget_seconds":EXAM_SECONDS,
                "free_disk_bytes":shutil.disk_usage(root).free,
                "catalog_bytes":(root/"catalog.sqlite").stat().st_size,
                "index":index,"exam":tested,"peak_process_working_set_bytes":peak_memory(),
                "elapsed_seconds":round(time.monotonic()-started,2),
                "published_to_browser":False,"directory":str(root),
                "ok":bool(documents and index.get("documents")==documents),
                "limitations":["Archive text, not current web content.","Bodies capped by existing importer at 100000 characters.","No changes to original archive databases.","Dataset sample is not representative of the web."]}

def selftest():
    import tempfile
    from unittest.mock import patch
    with tempfile.TemporaryDirectory() as tmp:
        base=Path(tmp)
        old=base/"DeepIndexV229"
        old.mkdir()
        with closing(sqlite3.connect(old/"catalog.sqlite")) as conn:
            wiki.initialize(conn,base)
            row=convert_article({"id":"1","url":"https://ru.wikipedia.org/wiki/Test","title":"Акустика",
                "text":"Акустика изучает распространение звуковых волн в физических средах. "*15})
            with conn:
                wiki.put(conn,row)
                conn.execute("UPDATE progress SET next_offset=20 WHERE id=1")
        with closing(sqlite3.connect(base/"new.sqlite")) as conn:
            assert initialize(conn,base)=="copied_v229_readonly"
            assert wiki.count(conn)==1 and wiki.cursor(conn)==20
            assert initialize(conn,base)=="resumed_v230"
            assert known_cases(conn)[0]==("title","Акустика",row["url"])
            idx=wiki.rebuild(conn,base)
            assert idx["documents"]==1
            with patch.dict(EXPANDED_TOPICS,{},clear=True), patch.dict(QUALITY_TOPICS,{},clear=True):
                result=exam(base/"articles.sqlite",conn)
            assert result["summary"]["title"]["top1"]==1
            assert result["summary"]["body"]["cases"]==1
        with closing(readonly(old/"catalog.sqlite")) as conn:
            assert wiki.count(conn)==1 and wiki.cursor(conn)==20
    print("V230: 8 local fixture assertions passed",flush=True)

def main():
    report=Path(__file__).resolve().parent.parent/"SEYVEO_Search_V230_audit.json"
    try:
        rank_selftest()
        selftest()
        base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"
        result=pilot(base)
    except Exception as exc:
        result={"version":"V230 Deep Index","ok":False,"error":type(exc).__name__+": "+str(exc),"published_to_browser":False}
    tmp=report.with_suffix(".tmp")
    tmp.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    os.replace(tmp,report)
    print("Report:",report,flush=True)
    print("Documents:",result.get("documents"),"Target reached:",result.get("target_reached"),"Error:",result.get("error"),flush=True)
    return 0 if result.get("ok") else 1

if __name__=="__main__":
    raise SystemExit(main())
