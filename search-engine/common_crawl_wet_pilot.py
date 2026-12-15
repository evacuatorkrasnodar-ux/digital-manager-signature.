"""V163: direct bounded WET sampling, independent of the CDX index service.
Local research pilot. General pages: URL-derived metadata only. Selected
open-content hosts: separate unapproved text staging/index for rights review.
"""
import gzip
import io
import json
import os
import re
import shutil
import sqlite3
import tempfile
import time
import zlib
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit, unquote
from common_crawl_import import records, candidate, MAX_RECORD
from common_crawl_pilot import EXAMPLE, opener
from urllib.request import Request
from urllib.error import HTTPError, URLError
from index import build, search

COLLECTION="CC-MAIN-2025-43"
PREFIX=1024*1024
MANIFEST_LIMIT=2*1024*1024
MAX_SCAN=64*1024*1024
MAX_URLS=1000
MAX_TEXT=100
HOSTS=frozenset(
    [lang+"."+project+".org" for lang in ("ru","en","de","fr","es")
     for project in ("wikipedia","wikibooks","wiktionary","wikivoyage")]
    +["docs.python.org","developer.mozilla.org","www.gnu.org"]
)
ROOT="https://data.commoncrawl.org/"
MIRROR="https://ds5q9oxwqwsfj.cloudfront.net/"
# Derived candidate from the documented WARC example that V162 downloaded.
# Existence is checked by the actual HTTPS response, not assumed.
DIRECT=EXAMPLE["filename"].replace("/warc/","/wet/").replace(".warc.gz",".warc.wet.gz")

class Network:
    def __init__(self):
        self.bytes=0
        self.requests=0
        self.attempts=[]
    def read(self,url,limit,byte_range=None):
        if not url.startswith(ROOT):
            raise ValueError("Unexpected source")
        last=None
        for base in (ROOT,MIRROR):
            if self.requests>=8 or self.bytes+limit>16*1024*1024:
                raise ValueError("Pilot request or byte budget exhausted")
            endpoint=base+url[len(ROOT):]
            info={"url":endpoint,"received_bytes":0}
            self.attempts.append(info)
            if self.requests:
                time.sleep(2)
            self.requests+=1
            print("GET",endpoint,flush=True)
            headers={"User-Agent":"SEYVEO-ArchivePilot/0.1","Accept-Encoding":"identity"}
            if byte_range:
                headers["Range"]="bytes="+byte_range
            try:
                with opener.open(Request(endpoint,headers=headers),timeout=45) as response:
                    info["status"]=response.status
                    if byte_range and (response.status!=206 or not re.fullmatch("bytes "+re.escape(byte_range)+r"/[0-9]+",response.headers.get("Content-Range",""))):
                        raise ValueError("Expected exact partial response")
                    if not byte_range and response.status!=200:
                        raise ValueError("Expected HTTP 200")
                    chunks=[]
                    start=time.monotonic()
                    while True:
                        if time.monotonic()-start>120:
                            raise TimeoutError("Transfer deadline exceeded")
                        remaining=limit-info["received_bytes"]
                        chunk=response.read(min(65536,remaining+1))
                        if not chunk:
                            break
                        self.bytes+=len(chunk)
                        info["received_bytes"]+=len(chunk)
                        if info["received_bytes"]>limit:
                            raise ValueError("Response exceeds byte cap")
                        chunks.append(chunk)
                    if byte_range and info["received_bytes"]!=limit:
                        raise ValueError("Incomplete byte range")
                    info["ok"]=True
                    return b"".join(chunks)
            except (HTTPError,URLError,OSError,ValueError) as exc:
                last=exc
                info["error"]=type(exc).__name__+": "+str(exc)
                print(info["error"],flush=True)
                if getattr(exc,"code",None) in (429,503):
                    raise
        raise last

def manifest(net):
    compressed=net.read(ROOT+"crawl-data/"+COLLECTION+"/wet.paths.gz",MANIFEST_LIMIT)
    with gzip.GzipFile(fileobj=io.BytesIO(compressed)) as f:
        raw=f.read(32*1024*1024+1)
    if len(raw)>32*1024*1024:
        raise ValueError("Manifest decompression limit")
    paths=[]
    pattern=r"crawl-data/"+COLLECTION+r"/segments/[0-9.]+/wet/CC-MAIN-[a-zA-Z0-9-]+\.warc\.wet\.gz"
    for line in raw.decode("ascii").splitlines():
        if re.fullmatch(pattern,line):
            paths.append(line)
    if not paths:
        raise ValueError("No valid WET paths")
    return paths

def members(blob, stats):
    """Only emit complete CRC-validated gzip members from a bounded prefix.
    The unfinished final member of a range is intentionally discarded.
    """
    rest=blob
    scanned=0
    while rest:
        decoder=zlib.decompressobj(16+zlib.MAX_WBITS)
        raw=decoder.decompress(rest,MAX_RECORD+65536+1)
        if len(raw)>MAX_RECORD+65536:
            stats["stop"]="member limit"
            return
        if not decoder.eof:
            stats["stop"]="partial final member discarded"
            return
        scanned+=len(raw)
        if scanned>MAX_SCAN:
            stats["stop"]="decompressed scan limit"
            return
        stats["complete_members"]+=1
        stats["decoded_bytes"]=scanned
        rest=decoder.unused_data
        yield raw

def metadata(h, allow_http=False):
    if h.get("warc-type")!="conversion" or "warc-truncated" in h:
        return None
    url=h.get("warc-target-uri","")
    if not 0<len(url)<=2048 or any(ord(c)<33 or ord(c)==127 for c in url):
        return None
    try:
        p=urlsplit(url)
        if p.scheme not in (("http","https") if allow_http else ("https",)) or not p.hostname or p.username or p.password or p.query or p.fragment or p.port not in ((80,None) if p.scheme=="http" else (443,None)):
            return None
        # Avoid common private/account endpoints and opaque identifier paths.
        path=unquote(p.path)
        if any(ord(c)<32 for c in path) or re.search(r"(?i)(?:^|/)(login|account|profile|user|users|member|members|checkout|cart|admin|password|token|private)(?:/|$)",path):
            return None
        if re.search(r"@|[0-9]{7,}|[a-fA-F0-9]{24,}",path):
            return None
        date=datetime.fromisoformat(h["warc-date"].replace("Z","+00:00"))
        if date.tzinfo is None or not 0<date.timestamp()<=time.time():
            return None
        words=" ".join(re.findall(r"[^\W_]+",p.hostname+" "+path,flags=re.UNICODE))
        return {"url":url,"title":p.hostname,"text":words[:100000],
                "archive":True,"fetched_at":date.timestamp(),"archive_date":date.isoformat(),
                "source":"Common Crawl WET URL metadata only","approved":False}
    except (ValueError,KeyError,UnicodeError,OverflowError):
        return None

def scan(blob,path,urls,texts):
    stats={"path":path,"complete_members":0,"decoded_bytes":0,"records":0,"invalid_members":0}
    try:
        for raw in members(blob,stats):
            try:
                for h,body in records(io.BytesIO(raw),scan_limit=MAX_RECORD+65536):
                    stats["records"]+=1
                    row=metadata(h)
                    if row is None:
                        continue
                    row["collection"]=COLLECTION
                    row["wet_filename"]=path
                    if len(urls)<MAX_URLS:
                        urls.setdefault(row["url"],row)
                    if len(texts)<MAX_TEXT:
                        full=candidate(h,body,HOSTS)
                        # Avoid non-article Wikipedia namespaces.
                        if full and ".wikipedia.org" in full["url"]:
                            article=unquote(urlsplit(full["url"]).path)
                            if not article.startswith("/wiki/") or ":" in article[6:]:
                                full=None
                        if full:
                            full["collection"]=COLLECTION
                            full["wet_filename"]=path
                            texts.setdefault(full["url"],full)
            except (ValueError,UnicodeError):
                stats["invalid_members"]+=1
            if len(urls)>=MAX_URLS and len(texts)>=MAX_TEXT:
                stats["stop"]="target reached"
                break
    except zlib.error as exc:
        stats["error"]=str(exc)
    return stats

def save(folder,name,rows,allow_http_archive_metadata=False):
    if not rows:
        return {"documents":0}
    source=folder/(name+".jsonl")
    with source.open("x",encoding="utf-8") as f:
        for row in rows.values():
            f.write(json.dumps(row,ensure_ascii=False)+"\n")
    db=folder/(name+".sqlite")
    build(str(db),source,allow_http_archive_metadata=allow_http_archive_metadata)
    with closing(sqlite3.connect(db)) as conn:
        assert conn.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
        assert conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]==len(rows)
    first=next(iter(rows.values()))
    q=first["title"]
    results=search(str(db),q)
    return {"documents":len(rows),"index_bytes":db.stat().st_size,
            "sample_query":q,"sample_results":len(results),
            "hosts":len({urlsplit(r["url"]).hostname for r in rows.values()})}

def pilot(base):
    base=Path(base)
    base.mkdir(parents=True,exist_ok=True)
    if len(list(base.glob("wet-*")))>=3:
        raise ValueError("Three samples already saved; review before adding more")
    net=Network()
    urls,texts={},{}
    stats=[]
    paths=[]
    manifest_error=None
    def sample(path):
        print("WET prefix:",path,flush=True)
        try:
            blob=net.read(ROOT+path,PREFIX,"0-"+str(PREFIX-1))
            stats.append(scan(blob,path,urls,texts))
            del blob
        except Exception as exc:
            stats.append({"path":path,"error":type(exc).__name__+": "+str(exc)})
            if getattr(exc,"code",None) in (429,503):
                return False
        return True
    proceed=sample(DIRECT)
    if proceed and len(urls)<MAX_URLS:
        try:
            paths=manifest(net)
        except Exception as exc:
            manifest_error=type(exc).__name__+": "+str(exc)
        if paths:
            for path in dict.fromkeys((paths[0],paths[len(paths)//2],paths[-1])):
                if path==DIRECT:
                    continue
                if not sample(path) or len(urls)>=MAX_URLS:
                    break
    result={"collection":COLLECTION,"manifest_paths":len(paths),
            "manifest_error":manifest_error,"attempts":net.attempts,
            "downloaded_body_bytes":net.bytes,"requests":net.requests,"files":stats,
            "metadata_documents":len(urls),"text_documents":len(texts),
            "published_to_browser":False,"rights_reviewed":False}
    if not urls and not texts:
        return result
    folder=Path(tempfile.mkdtemp(prefix="wet-",dir=base))
    try:
        result.update({"directory":str(folder),"metadata_index":save(folder,"url-metadata",urls),
                       "text_index":save(folder,"selected-text",texts)})
        (folder/"report.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    except BaseException:
        shutil.rmtree(folder)
        raise
    return result

def selftest():
    payload=b"Acoustics is the study of sound and vibration in physical systems and environments."
    def record(url):
        return (b"WARC/1.0\r\nWARC-Type: conversion\r\nContent-Type: text/plain\r\nWARC-Date: 2026-09-10T12:00:00Z\r\nWARC-Target-URI: "
                +url.encode()+b"\r\nContent-Length: "+str(len(payload)).encode()+b"\r\n\r\n"+payload+b"\r\n\r\n")
    a=gzip.compress(record("https://en.wikipedia.org/wiki/Acoustics"))
    b=gzip.compress(record("https://example.org/public/sound"))
    c=gzip.compress(record("https://example.org/account/private"))
    d=gzip.compress(record("https://example.org/incomplete"))
    urls,texts={},{}
    stats=scan(a+b+c+d[:len(d)//2],"fixture",urls,texts)
    assert len(urls)==2 and len(texts)==1
    assert stats["complete_members"]==3 and stats["stop"]=="partial final member discarded"
    assert payload.decode() not in urls["https://example.org/public/sound"]["text"]
    assert texts["https://en.wikipedia.org/wiki/Acoustics"]["archive"] is True
    assert texts["https://en.wikipedia.org/wiki/Acoustics"]["approved"] is False
    return True

if __name__=="__main__":
    report={"version":"V163-FIX1","ok":False,"production_changed":False,"errors":[]}
    try:
        report["offline"]=selftest()
        base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))
        report["archive"]=pilot(base/"SEYVEO"/"CommonCrawlPilot")
        report["ok"]=report["archive"]["metadata_documents"]>0
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    path=Path("SEYVEO_Browser_V163_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
