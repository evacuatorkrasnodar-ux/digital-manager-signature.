"""V164: sample Common Crawl-derived FineWeb2 through the documented rows API.
Local research only. General URLs: metadata; selected open-content hosts: text.
No full corpus download, original site requests, or production publication.
"""
import json
import os
import re
import shutil
import tempfile
import time
from collections import Counter
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.request import Request
from urllib.error import HTTPError, URLError
from common_crawl_pilot import opener
from common_crawl_wet_pilot import metadata, HOSTS, save
from common_crawl_import import candidate

DATASET="HuggingFaceFW/fineweb-2"
ENDPOINT="https://datasets-server.huggingface.co/rows"
MAX_BYTES=12*1024*1024
BATCH=50
MAX_REQUESTS=4

def convert(row,diagnostics=None):
    def reject(reason):
        if diagnostics is not None:
            diagnostics[reason]+=1
        return None,None
    if not isinstance(row,dict):
        return reject("invalid_row")
    if row.get("language") not in ("rus","rus_Cyrl") or row.get("language_script","Cyrl")!="Cyrl":
        return reject("language_mismatch")
    dump=row.get("dump","")
    if not isinstance(dump,str) or not re.fullmatch(r"CC-MAIN-\d{4}-\d{2}",dump):
        return reject("invalid_dump")
    url,date=row.get("url",""),row.get("date","")
    if not isinstance(url,str) or not isinstance(date,str):
        return reject("invalid_url_or_date_type")
    url=url.strip()
    if url.startswith("<") and url.endswith(">"):
        url=url[1:-1]
    try:
        parsed=urlsplit(url)
    except ValueError:
        return reject("invalid_url")
    if diagnostics is not None:
        diagnostics["scheme_"+(parsed.scheme if parsed.scheme in ("http","https") else "other")]+=1
    if parsed.scheme not in ("http","https"):
        return reject("unsupported_scheme")
    if parsed.query or parsed.fragment:
        return reject("query_or_fragment")
    h={"warc-type":"conversion","warc-target-uri":url,"warc-date":date,
       "content-type":"text/plain"}
    meta=metadata(h,allow_http=True)
    if not meta:
        return reject("metadata_safety_or_date_filter")
    if diagnostics is not None:
        diagnostics["accepted_"+parsed.scheme]+=1
    provenance={"source":"Common Crawl via FineWeb2","collection":dump,
                "dataset":DATASET,"language":"rus","approved":False}
    meta.update(provenance)
    meta["content_kind"]="url_metadata_only"
    full=None
    p=urlsplit(url)
    # Limit text retention to open-content article paths; other payloads
    # are not persisted. Underlying licenses and attribution still need review.
    if p.hostname=="ru.wikipedia.org" and p.path.startswith("/wiki/"):
        from urllib.parse import unquote
        article=unquote(p.path[6:])
        if article and ":" not in article and isinstance(row.get("text"),str):
            full=candidate(h,row["text"][:100000].encode("utf-8"),HOSTS)
            if full:
                full.update(provenance)
                full["content_kind"]="selected_text"
    return meta,full

def fetch(offset,remaining,info,*,batch=BATCH):
    if not 1<=batch<=100:
        raise ValueError('Invalid batch size')
    params=urlencode({"dataset":DATASET,"config":"rus_Cyrl","split":"train",
                      "offset":offset,"length":batch})
    url=ENDPOINT+"?"+params
    info["offset"]=offset
    info["received_bytes"]=0
    print("FineWeb2 Russian rows",offset,flush=True)
    with opener.open(Request(url,headers={"User-Agent":"SEYVEO-ArchivePilot/0.1",
                    "Accept-Encoding":"identity","Accept":"application/json"}),timeout=45) as response:
        info["http_status"]=response.status
        if response.status!=200:
            raise ValueError("Unexpected status")
        cap=min(remaining,(8 if batch>50 else 4)*1024*1024)
        buf=bytearray()
        start=time.monotonic()
        while len(buf)<cap:
            if time.monotonic()-start>120:
                raise TimeoutError("Response deadline exceeded")
            chunk=response.read(min(65536,cap-len(buf)))
            if not chunk:
                break
            buf.extend(chunk)
            info["received_bytes"]+=len(chunk)
        if len(buf)>=cap:
            raise ValueError("Response reached byte cap")
    data=json.loads(buf)
    if not isinstance(data,dict) or not isinstance(data.get("rows"),list) or len(data["rows"])>batch:
        raise ValueError("Unexpected rows response")
    info["rows"]=len(data["rows"])
    return data["rows"]

def pilot(base):
    base=Path(base)
    base.mkdir(parents=True,exist_ok=True)
    if len(list(base.glob("fineweb-*")))>=3:
        raise ValueError("Three samples already saved; review before adding more")
    urls,texts={},{}
    attempts=[]
    diagnostics=Counter()
    total=0
    for i in range(MAX_REQUESTS):
        if total>=MAX_BYTES:
            break
        if i:
            time.sleep(3)
        info={}
        attempts.append(info)
        try:
            rows=fetch(i*BATCH,MAX_BYTES-total,info)
            for item in rows:
                if not isinstance(item,dict):
                    continue
                meta,full=convert(item.get("row"),diagnostics)
                if meta:
                    urls.setdefault(meta["url"],meta)
                if full:
                    texts.setdefault(full["url"],full)
        except (HTTPError,URLError,OSError,ValueError,TypeError) as exc:
            info["error"]=type(exc).__name__+": "+str(exc)
            print(info["error"],flush=True)
            # Do not keep hammering a failed or throttled service.
            break
        finally:
            total+=info.get("received_bytes",0)
    report={"dataset":DATASET,"config":"rus_Cyrl","attempts":attempts,
            "downloaded_body_bytes":total,"diagnostics":dict(diagnostics),"metadata_documents":len(urls),
            "text_documents":len(texts),"published_to_browser":False,"rights_reviewed":False}
    if not urls:
        return report
    folder=Path(tempfile.mkdtemp(prefix="fineweb-",dir=base))
    try:
        report.update({"directory":str(folder),"metadata_index":save(folder,"url-metadata",urls,allow_http_archive_metadata=True),
                       "text_index":save(folder,"selected-text",texts)})
        (folder/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    except BaseException:
        shutil.rmtree(folder)
        raise
    return report

def selftest():
    row={"url":"https://ru.wikipedia.org/wiki/Акустика","dump":"CC-MAIN-2024-10",
         "date":"2024-03-10T12:00:00Z","language":"rus",
         "text":"Акустика изучает распространение звуковых волн в различных физических средах."}
    a,b=convert(row)
    assert a and b and a["archive"] and b["archive"] and b["text"]==row["text"]
    assert a["content_kind"]=="url_metadata_only" and a["text"]!=b["text"]
    a,b=convert(dict(row,url="https://example.org/public/sound"))
    assert a and b is None
    assert convert(dict(row,url="https://example.org/account/private"))==(None,None)
    assert convert(dict(row,language="eng"))==(None,None)
    legacy,_=convert(dict(row,url="http://example.org/public/sound"))
    assert legacy and legacy["url"]=="http://example.org/public/sound"
    assert convert(dict(row,url="http://example.org/public?secret=1"))==(None,None)
    assert convert(dict(row,url="<https://example.org/public/sound>"))[0]
    with tempfile.TemporaryDirectory() as tmp:
        folder=Path(tmp)
        result=save(folder,"http-test",{legacy["url"]:legacy},allow_http_archive_metadata=True)
        assert result["documents"]==1
        from index import build
        import sqlite3
        from contextlib import closing
        db=folder/"default.sqlite"
        build(str(db),folder/"http-test.jsonl")
        with closing(sqlite3.connect(db)) as conn:
            assert conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]==0
    return True

if __name__=="__main__":
    report={"version":"V164-FIX1","ok":False,"production_changed":False,"errors":[]}
    try:
        report["offline"]=selftest()
        base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))
        report["archive"]=pilot(base/"SEYVEO"/"CommonCrawlPilot")
        report["ok"]=report["archive"]["metadata_documents"]>0
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    path=Path("SEYVEO_Browser_V164_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
