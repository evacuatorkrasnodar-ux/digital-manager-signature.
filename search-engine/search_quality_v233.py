"""V233 read-only search audit: 100 queries, no index rebuild."""
import json, time, os
from pathlib import Path
from urllib.parse import urlsplit
from archive_browser_search import archive_search
from search_intelligence_v231 import base_dir
from search_benchmark_v215 import percentile

GROUPS = {
"navigation": "Google|Яндекс|Telegram|Телеграм|Wikipedia|YouTube|GitHub|BMW|Apple|Microsoft",
"typos": "краснадар|музка|телеграмм|википедя|акустикаа|браузр|пагода|машына|наушнеки|компютер",
"layout": "vepsrf|rjvgm.nth|gj ujlf|ntktuhfv|zyltrc|vjir df|,hf e pth|frencrf|ghbdtn|rfktylfhm",
"cars": "BMW X5|BMW M5|Mercedes E class|Audi A6|Toyota Camry|Лада Веста|Kia Rio|Porsche 911|Volvo XC90|Hyundai Solaris",
"music": "музыка|джаз|рок музыка|классическая музыка|радио онлайн|акустическая система|бас гитара|FLAC|MP3|эквалайзер",
"technical": "C++|C#|Python|JavaScript|SQLite|HTML CSS|USB C|Wi-Fi|Bluetooth|Linux",
"russian": "Краснодар|Москва|Армения|история России|космос|математика|физика|биология|география|архитектура",
"english": "sound engineering|web browser|search engine|machine learning|computer science|classical music|electric cars|solar energy|digital audio|open source",
"questions": "как работает интернет|что такое звук|как настроить эквалайзер|что такое SSD|как работает двигатель|что такое браузер|как устроен компьютер|что такое частота|как работает радио|что такое стерео",
"edge": "SEYVEO|Сэйви|2026|1 января|4K|iPhone X|RTX 3060|USB-C кабель|ёлка|еще"
}
EXPECTED={"Google":"google.com","Яндекс":"yandex.ru","Telegram":"telegram.org","Телеграм":"telegram.org","Wikipedia":"wikipedia.org","YouTube":"youtube.com","GitHub":"github.com","BMW":"bmw.com","Apple":"apple.com","Microsoft":"microsoft.com"}

def main():
    os.environ["SEYVEO_DEEP_INDEX"]="231"
    rows=[]
    for group, bank in GROUPS.items():
        for q in bank.split("|"):
            t=time.perf_counter()
            row={"group":group,"query":q}
            try:
                result=archive_search(base_dir(),q)
                hits=result.get("results",[])
                row.update(status=result.get("status"),count=len(hits),top5=[{"title":h.get("label"),"url":h.get("url"),"corrected_query":h.get("corrected_query")} for h in hits[:5]])
                if q in EXPECTED:
                    domain=EXPECTED[q]
                    hosts=[urlsplit(h.get("url") or "").hostname or "" for h in hits[:5]]
                    row["navigation_top5"]=any(h==domain or h.endswith("."+domain) for h in hosts)
            except Exception as exc:
                row.update(status="error",count=0,error=str(exc))
            row["ms"]=round((time.perf_counter()-t)*1000,3)
            rows.append(row)
            print(len(rows),"/100",q,row["status"],row["ms"],flush=True)
    valid=[r for r in rows if r["status"] in ("ok","empty")]
    nav=[r for r in rows if "navigation_top5" in r]
    times=[r["ms"] for r in valid]
    p50=percentile(times,.5) if times else None
    p95=percentile(times,.95) if times else None
    report={"version":"V233","executed":len(rows),"valid":len(valid),"nonempty":sum(r["count"]>0 for r in rows),"navigation_top5":sum(r["navigation_top5"] for r in nav),"navigation_planned":len(EXPECTED),"p50_ms":p50,"p95_ms":p95,"rows":rows,"limits":"Nonempty results do not prove relevance; direct local calls, not browser latency."}
    report["ok"]=len(valid)==100 and report["navigation_top5"]==len(EXPECTED) and p50<=100 and p95<=300
    path=Path(__file__).resolve().parent.parent/"SEYVEO_Search_V233_audit.json"
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print("Report:",path,"OK:",report["ok"])
    return 0 if report["ok"] else 1

if __name__=="__main__":
    raise SystemExit(main())
