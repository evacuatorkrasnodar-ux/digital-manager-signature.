"""V162: small targeted Common Crawl WARC pilot; local archive search only.
No requests to original sites, no whole WARC downloads, no automatic publication.
"""
import gzip
import io
import json
import os
import re
import shutil
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode, urlsplit, unquote
from urllib.request import Request, build_opener
from urllib.error import HTTPError
from crawler import NoRedirect, Page
from common_crawl_import import records
from index import build, search
import sqlite3
from contextlib import closing

COLLECTION="CC-MAIN-2025-43"
TARGETS=[
    "https://www.commoncrawl.org/get-started",
    "https://ru.wikipedia.org/wiki/Акустика",
    "https://ru.wikipedia.org/wiki/Звук",
    "https://ru.wikipedia.org/wiki/Музыка",
    "https://en.wikipedia.org/wiki/Acoustics",
    "https://en.wikipedia.org/wiki/Sound",
    "https://en.wikipedia.org/wiki/SQLite",
]
# Documented exact example from https://www.commoncrawl.org/cdxj-index.
EXAMPLE={"url":TARGETS[0],"timestamp":"20251014220259","status":"200",
         "filename":"crawl-data/CC-MAIN-2025-43/segments/1759648359293.23/warc/CC-MAIN-20251014214924-20251015004924-00758.warc.gz",
         "offset":"686242195","length":"12675"}
MAX_COMPRESSED=1024*1024
MAX_RAW=8*1024*1024
MAX_NETWORK=16*1024*1024
opener=build_opener(NoRedirect())

def key(url):
    p=urlsplit(url)
    if p.scheme!="https" or p.username or p.password or p.port not in (None,443) or p.query or p.fragment:
        raise ValueError("Unexpected target URL")
    return p.hostname,unquote(p.path)

class Network:
    def __init__(self):
        self.bytes=0
        self.requests=0
    def read(self,url,limit,byte_range=None):
        p=urlsplit(url)
        if p.scheme!="https" or p.netloc not in {"index.commoncrawl.org","data.commoncrawl.org"}:
            raise ValueError("Unexpected archive endpoint")
        if self.bytes+limit>MAX_NETWORK:
            raise ValueError("Network budget exhausted")
        headers={"User-Agent":"SEYVEO-ArchivePilot/0.1","Accept-Encoding":"identity"}
        if byte_range:
            headers["Range"]="bytes="+byte_range
        if self.requests:
            time.sleep(2)
        self.requests+=1
        with opener.open(Request(url,headers=headers),timeout=30) as r:
            if byte_range:
                if r.status!=206 or not re.fullmatch("bytes "+re.escape(byte_range)+r"/[0-9]+",r.headers.get("Content-Range","")):
                    raise ValueError("Server did not return exact range")
            elif r.status!=200:
                raise ValueError("Unexpected HTTP status")
            data=r.read(limit+1)
            self.bytes+=len(data)
            if len(data)>limit:
                raise ValueError("Response exceeds limit")
            return data

def lookup(net,target):
    if target==TARGETS[0]:
        return [EXAMPLE]
    query=urlencode({"url":target,"output":"json","filter":"status:200","matchType":"exact","limit":"3"})
    try:
        data=net.read("https://index.commoncrawl.org/"+COLLECTION+"-index?"+query,256*1024)
    except HTTPError as exc:
        if exc.code==404:
            return []
        raise
    out=[]
    for line in data.splitlines():
        obj=json.loads(line)
        try:
            if isinstance(obj,dict) and obj.get("status")=="200" and key(obj.get("url",""))==key(target):
                out.append(obj)
        except (ValueError,TypeError):
            continue
    return out[:3]

def inflate(blob):
    with gzip.GzipFile(fileobj=io.BytesIO(blob)) as f:
        raw=f.read(MAX_RAW+1)
    if len(raw)>MAX_RAW:
        raise ValueError("Decompressed archive exceeds limit")
    return raw

def extract(blob,target):
    raw=inflate(blob)
    for h,payload in records(io.BytesIO(raw),scan_limit=MAX_RAW):
        if h.get("warc-type")!="response" or "warc-truncated" in h:
            continue
        if key(h.get("warc-target-uri",""))!=key(target):
            continue
        stamp=datetime.fromisoformat(h["warc-date"].replace("Z","+00:00"))
        if stamp.tzinfo is None or not 0<stamp.timestamp()<=time.time():
            continue
        head,sep,body=payload.partition(b"\r\n\r\n")
        if not sep or len(head)>65536:
            continue
        lines=head.split(b"\r\n")
        if not re.match(rb"HTTP/\d(?:\.\d)? 200(?: |$)",lines[0]):
            continue
        headers={}
        for line in lines[1:]:
            k,sep,v=line.partition(b":")
            if sep:
                headers[k.lower()]=v.strip().lower()
        mime=headers.get(b"content-type",b"")
        if not mime.startswith(b"text/html") or headers.get(b"transfer-encoding",b"") not in (b"",b"identity"):
            continue
        encoding=headers.get(b"content-encoding",b"")
        if encoding==b"gzip":
            body=inflate(body)
        elif encoding not in (b"",b"identity"):
            continue
        match=re.search(rb"charset\s*=\s*[\"']?([a-z0-9_-]+)",mime)
        charset=match.group(1).decode("ascii") if match else "utf-8"
        if charset not in {"utf-8","utf8","windows-1251","cp1251","iso-8859-1","windows-1252"}:
            continue
        page=Page(clean=True)
        page.feed(body.decode(charset,errors="replace"))
        page.close()
        text=" ".join(" ".join(page.body).split())
        title=" ".join(" ".join(page.title).split())
        if len(text)<60:
            continue
        # Source links and capture dates retained. Wikipedia text requires
        # attribution/license review before redistribution.
        return {"url":h["warc-target-uri"],"title":title[:300] or key(target)[0],
                "text":text[:100000],"fetched_at":stamp.timestamp(),
                "archive":True,"archive_date":stamp.isoformat(),
                "source":"Common Crawl WARC","collection":COLLECTION,
                "approved":False}
    return None

def download(net,meta,target):
    filename=meta["filename"]
    if not re.fullmatch(r"crawl-data/"+COLLECTION+r"/segments/[0-9.]+/warc/CC-MAIN-[a-zA-Z0-9-]+\.warc\.gz",filename):
        raise ValueError("Invalid archive filename")
    offset,length=int(meta["offset"]),int(meta["length"])
    if not 0<=offset<10**13 or not 1<=length<=MAX_COMPRESSED:
        raise ValueError("Invalid or oversized WARC range")
    if str(meta.get("truncated","")).lower() not in ("","false","0","none"):
        return None
    data=net.read("https://data.commoncrawl.org/"+filename,length,
                  str(offset)+"-"+str(offset+length-1))
    if len(data)!=length:
        raise ValueError("Incomplete WARC range")
    row=extract(data,target)
    if row:
        row["warc_filename"]=filename
        row["warc_offset"]=offset
        row["warc_length"]=length
    return row

def pilot(base):
    base=Path(base)
    base.mkdir(parents=True,exist_ok=True)
    if len(list(base.glob("archive-*")))>=3:
        raise ValueError("Pilot already has three saved archives; review them before importing more")
    net=Network()
    rows,results=[],[]
    for target in TARGETS:
        print("Archive:",target,flush=True)
        info={"target":target,"ok":False}
        try:
            candidates=lookup(net,target)
            for meta in candidates:
                try:
                    row=download(net,meta,target)
                except (ValueError,KeyError,UnicodeError,EOFError,OSError) as exc:
                    if isinstance(exc,HTTPError) and (exc.code==429 or exc.code>=500):
                        raise
                    info["last_error"]=str(exc)
                    continue
                if row:
                    rows.append(row)
                    info.update({"ok":True,"title":row["title"],"archive_date":row["archive_date"],"characters":len(row["text"])})
                    break
            if not candidates:
                info["reason"]="No matching capture in selected collection"
        except HTTPError as exc:
            info["error"]="HTTP "+str(exc.code)
            results.append(info)
            if exc.code in (429,503):
                break
            # A 504 is a gateway timeout, not a successful capture.
            # Continue to the next independent target, without retry storms.
            continue
        except Exception as exc:
            info["error"]=type(exc).__name__+": "+str(exc)
        results.append(info)
    report={"collection":COLLECTION,"requests":net.requests,"downloaded_body_bytes":net.bytes,
            "targets":results,"documents":len(rows),"published_to_browser":False}
    if not rows:
        return report
    folder=Path(tempfile.mkdtemp(prefix="archive-",dir=base))
    try:
        source=folder/"pages.jsonl"
        with source.open("x",encoding="utf-8") as f:
            for row in rows:
                f.write(json.dumps(row,ensure_ascii=False)+"\n")
        db=folder/"seyveo-index.sqlite"
        build(str(db),source)
        with closing(sqlite3.connect(db)) as conn:
            assert conn.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
            assert conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]==len(rows)
        report.update({"directory":str(folder),"index_bytes":db.stat().st_size,
                       "queries":[{"query":q,"results":[{"title":x["label"],"url":x["url"],"archive":x["archive"],"fetched_at":x["fetched_at"]} for x in search(str(db),q)[:3]]}
                                  for q in ["акустика","звук","музыка","acoustics","SQLite","Common Crawl","zzqnotfoundx"]]})
        (folder/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    except BaseException:
        shutil.rmtree(folder)
        raise
    return report

def selftest():
    html=b"<title>Acoustics</title><main>Acoustics is the study of sound and vibration in physical systems and environments.</main>"
    payload=b"HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\n\r\n"+html
    warc=(b"WARC/1.0\r\nWARC-Type: response\r\nWARC-Target-URI: https://en.wikipedia.org/wiki/Acoustics\r\n"
          b"WARC-Protocol: http/1.1\r\nWARC-Protocol: tls/1.3\r\nWARC-Date: 2025-10-14T22:02:59Z\r\nContent-Length: "+str(len(payload)).encode()+b"\r\n\r\n"+payload+b"\r\n\r\n")
    row=extract(gzip.compress(warc),TARGETS[4])
    assert row and row["archive"] and row["title"]=="Acoustics" and not row["approved"]
    assert extract(gzip.compress(warc),TARGETS[5]) is None
    invalid=warc.replace(b"Content-Length:",b"Content-Length: 1\r\nContent-Length:",1)
    try:
        extract(gzip.compress(invalid),TARGETS[4])
    except ValueError as exc:
        assert "duplicate WARC header: content-length" in str(exc)
    else:
        raise AssertionError("ambiguous content length accepted")
    return True

if __name__=="__main__":
    report={"version":"V162-FIX1","ok":False,"production_changed":False,"errors":[]}
    try:
        report["offline"]=selftest()
        base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))
        report["archive"]=pilot(base/"SEYVEO"/"CommonCrawlPilot")
        report["ok"]=report["archive"]["documents"]>0
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    path=Path("SEYVEO_Browser_V162_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
