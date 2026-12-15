"""V160: verify multi-site assembly, independent refresh and failure isolation."""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from unittest.mock import patch
from multi_site_index import assemble, current
from index import search
from index_manager import run
from universal_search_audit import second_site
from quality_integration_audit import FLAG

def fixture(path, host, rows, final_newline=True):
    path.parent.mkdir(parents=True,exist_ok=True)
    records=[{"url":"https://"+host+"/"+slug,"title":title,"text":body,
              "fetched_at":time.time()-1} for slug,title,body in rows]
    path.write_text("\n".join(json.dumps(r,ensure_ascii=False) for r in records)
                    + ("\n" if final_newline else ""),encoding="utf-8")
    return path

def digest(path):
    with path.open("rb") as f:
        return hashlib.sha256(f.read()).hexdigest()

def offline(root):
    root.mkdir()
    store=root/"store"
    a="https://a.example/"
    b="https://b.example/"
    srca=fixture(root/"a"/"pages.jsonl","a.example",[
        ("main","Акустика","акустика общиймаркер"),
        ("copy","Акустика","акустика общиймаркер"),
        ("old","Старый документ","старыймаркер")],False)
    srcb=fixture(root/"b"/"pages.jsonl","b.example",[
        ("main","Акустика","акустика общиймаркер"),
        ("music","Музыка","музыка независимыймаркер")],False)
    hashes=[digest(srca),digest(srcb)]
    sources=[(a,srca),(b,srcb)]
    checks=[]
    def check(name,condition):
        checks.append({"name":name,"ok":bool(condition)})
        if not condition:
            raise AssertionError(name)
    first=assemble(store,sources)
    old=current(store)
    old_digest=digest(old)
    check("five captures, four indexed",first["documents"]==4 and
          sum(s["captured"] for s in first["sites"])==5)
    check("same-site duplicate excluded",len(first["sites"][0]["aliases"])==1)
    check("cross-site identical text kept",{
        x["url"] for x in search(str(old),"общиймаркер")
    }=={a+"main",b+"main"})
    check("source snapshots unchanged",hashes==[digest(srca),digest(srcb)])
    check("second site independently searchable",search(str(old),"независимыймаркер")[0]["url"]==b+"music")
    updated=fixture(root/"a-next"/"pages.jsonl","a.example",[
        ("main","Акустика","акустика общиймаркер"),
        ("copy","Новый документ","новыймаркер"),
        ("new","Свежий документ","свежиймаркер")])
    second=assemble(store,[(a,updated),(b,srcb)])
    new=current(store)
    check("new generation published",old!=new and second["documents"]==5)
    check("changed duplicate returns",search(str(new),"новыймаркер")[0]["url"]==a+"copy")
    check("missing document removed from replacement snapshot",not search(str(new),"старыймаркер"))
    check("unchanged domain retained",search(str(new),"независимыймаркер")[0]["url"]==b+"music" and digest(srcb)==hashes[1])
    check("old generation untouched",digest(old)==old_digest and bool(search(str(old),"старыймаркер")))
    pointer=(store/"CURRENT.json").read_bytes()
    invalid=fixture(root/"bad"/"pages.jsonl","foreign.example",[("bad","Bad","badmarker")])
    failed=False
    try:
        assemble(store,[(a,invalid),(b,srcb)])
    except ValueError:
        failed=True
    check("foreign source rejected",failed)
    check("failed build leaves pointer unchanged",(store/"CURRENT.json").read_bytes()==pointer and current(store)==new)
    check("failed build removed temporary generation",len(list(store.glob("generation-*")))==2)
    lock=store/".writer.lock"
    lock.mkdir()
    blocked=False
    try:
        assemble(store,sources)
    except FileExistsError:
        blocked=True
    finally:
        lock.rmdir()
    check("concurrent writer blocked",blocked and current(store)==new)
    env=dict(os.environ,PYTHONIOENCODING="utf-8")
    proc=subprocess.run([sys.executable,str(Path(__file__).with_name("multi_site_index.py")),
        str(store),"--query","независимыймаркер"],capture_output=True,encoding="utf-8",
        env=env,check=True,timeout=30)
    reopened=json.loads(proc.stdout)
    check("new Python process reopens published index",bool(reopened) and reopened[0]["url"]==b+"music")
    return {"ok":True,"checks":checks,"passed":len(checks),"first":first,"second":second,
            "scope":"local constructed snapshots; ordinary failure and process restart, not power-loss testing"}

def live(root):
    root.mkdir()
    with patch.dict(os.environ,{FLAG:"1"}):
        print("Books sandbox: up to 30 pages.",flush=True)
        books=run("https://books.toscrape.com/",root/"books",max_pages=30,delay=2)
        print("Quotes sandbox: up to 25 pages.",flush=True)
        quotes=second_site(root/"quotes")
        start=time.perf_counter()
        report=assemble(root/"store",[
            ("https://books.toscrape.com/",root/"books"/"pages.jsonl"),
            ("https://quotes.toscrape.com/",root/"quotes"/"pages.jsonl")])
        build_ms=round((time.perf_counter()-start)*1000,3)
        db=current(root/"store")
        cases=[]
        for q in ["books","music","science","Albert Einstein","Jane Austen","life","zzqnotfoundx"]:
            start=time.perf_counter()
            rows=search(str(db),q)
            ms=round((time.perf_counter()-start)*1000,3)
            cases.append({"query":q,"ms":ms,"count":len(rows),
                "top":[{"title":x["label"],"url":x["url"]} for x in rows[:3]]})
        assert report["documents"]==books["documents"]+quotes["build"]["documents"]
        assert cases[-1]["count"]==0
        return {"build":report,"assemble_ms":build_ms,"queries":cases,
                "note":"Two separately authorized sandbox captures combined; no independent relevance score."}

if __name__=="__main__":
    report={"version":"V160","ok":False,"production_changed":False,"errors":[]}
    try:
        with tempfile.TemporaryDirectory(prefix="seyveo-v160-") as tmp:
            root=Path(tmp)
            report["offline"]=offline(root/"offline")
            print("Offline:",report["offline"]["passed"],"checks passed.",flush=True)
            report["live"]=live(root/"live")
            report["ok"]=True
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    path=Path("SEYVEO_Browser_V160_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
