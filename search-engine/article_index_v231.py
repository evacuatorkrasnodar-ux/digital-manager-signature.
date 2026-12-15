"""V231: exact-title lookup and bounded full-text search for V230's local archive.
No network, no changes to existing article databases.
"""
import json
import os
import sqlite3
import time
import unicodedata
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit
from index import search
from article_quality_v229 import ranked

VERSION="V231"
COUNT=30000
SNAPSHOT="2023-11-01"
ARTICLE_BUDGET=1.2

def title_key(value):
    return " ".join(unicodedata.normalize("NFC",str(value)).casefold().replace("ё","е").split())

def readonly(path):
    return sqlite3.connect(path.resolve().as_uri()+"?mode=ro",uri=True,timeout=0.25)

def signature(path):
    st=path.stat()
    return {"bytes":st.st_size,"mtime_ns":st.st_mtime_ns}

def paths(base):
    base=Path(base)
    return (base/"DeepIndexV230"/"articles.sqlite",base/"DeepIndexV231"/"titles.sqlite",base/"DeepIndexV231"/"READY.json")

def valid_article(url):
    try:
        p=urlsplit(url)
        return p.scheme=="https" and p.netloc=="ru.wikipedia.org" and p.path.startswith("/wiki/") and not p.query and not p.fragment
    except (ValueError,TypeError):
        return False

def ready(base):
    source,side,marker=paths(base)
    try:
        base=Path(base).resolve()
        if any(p.is_symlink() or not p.resolve().is_relative_to(base) for p in (source,side,marker)):
            return None
        if (source.parent/".writer.lock").exists() or (side.parent/".writer.lock").exists():
            return None
        if marker.stat().st_size>4096:
            return None
        m=json.loads(marker.read_text(encoding="utf-8"))
        if m=={"version":VERSION,"documents":COUNT,"snapshot_date":SNAPSHOT,"source":signature(source),"sidecar":signature(side)}:
            return source
    except (OSError,ValueError,TypeError,KeyError):
        pass
    return None

def exact_rows(side,query):
    key=title_key(query)
    if not key or len(key)>300:
        return []
    with closing(readonly(side)) as c:
        rows=c.execute("SELECT url,title,excerpt,fetched_at FROM titles WHERE key=? ORDER BY url LIMIT 5",(key,)).fetchall()
    return [{"url":u,"label":t,"snippet":x,"score":1.0,"partial":False,"fetched_at":d,"archive":True}
            for u,t,x,d in rows if valid_article(u)]

def article_lookup(base,query):
    source,side,_=paths(base)
    # Caller validates the immutable-source marker once per archive search.
    try:
        rows=exact_rows(side,query)
        if rows:
            return rows,"exact_title"
        rows=search(str(source),query,limit=20,read_only=True,time_budget=ARTICLE_BUDGET)
        return ranked(query,rows),"full_text"
    except sqlite3.Error as exc:
        if getattr(exc,"sqlite_errorcode",None)==sqlite3.SQLITE_INTERRUPT:
            return [],"budget"
        return [],"unavailable"
    except OSError:
        return [],"unavailable"

def build_titles(base,expected=COUNT):
    source,side,marker=paths(base)
    base=Path(base).resolve()
    if any(p.is_symlink() or not p.resolve().is_relative_to(base) for p in (source,side,marker)):
        raise ValueError("Unexpected local index path")
    if (source.parent/".writer.lock").exists():
        raise ValueError("Close V230 import first")
    side.parent.mkdir(parents=True,exist_ok=True)
    from fineweb_catalog import locked
    with locked(side.parent):
        before=signature(source)
        tmp=side.with_suffix(".building.sqlite")
        tmp.unlink(missing_ok=True)
        started=time.monotonic()
        try:
            with closing(readonly(source)) as src, closing(sqlite3.connect(tmp)) as dst, dst:
                if src.execute("SELECT count(*) FROM page_meta WHERE archive=1").fetchone()[0]!=expected:
                    raise ValueError("Unexpected article count")
                dst.execute("CREATE TABLE titles(key TEXT NOT NULL,url TEXT NOT NULL,title TEXT NOT NULL,excerpt TEXT NOT NULL,fetched_at REAL,PRIMARY KEY(key,url)) WITHOUT ROWID")
                sql="SELECT p.url,p.title,substr(p.text,1,400),m.fetched_at FROM pages p JOIN page_meta m ON m.page_rowid=p.rowid AND m.url=p.url WHERE m.archive=1"
                def records():
                    for url,title,body,stamp in src.execute(sql):
                        if not valid_article(url) or not title_key(title) or not isinstance(body,str):
                            raise ValueError("Unexpected archive record")
                        yield title_key(title),url,title,body,stamp
                dst.executemany("INSERT INTO titles VALUES(?,?,?,?,?)",records())
                if dst.execute("SELECT count(*) FROM titles").fetchone()[0]!=expected:
                    raise ValueError("Title index count mismatch")
                if dst.execute("PRAGMA quick_check").fetchone()[0]!="ok":
                    raise ValueError("Title index integrity check failed")
            if before!=signature(source) or (source.parent/".writer.lock").exists():
                raise ValueError("Source changed during build")
            os.replace(tmp,side)
            info={"version":VERSION,"documents":expected,"snapshot_date":SNAPSHOT,"source":before,"sidecar":signature(side)}
            marker_tmp=marker.with_suffix(".tmp")
            marker_tmp.write_text(json.dumps(info),encoding="utf-8")
            os.replace(marker_tmp,marker)
        finally:
            tmp.unlink(missing_ok=True)
        return {"documents":expected,"index_bytes":side.stat().st_size,"build_ms":round((time.monotonic()-started)*1000,3)}

def selftest():
    from tempfile import TemporaryDirectory
    from index import build
    with TemporaryDirectory() as t:
        base=Path(t)
        source,side,marker=paths(base)
        source.parent.mkdir()
        items=[("12 декабря","Календарная дата декабря"),("Декабрь","Двенадцатый месяц"),("C++","Язык программирования"),("C","Другой язык")]
        data=source.parent/"test.jsonl"
        with data.open("w",encoding="utf-8") as f:
            for i,(title,body) in enumerate(items):
                f.write(json.dumps({"url":"https://ru.wikipedia.org/wiki/Test"+str(i),"title":title,"text":body,"archive":True,"fetched_at":1698796800},ensure_ascii=False)+"\n")
        build(str(source),data)
        assert build_titles(base,expected=4)["documents"]==4
        assert exact_rows(side," 12 ДЕКАБРЯ ")[0]["label"]=="12 декабря"
        assert not exact_rows(side,"13 декабря")
        assert exact_rows(side,"C++")[0]["label"]=="C++"
        assert exact_rows(side,"C")[0]["label"]=="C"
        assert not exact_rows(side,"C#")
        assert article_lookup(base,"декабрь")[1]=="exact_title"
        assert article_lookup(base,"календарная дата")[1]=="full_text"
        assert ready(base) is None  # fixture count not production-ready
    print("V231: 9 title-index fixture checks passed",flush=True)
