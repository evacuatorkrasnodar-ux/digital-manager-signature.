"""V218: read-only A/B timing of Python process launch vs in-process archive search."""
import json
import os
import subprocess
import sys
import time
from pathlib import Path
from archive_browser_search import archive_search

QUERIES = ("bmw.ru", "yandex.ru", "habr.com", "Россия", "музыка",
           "BMW X5", "настройка звука", "Яндекс", "Python", "C++")
SCRIPT = Path(__file__).resolve().with_name("archive_browser_search.py")
BASE = Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"

def timed(query, mode):
    start = time.perf_counter()
    result = {}
    try:
        if mode == "process":
            p = subprocess.run([sys.executable, str(SCRIPT), query],
                capture_output=True, timeout=15, check=True, encoding="utf-8",
                env={**os.environ,"PYTHONIOENCODING":"utf-8"})
            result = json.loads(p.stdout)
        else:
            result = archive_search(BASE, query)
        status = result.get("status", "invalid")
    except subprocess.TimeoutExpired:
        status = "timeout"
    except Exception as error:
        status = type(error).__name__
    rows = result.get("results", [])
    return {"mode":mode,"status":status,"ms":round((time.perf_counter()-start)*1000,2),
            "count":len(rows),"urls":[r.get("url") for r in rows]}

def median(values):
    import statistics
    return round(statistics.median(values),2) if values else None

def main():
    report = SCRIPT.parent.parent/"SEYVEO_Search_V218_diagnostic.json"
    if not (BASE/"FineWebCatalogV165"/"url-metadata.sqlite").is_file():
        print("Catalog missing. No test performed.")
        return 1
    print("V218 diagnostic: 10 queries, two alternating passes, two modes.",flush=True)
    print("Read-only. Keep other workloads idle. No HTTP server required.",flush=True)
    rows = []
    for repeat in range(2):
        for i, query in enumerate(QUERIES):
            modes = ("process","in_process") if (repeat+i)%2==0 else ("in_process","process")
            pair = {mode:timed(query,mode) for mode in modes}
            a,b = pair["process"],pair["in_process"]
            valid = a["status"] in ("ok","empty") and b["status"] in ("ok","empty")
            same = valid and a["status"]==b["status"] and a["urls"]==b["urls"]
            row={"query":query,"repeat":repeat+1,"process":a,"in_process":b,
                 "same_results":same,"valid_pair":valid}
            rows.append(row)
            print(f"{len(rows):2}/20 {query}: process {a['ms']} ms; resident {b['ms']} ms; equal {same}",flush=True)
    good = [r for r in rows if r["valid_pair"] and r["same_results"]]
    summary = {"pairs":len(rows),"valid_equal_pairs":len(good),
               "process_p50_ms":median([r["process"]["ms"] for r in good]),
               "in_process_p50_ms":median([r["in_process"]["ms"] for r in good]),
               "paired_difference_p50_ms":median([r["process"]["ms"]-r["in_process"]["ms"] for r in good])}
    result = {"version":"V218 diagnostic","summary":summary,
              "limitations":["No HTTP overhead measured.","SQLite connections still opened per query in both modes.",
                 "In-process mode is a prototype, not a persistent server.","OS cache uncontrolled; alternating order reduces bias.",
                 "Subprocess has 15-second deadline; in-process call is synchronous and has no hard deadline.",
                 "Only ten distinct queries; not the V215 100-query benchmark."],"rows":rows}
    temp=report.with_suffix(".tmp")
    temp.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    os.replace(temp,report)
    print(json.dumps(summary,ensure_ascii=False,indent=2))
    print("Report:",report)
    return 0 if len(good)==len(rows) else 1

if __name__=="__main__":
    raise SystemExit(main())
