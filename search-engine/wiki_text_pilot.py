"""V166: separate local Russian Wikipedia text sample, not a production publisher."""
import json
import os
import sqlite3
import tempfile
import time
from contextlib import closing
from pathlib import Path
from urllib.parse import urlencode, urlsplit, unquote
from urllib.request import Request
from common_crawl_pilot import opener
from index import build, search

DATASET="wikimedia/wikipedia"
CONFIG="20231101.ru"
LICENSE="Dataset card: CC BY-SA 3.0; underlying article terms and attribution must be checked before redistribution."
STAMP=1698796800.0  # 2023-11-01 UTC snapshot date, not individual capture time
LIMIT=20
CAP=4*1024*1024

def convert_article(row):
    if not isinstance(row,dict):
        return None
    url,title,text=row.get("url"),row.get("title"),row.get("text")
    if not all(isinstance(v,str) for v in (url,title,text)) or len(url)>2048:
        return None
    try:
        p=urlsplit(url)
        path=unquote(p.path)
        if (p.scheme!="https" or p.netloc!="ru.wikipedia.org" or p.query or p.fragment
            or not path.startswith("/wiki/") or ":" in path[6:]
            or any(ord(c)<32 for c in url+path)):
            return None
    except ValueError:
        return None
    if not title.strip() or len(text.strip())<60:
        return None
    return {"url":url,"title":title[:300],"text":text[:100000],"archive":True,
            "fetched_at":STAMP,"snapshot_date":"2023-11-01","date_kind":"dataset_snapshot",
            "source":DATASET,"dataset_config":CONFIG,"article_id":str(row.get("id","")),
            "license_note":LICENSE,"truncated":len(text)>100000,"approved":False}

def create_index(folder,rows):
    source=folder/"articles.jsonl"
    with source.open("x",encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row,ensure_ascii=False)+"\n")
    db=folder/"articles.sqlite"
    build(str(db),source)
    with closing(sqlite3.connect(db)) as conn:
        assert conn.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
        assert conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]==len(rows)
    cases=[]
    for row in rows[:5]:
        q=row["title"]
        result=search(str(db),q)
        cases.append({"query":q,"target_found":any(x["url"]==row["url"] for x in result)})
    return {"documents":len(rows),"index_bytes":db.stat().st_size,"queries":cases}

def pilot(base):
    root=base/"WikiTextPilotV166"
    root.mkdir(parents=True,exist_ok=True)
    pointer=root/"CURRENT.json"
    if pointer.exists():
        name=json.loads(pointer.read_text(encoding="utf-8"))["generation"]
        if not isinstance(name,str) or not name.startswith("sample-") or "/" in name or "\\" in name:
            raise ValueError("Invalid sample name")
        folder=root/name
        report=json.loads((folder/"report.json").read_text(encoding="utf-8"))
        with closing(sqlite3.connect((folder/"articles.sqlite").resolve().as_uri()+"?mode=ro",uri=True)) as conn:
            assert conn.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
            assert conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]==report["documents"]
        return dict(report,action="reopened",downloaded_body_bytes=0)
    # Single bounded API response, no original-site requests.
    url="https://datasets-server.huggingface.co/rows?"+urlencode(
        {"dataset":DATASET,"config":CONFIG,"split":"train","offset":0,"length":LIMIT})
    with opener.open(Request(url,headers={"User-Agent":"SEYVEO-ArchivePilot/0.1",
                      "Accept-Encoding":"identity","Accept":"application/json"}),timeout=45) as response:
        if response.status!=200:
            raise ValueError("Unexpected status")
        raw=response.read(CAP+1)
    if len(raw)>CAP:
        raise ValueError("Wikipedia response exceeds byte limit")
    data=json.loads(raw)
    items=data.get("rows")
    if not isinstance(items,list) or len(items)>LIMIT:
        raise ValueError("Unexpected rows response")
    rows={}
    for item in items:
        if isinstance(item,dict) and not item.get("truncated_cells"):
            row=convert_article(item.get("row"))
            if row:
                rows.setdefault(row["url"],row)
    report={"dataset":DATASET,"config":CONFIG,"downloaded_body_bytes":len(raw),
            "received_rows":len(items),"documents":0,"license_note":LICENSE,
            "published_to_browser":False}
    if not rows:
        return report
    folder=Path(tempfile.mkdtemp(prefix="sample-",dir=root))
    report.update(create_index(folder,list(rows.values())))
    report["directory"]=str(folder)
    (folder/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    fd,name=tempfile.mkstemp(prefix=".pointer-",dir=root)
    with os.fdopen(fd,"w",encoding="utf-8") as f:
        json.dump({"generation":folder.name},f)
        f.flush()
        os.fsync(f.fileno())
    os.replace(name,pointer)
    return dict(report,action="initialized")

def selftest():
    text="Акустика изучает распространение звуковых волн в различных физических средах."
    row=convert_article({"id":"1","url":"https://ru.wikipedia.org/wiki/Акустика",
                         "title":"Акустика","text":text})
    assert row and row["text"]==text and row["archive"] and not row["approved"]
    assert convert_article({"url":"https://ru.wikipedia.org/wiki/Служебная:Test","title":"Test","text":text}) is None
    with tempfile.TemporaryDirectory() as tmp:
        report=create_index(Path(tmp),[row])
        assert report["documents"]==1 and report["queries"][0]["target_found"]
        assert search(str(Path(tmp)/"articles.sqlite"),"звуковых волн")
    return True
