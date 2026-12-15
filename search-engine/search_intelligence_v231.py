"""V231 one-pass local audit: build title sidecar, test retrieval and merged search.
Existing V230 and 10-million-address databases are read-only.
"""
import json
import os
import time
from pathlib import Path
from contextlib import closing
from collections import Counter
import article_index_v231 as article
from deep_index_v230 import known_cases, peak_memory
from search_benchmark_v215 import GROUPS, EXPECTED, EXPANDED_TOPICS, QUALITY_TOPICS, percentile
from archive_browser_search import archive_search

def base_dir():
    return Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"

def stats(rows):
    times=[r["ms"] for r in rows]
    return {"cases":len(rows),"nonempty":sum(r["count"]>0 for r in rows),
            "p50_ms":percentile(times,.5),"p95_ms":percentile(times,.95),"max_ms":max(times,default=None),
            "modes":dict(Counter(r["mode"] for r in rows))}

def pilot(base):
    start=time.monotonic()
    article.selftest()
    source,side,marker=article.paths(base)
    built=article.build_titles(base)
    if article.ready(base)!=source:
        raise ValueError("V231 title index is not ready")
    catalog=source.parent/"catalog.sqlite"
    with closing(article.readonly(catalog)) as c:
        cases=known_cases(c,limit=400)
    cases += [("topic",t,None) for bank in (EXPANDED_TOPICS,QUALITY_TOPICS) for topics in bank.values() for t in topics]
    months="января февраля марта апреля мая июня июля августа сентября октября ноября декабря".split()
    dates=[str(d)+" "+m for d in (1,12) for m in months]
    cases += [("date",q,None) for q in dates]
    rows=[]
    began=time.monotonic()
    for i,(kind,q,target) in enumerate(cases,1):
        if time.monotonic()-began>=1200:
            break
        t=time.perf_counter()
        results,mode=article.article_lookup(base,q)
        rank=next((j for j,r in enumerate(results,1) if r["url"]==target),None) if target else None
        rows.append({"kind":kind,"query":q,"expected_url":target,"rank":rank,"mode":mode,
                     "count":len(results),"ms":round((time.perf_counter()-t)*1000,3),
                     "exact_title_first":bool(results and article.title_key(results[0]["label"])==article.title_key(q)),
                     "nonpartial":sum(not r.get("partial") and not r.get("corrected_query") for r in results),
                     "top5":[{"title":r["label"],"url":r["url"],"partial":bool(r.get("partial"))} for r in results[:5]]})
        if i%20==0 or i==len(cases):
            print("Article exam:",i,"/",len(cases),flush=True)
    by_kind={}
    for kind in ("title","body","topic","date"):
        group=[r for r in rows if r["kind"]==kind]
        s=stats(group)
        s["exact_title_first"]=sum(r["exact_title_first"] for r in group)
        if kind in ("title","body"):
            s.update(top1=sum(r["rank"]==1 for r in group),top5=sum(r["rank"] is not None and r["rank"]<=5 for r in group),top20=sum(r["rank"] is not None for r in group))
        by_kind[kind]=s
    # Test the very same merged function used by the browser. No HTTP, no AI.
    os.environ["SEYVEO_DEEP_INDEX"]="231"
    merged=[]
    merged_start=time.monotonic()
    from urllib.parse import urlsplit
    queries=[(g,q) for g,items in GROUPS.items() for q in items]
    for i,(g,q) in enumerate(queries,1):
        if time.monotonic()-merged_start>=600:
            break
        t=time.perf_counter()
        try:
            result=archive_search(base,q)
            hits=result.get("results",[])
            row={"group":g,"query":q,"status":result.get("status"),"count":len(hits),
                 "version":result.get("deep_index_version"),"mode":result.get("article_lookup_mode"),
                 "articles":sum(r.get("archive_kind")=="article" for r in hits),
                 "top5":[{"title":r["label"],"url":r["url"],"kind":r.get("archive_kind")} for r in hits[:5]]}
            if q in EXPECTED:
                domain=EXPECTED[q]
                row["navigation_top5"]=any((urlsplit(r["url"]).hostname or "")==domain or (urlsplit(r["url"]).hostname or "").endswith("."+domain) for r in hits[:5])
        except Exception as exc:
            row={"group":g,"query":q,"status":"error","count":0,"error":type(exc).__name__}
        row["ms"]=round((time.perf_counter()-t)*1000,3)
        merged.append(row)
        if i%10==0 or i==len(queries):
            print("Merged exam:",i,"/",len(queries),flush=True)
    good=[r for r in merged if r["status"] in ("ok","empty")]
    nav=[r for r in merged if "navigation_top5" in r]
    combined={"planned":len(queries),"executed":len(merged),"valid":len(good),
              "version_confirmed":sum(r.get("version")=="V231" for r in good),
              "with_articles":sum(r.get("articles",0)>0 for r in good),
              "navigation_cases":len(nav),"navigation_top5":sum(r["navigation_top5"] for r in nav),
              "p50_ms":percentile([r["ms"] for r in good],.5),"p95_ms":percentile([r["ms"] for r in good],.95),
              "status_counts":dict(Counter(r["status"] for r in merged)),"rows":merged}
    return {"version":"V231 Search Intelligence","ok":len(rows)==len(cases) and len(merged)==len(queries) and len(good)==len(queries) and combined["version_confirmed"]==len(queries),
            "documents":article.COUNT,"title_index":built,"article_exam":{"planned":len(cases),"executed":len(rows),"summary":by_kind,"rows":rows},
            "merged_exam":combined,"peak_process_working_set_bytes":peak_memory(),"elapsed_seconds":round(time.monotonic()-start,2),
            "limits":["Known-document probes are not independent relevance judgments.","Date cases check exact archived titles only, not current date answers.","SQLite budget is cooperative; no guarantee of exact wall-clock latency.","Merged exam uses direct Python calls, not HTTP or real browser.","No new documents or live web fetches; missing topics remain missing.","Readiness marker indicates built index, not release approval."]}

def main():
    report=Path(__file__).resolve().parent.parent/"SEYVEO_Search_V231_audit.json"
    try:
        result=pilot(base_dir())
    except Exception as exc:
        result={"version":"V231 Search Intelligence","ok":False,"error":type(exc).__name__+": "+str(exc)}
    tmp=report.with_suffix(".tmp")
    tmp.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    os.replace(tmp,report)
    print("Report:",report,"OK:",result["ok"],"Error:",result.get("error"),flush=True)
    return 0 if result["ok"] else 1

if __name__=="__main__":
    raise SystemExit(main())
