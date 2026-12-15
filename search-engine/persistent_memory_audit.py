"""V161 local persistence checks, plus explicitly isolated persistent sandbox."""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch
from multi_site_audit import fixture
from multi_site_index import current, assemble
from persistent_web_memory import initialize, refresh_site, status, prune, sources, FLAG
from index_manager import run
from index import search
from universal_search_audit import second_site
import crawler

def test(root):
    root.mkdir()
    store=root/"store"
    a="https://a.example/"
    b="https://b.example/"
    sa=fixture(root/"a"/"pages.jsonl","a.example",[("one","Акустика","старыймаркер")])
    sb=fixture(root/"b"/"pages.jsonl","b.example",[("two","Музыка","независимыймаркер")])
    checks=[]
    def check(name,value):
        checks.append({"name":name,"ok":bool(value)})
        if not value:
            raise AssertionError(name)
    initialize(store,[(a,sa),(b,sb)])
    first=current(store)
    sa.unlink()
    sb.unlink()
    check("retained source snapshots survive original deletion",len(sources(store))==2)
    check("disk status reports both sites",status(store)["documents"]==2)
    with patch.object(crawler,"fetch",side_effect=AssertionError("unexpected network")) as mock:
        result=refresh_site(store,a)
        check("fresh capture avoids network",not result["changed"] and not mock.called)
    def fetch(url,delay,html_only=False,conditional=None):
        if url==a+"robots.txt":
            return "User-agent: *\nDisallow:\n","text/plain",{}
        if url==a+"one":
            return "<title>Акустика</title><main>новыймаркер</main>","text/html",{}
        raise AssertionError("unexpected URL "+url)
    with patch.object(crawler,"fetch",side_effect=fetch):
        result=refresh_site(store,a,min_age=0)
        check("stale site updated independently",result["changed"])
        check("new content searchable",bool(search(str(current(store)),"новыймаркер")))
        check("other site unchanged",bool(search(str(current(store)),"независимыймаркер")))
        check("previous index retained",first.is_file() and bool(search(str(first),"старыймаркер")))
        check("backup count bounded",status(store)["generation_count"]==2)
        blocked=False
        try:
            refresh_site(store,a,min_age=0)
        except RuntimeError:
            blocked=True
        check("third generation rejected before network",blocked)
    env=dict(os.environ,PYTHONIOENCODING="utf-8")
    cmd=[sys.executable,str(Path(__file__).with_name("persistent_web_memory.py")),str(store)]
    p=subprocess.run(cmd+["query","независимыймаркер"],capture_output=True,encoding="utf-8",
                     env=env,check=True,timeout=30)
    check("separate process reopens disk memory",json.loads(p.stdout)[0]["url"]==b+"two")
    active=current(store)
    removed=prune(store)
    check("explicit offline cleanup retains current",len(removed["removed"])==1 and
          not first.exists() and active==current(store))
    check("disk usage reported",status(store)["stored_bytes"]>0)
    failed=False
    try:
        assemble(store,sources(store),retain_sources=True,max_generation_bytes=1)
    except ValueError:
        failed=True
    check("byte budget blocks publication",failed and current(store)==active and
          status(store)["generation_count"]==1)
    return {"ok":True,"checks":checks,"passed":len(checks),"scope":"local mock responses; process restart, not OS reboot or power loss"}

def demo(store):
    store=Path(store).resolve()
    if (store/"CURRENT.json").exists():
        action="reopened_existing"
    else:
        with tempfile.TemporaryDirectory(prefix="seyveo-v161-seeds-") as tmp:
            root=Path(tmp)
            with patch.dict(os.environ,{FLAG:"1"}):
                print("Creating persistent pilot from two authorized test sites.",flush=True)
                run("https://books.toscrape.com/",root/"books",max_pages=30,delay=2)
                second_site(root/"quotes")
                initialize(store,[("https://books.toscrape.com/",root/"books"/"pages.jsonl"),
                                  ("https://quotes.toscrape.com/",root/"quotes"/"pages.jsonl")])
        action="initialized"
    info=status(store)
    with patch.dict(os.environ,{FLAG:"1"}):
        queries=[{"query":q,"count":len(search(str(current(store)),q))} for q in
                 ("books","music","Albert Einstein","life","zzqnotfoundx")]
    assert queries[-1]["count"]==0
    return {"action":action,"directory":str(store),"status":info,"queries":queries,
            "note":"Persistent isolated pilot; no automatic deletion or scheduled crawling."}

if __name__=="__main__":
    report={"version":"V161","ok":False,"production_changed":False,"errors":[]}
    try:
        with tempfile.TemporaryDirectory(prefix="seyveo-v161-test-") as tmp:
            report["offline"]=test(Path(tmp)/"test")
        print("Offline:",report["offline"]["passed"],"checks passed.",flush=True)
        base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))
        report["persistent"]=demo(base/"SEYVEO"/"WebMemoryPilot")
        report["ok"]=True
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    path=Path("SEYVEO_Browser_V161_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
