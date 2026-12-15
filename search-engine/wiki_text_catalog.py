"""V169: resumable separate Wikipedia text catalog, local evaluation only."""
import json
import re
import sqlite3
import tempfile
import time
from contextlib import closing
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request
from common_crawl_pilot import opener
from fineweb_catalog import locked
from wiki_text_pilot import DATASET, CONFIG, LICENSE, convert_article
from index import build, search

TARGET=1000
BATCH=20
MAX_REQUESTS=30
MAX_BYTES=48*1024*1024
MAX_OFFSET=5000

def seed(base):
    root=base/"WikiTextPilotV166"
    pointer=root/"CURRENT.json"
    if not pointer.is_file():
        return [],0
    name=json.loads(pointer.read_text(encoding="utf-8"))["generation"]
    if not isinstance(name,str) or not re.fullmatch(r"sample-[a-zA-Z0-9_-]+",name):
        raise ValueError("Invalid old snapshot")
    folder=root/name
    report=json.loads((folder/"report.json").read_text(encoding="utf-8"))
    if report.get("dataset")!=DATASET or report.get("config")!=CONFIG or report.get("received_rows")!=20:
        raise ValueError("Unexpected old snapshot")
    source=folder/"articles.jsonl"
    if source.stat().st_size>8*1024*1024:
        raise ValueError("Seed exceeds cap")
    rows=[]
    with source.open(encoding="utf-8") as f:
        for line in f:
            old=json.loads(line)
            if old.get("source")!=DATASET or old.get("dataset_config")!=CONFIG:
                raise ValueError("Unexpected source")
            row=convert_article(dict(old,id=old.get("article_id")))
            if row is None:
                raise ValueError("Invalid seed article")
            row["truncated"]=bool(old.get("truncated"))
            rows.append(row)
    if len(rows)!=report.get("documents") or len(rows)>20:
        raise ValueError("Seed count mismatch")
    return rows,20

def count(conn):
    return conn.execute("SELECT COUNT(*) FROM articles").fetchone()[0]

def cursor(conn):
    return conn.execute("SELECT next_offset FROM progress WHERE id=1").fetchone()[0]

def put(conn,row):
    conn.execute("INSERT OR IGNORE INTO articles(url,record) VALUES(?,?)",
                 (row["url"],json.dumps(row,ensure_ascii=False)))

def initialize(conn,base):
    with conn:
        conn.execute("CREATE TABLE IF NOT EXISTS articles(url TEXT PRIMARY KEY,record TEXT NOT NULL) WITHOUT ROWID")
        conn.execute("CREATE TABLE IF NOT EXISTS progress(id INTEGER PRIMARY KEY CHECK(id=1),next_offset INTEGER NOT NULL,seeded INTEGER NOT NULL)")
        if not conn.execute("SELECT 1 FROM progress WHERE id=1").fetchone():
            rows,offset=seed(base)
            for row in rows:
                put(conn,row)
            conn.execute("INSERT INTO progress VALUES(1,?,?)",(offset,count(conn)))
    return conn.execute("SELECT seeded FROM progress WHERE id=1").fetchone()[0]

def fetch(offset,remaining,info):
    url="https://datasets-server.huggingface.co/rows?"+urlencode(
        {"dataset":DATASET,"config":CONFIG,"split":"train","offset":offset,"length":BATCH})
    info.update(offset=offset,received_bytes=0)
    cap=min(remaining,8*1024*1024)
    with opener.open(Request(url,headers={"User-Agent":"SEYVEO-ArchivePilot/0.1",
                      "Accept-Encoding":"identity","Accept":"application/json"}),timeout=45) as response:
        info["http_status"]=response.status
        if response.status!=200:
            raise ValueError("Unexpected HTTP status")
        buf=bytearray()
        start=time.monotonic()
        while len(buf)<cap:
            if time.monotonic()-start>120:
                raise TimeoutError("Transfer deadline")
            chunk=response.read(min(65536,cap-len(buf)))
            if not chunk:
                break
            buf.extend(chunk)
            info["received_bytes"]+=len(chunk)
        if len(buf)>=cap:
            raise ValueError("Response reached byte cap")
    data=json.loads(buf)
    rows=data.get("rows")
    if not isinstance(rows,list):
        raise ValueError("Unexpected response")
    info["rows"]=len(rows)
    return rows

def advance(conn,rows,offset,*,target=TARGET):
    if cursor(conn)!=offset or len(rows)!=BATCH or any(
        not isinstance(item,dict) or item.get("row_idx")!=offset+i or not isinstance(item.get("row"),dict)
        for i,item in enumerate(rows)):
        raise ValueError("Unexpected row sequence; checkpoint unchanged")
    rejected=0
    saved=count(conn)
    with conn:
        for i,item in enumerate(rows):
            if saved>=target:
                conn.execute("UPDATE progress SET next_offset=? WHERE id=1",(offset+i,))
                return rejected
            row=None if item.get("truncated_cells") else convert_article(item["row"])
            if row:
                changes=conn.total_changes
                put(conn,row)
                saved+=conn.total_changes-changes
            else:
                rejected+=1
        conn.execute("UPDATE progress SET next_offset=? WHERE id=1",(offset+len(rows),))
    return rejected

def rebuild(conn,root):
    expected=count(conn)
    if not expected:
        return {"documents":0}
    samples=[]
    with tempfile.TemporaryDirectory(prefix="build-",dir=root) as tmp:
        folder=Path(tmp)
        source=folder/"articles.jsonl"
        with source.open("x",encoding="utf-8") as f:
            for n,(record,) in enumerate(conn.execute("SELECT record FROM articles ORDER BY url")):
                f.write(record+"\n")
                if n in {0,expected//4,expected//2,3*expected//4,expected-1}:
                    row=json.loads(record)
                    samples.append((row["title"],row["url"]))
        db=folder/"articles.sqlite"
        start=time.perf_counter()
        build(str(db),source)
        with closing(sqlite3.connect(db)) as check:
            assert check.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
            assert check.execute("SELECT COUNT(*) FROM pages").fetchone()[0]==expected
            with check:
                check.execute("INSERT INTO pages(pages) VALUES('integrity-check')")
        ms=round((time.perf_counter()-start)*1000,3)
        queries=[]
        for title,url in samples:
            start=time.perf_counter()
            result=search(str(db),title,read_only=True)
            queries.append({"query":title,"target_found":any(x["url"]==url for x in result),
                            "search_ms":round((time.perf_counter()-start)*1000,3)})
        # Only the completed, checked index replaces the old one.
        import os
        os.replace(db,root/"articles.sqlite")
    return {"documents":expected,"index_bytes":(root/"articles.sqlite").stat().st_size,
            "build_ms":ms,"queries":queries}

def pilot(base):
    root=base/"WikiTextCatalogV169"
    with locked(root),closing(sqlite3.connect(root/"catalog.sqlite")) as conn:
        seeded=initialize(conn,base)
        before=count(conn)
        initial=cursor(conn)
        attempts=[]
        total=0
        for i in range(MAX_REQUESTS):
            offset=cursor(conn)
            if count(conn)>=TARGET or offset>=MAX_OFFSET or MAX_BYTES-total<1024*1024:
                break
            if i:
                time.sleep(3)
            info={}
            attempts.append(info)
            try:
                rows=fetch(offset,MAX_BYTES-total,info)
                info["rejected"]=advance(conn,rows,offset)
                info["saved_total"]=count(conn)
                print("Wikipedia",count(conn),"/",TARGET,flush=True)
            except (OSError,ValueError,TypeError,KeyError) as exc:
                info["error"]=type(exc).__name__+": "+str(exc)
                print(info["error"],flush=True)
                break
            finally:
                total+=info.get("received_bytes",0)
        index=rebuild(conn,root)
        return {"dataset":DATASET,"config":CONFIG,"license_note":LICENSE,
                "target":TARGET,"seeded":seeded,"before":before,"added":count(conn)-before,
                "documents":count(conn),"target_reached":count(conn)>=TARGET,
                "start_offset":initial,"next_offset":cursor(conn),"attempts":attempts,
                "downloaded_body_bytes":total,"catalog_bytes":(root/"catalog.sqlite").stat().st_size,
                "index":index,"directory":str(root),"published_to_browser":False}

def selftest():
    with tempfile.TemporaryDirectory() as tmp:
        base=Path(tmp)
        path=base/"catalog.sqlite"
        def item(i):
            return {"row_idx":i,"row":{"id":str(i),"url":"https://ru.wikipedia.org/wiki/Test"+str(i),
                    "title":"Test"+str(i),"text":"Акустика изучает распространение звуковых волн в физических средах. "+str(i)}}
        with closing(sqlite3.connect(path)) as conn:
            assert initialize(conn,base)==0
            advance(conn,[item(i) for i in range(BATCH)],0)
            assert count(conn)==BATCH and cursor(conn)==BATCH
            try:
                advance(conn,[item(BATCH)],BATCH)
            except ValueError:
                pass
            else:
                raise AssertionError("Incomplete batch accepted")
            assert cursor(conn)==BATCH
        with closing(sqlite3.connect(path)) as conn:
            assert initialize(conn,base)==0 and cursor(conn)==BATCH
            rows=[item(i) for i in range(BATCH,2*BATCH)]
            rows[0]["row"]["url"]=item(0)["row"]["url"]
            rows[1]["truncated_cells"]=["text"]
            assert advance(conn,rows,BATCH)==1
            assert count(conn)==2*BATCH-2 and cursor(conn)==2*BATCH
            result=rebuild(conn,base)
            assert result["documents"]==2*BATCH-2
            assert search(str(base/"articles.sqlite"),"звуковых волн",read_only=True)
    return True
