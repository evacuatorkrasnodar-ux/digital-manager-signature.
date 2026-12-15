"""V215 Search Benchmark: fixed synthetic queries against the local archive API.
No crawling, no AI, no writes to the search databases. Only writes its JSON report.
"""
import json
import math
import os
import time
import sys
from pathlib import Path
from collections import Counter
from urllib.request import Request, build_opener, ProxyHandler, HTTPRedirectHandler
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit

ORIGIN = "http://127.0.0.1:8791"
ENDPOINT = ORIGIN + "/api/seyveo-archive-search"
GROUPS = {
    "domains": ["bmw.ru","rutube.ru","wikipedia.org","yandex.ru","google.com","vk.com","ozon.ru","avito.ru","rbc.ru","habr.com"],
    "navigation": ["БМВ","Рутуб","Википедия","Яндекс","Гугл","ВКонтакте","Озон","Авито","РБК","Хабр"],
    "technology": ["компьютер","Windows","Linux","Python","браузер","поисковая система","искусственный интеллект","оперативная память","настройка роутера","ремонт ноутбука"],
    "audio": ["музыка","радио","наушники","акустика","эквалайзер","домашний кинотеатр","сабвуфер","настройка звука","усилитель звука","звуковая карта"],
    "automotive": ["автомобиль","BMW X5","Mercedes","шины","автосервис","эвакуатор","ремонт двигателя","запчасти","расход топлива","электромобиль"],
    "geography": ["Россия","Краснодар","Москва","Санкт-Петербург","Армения","Ереван","Сочи","Казань","Байкал","Чёрное море"],
    "everyday": ["рецепты","ремонт квартиры","газовый котёл","дом","сад","погода","календарь","спорт","книги","магазин"],
    "education": ["математика","физика","история России","русский язык","космос","Солнечная система","электричество","география","биология","программирование"],
    "long_queries": ["как выбрать наушники для музыки","как подключить колонки к компьютеру","как настроить эквалайзер","как создать сайт","как работает поисковая система","как установить Python","как выбрать зимние шины","как ухаживать за садом","как сделать резервную копию","как работает газовый котёл"],
    "variants": ["акустичиская система","краснадар","музка","bmw x5m","SEYVEO","C++","Wi-Fi","4K","фото видео","qzjxv 987654321"],
}
EXPECTED = dict(zip(GROUPS["domains"], GROUPS["domains"]))
EXPECTED.update(zip(GROUPS["navigation"], GROUPS["domains"]))

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

OPENER = build_opener(ProxyHandler({}), NoRedirect())

def ask(query):
    payload = json.dumps({"message": query}, ensure_ascii=False).encode("utf-8")
    req = Request(ENDPOINT, data=payload, headers={"Content-Type":"application/json","Origin":ORIGIN}, method="POST")
    start = time.perf_counter()
    row = {"query":query,"status":"error","count":0,"metadata":0,"articles":0,"top5":[]}
    try:
        with OPENER.open(req, timeout=15) as response:
            raw = response.read(262145)
        if len(raw) > 262144:
            raise ValueError("response too large")
        data = json.loads(raw)
        results = data.get("results")
        if not isinstance(results,list) or len(results)>20 or any(not isinstance(x,dict) for x in results):
            raise ValueError("invalid results")
        state = data.get("status")
        if state not in ("ok","empty","unconfigured","unavailable","busy"):
            raise ValueError("invalid status")
        if (state=="ok" and not results) or (state=="empty" and results):
            raise ValueError("inconsistent status")
        row.update(status=state,count=len(results),metadata=sum(x.get("archive_kind")=="metadata" for x in results),articles=sum(x.get("archive_kind")=="article" for x in results))
        row["corrected_query"] = data.get("corrected_query") or next((x.get("corrected_query") for x in results if x.get("corrected_query")), None)
        for item in results[:5]:
            p = urlsplit(str(item.get("url","")))
            row["top5"].append({"label":str(item.get("label",""))[:300],"host":p.hostname or "","kind":item.get("archive_kind")})
    except HTTPError as error:
        row["status"] = "http_"+str(error.code)
        error.close()
    except (OSError,ValueError,TypeError) as error:
        row["error_type"] = type(error).__name__
    row["ms"] = round((time.perf_counter()-start)*1000,2)
    if query in EXPECTED:
        domain = EXPECTED[query]
        row["expected_domain"] = domain
        row["expected_top5"] = any(x["host"]==domain or x["host"].endswith("."+domain) for x in row["top5"])
    return row

def percentile(values, p):
    if not values:
        return None
    return sorted(values)[max(0,math.ceil(p*len(values))-1)]

def summary(rows):
    good = [r for r in rows if r["status"] in ("ok","empty")]
    times = [r["ms"] for r in good]
    nav = [r for r in rows if "expected_top5" in r]
    ordinary = [r for r in rows if r.get("group") != "domains" and r["top5"]]
    def host_keys(row):
        return [x["host"].lower().removeprefix("www.") for x in row["top5"]]
    repeated = sum(len(set(host_keys(r))) < len(host_keys(r)) for r in ordinary)
    over_two = sum(any(host_keys(r).count(h)>2 for h in set(host_keys(r))) for r in ordinary)
    return {"attempted":len(rows),"valid_responses":len(good),
        "status_counts":dict(Counter(r["status"] for r in rows)),
        "p50_ms":percentile(times,.5),"p95_ms":percentile(times,.95),"max_ms":max(times,default=None),
        "nonempty":sum(r["status"]=="ok" for r in rows),
        "metadata_hits":sum(r["metadata"]>0 for r in rows),
        "article_hits":sum(r["articles"]>0 for r in rows),
        "navigation_top5_hits":sum(r["expected_top5"] for r in nav),"navigation_cases":len(nav),
        "ordinary_nonempty":len(ordinary),"ordinary_top5_repeated_host":repeated,"ordinary_top5_host_over_two":over_two}

def catalog_domain_audit():
    # Separate diagnostic, not part of HTTP latency measurements.
    # Scan only the URL metadata table, read-only, with a bounded time budget.
    import sqlite3
    from contextlib import closing
    targets = ("telegram.org", "t.me", "seyveo.com", "seyveo.ru")
    counts = {host: 0 for host in targets}
    db = (Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))
          / "SEYVEO" / "CommonCrawlPilot" / "FineWebCatalogV165" / "url-metadata.sqlite")
    if not db.is_file():
        return {"status":"unconfigured", "counts":None}
    start = time.monotonic()
    status = "complete"
    try:
        with closing(sqlite3.connect(db.resolve().as_uri() + "?mode=ro", uri=True, timeout=2)) as conn:
            conn.set_progress_handler(lambda: int(time.monotonic()-start > 60), 10000)
            sql = "SELECT url FROM page_meta WHERE archive=1 AND (" + " OR ".join("url LIKE ?" for _ in targets) + ")"
            for (url,) in conn.execute(sql, tuple("%"+host+"%" for host in targets)):
                if time.monotonic()-start > 60:
                    status = "incomplete"
                    break
                try:
                    parsed = urlsplit(url)
                    host = (parsed.hostname or "").rstrip(".").lower()
                    if parsed.scheme not in ("http","https") or parsed.username or parsed.password:
                        continue
                except ValueError:
                    continue
                for target in targets:
                    if host == target or host.endswith("." + target):
                        counts[target] += 1
    except (sqlite3.Error, OSError):
        status = "incomplete"
    return {"status":status,"counts":counts,"seconds":round(time.monotonic()-start,3),
            "note":"Archived URL rows with exact host or subdomain; no live URL checks. Incomplete counts are lower bounds."}

def main():
    queries=[(group,q) for group,items in GROUPS.items() for q in items]
    assert len(queries)==100 and len({q for _,q in queries})==100
    assert percentile([1,2,3,4],.5)==2 and percentile([1,2,3,4],.95)==4
    label = sys.argv[1] if len(sys.argv) == 2 and sys.argv[1] in ("V215","V216","V217","V219","V220","V221","V222","V223","V224","V225") else "V215"
    path=Path(__file__).resolve().parent.parent/f"SEYVEO_Search_{label}_audit.json"
    print(f"SEYVEO {label}: 100 local archive HTTP queries; no database changes.")
    print("Keep archive server running. Do not search in browser during test.")
    first=ask("Россия")
    print("Preflight:",first["status"],first["ms"],"ms")
    rows=[]
    if first["status"] in ("ok","empty"):
        for i,(group,q) in enumerate(queries,1):
            row=ask(q)
            row["group"]=group
            rows.append(row)
            print(f"{i:3}/100  {row['ms']:8.2f} ms  {row['status']:12}  {row['count']:2}  {q}",flush=True)
            if len(rows)>=5 and all(x["status"] not in ("ok","empty") for x in rows[-5:]):
                print("Stopped after five consecutive failures.")
                break
            time.sleep(.15)
    else:
        print("Local archive API unavailable. Start START_ARCHIVE_BROWSER.cmd and retry.")
    result={"version":"Search "+label,"endpoint":ENDPOINT,"preflight":first,"planned":100,"complete":len(rows)==100,
        "method":"sequential HTTP, preflight excluded, nearest-rank percentiles of valid responses only; OS cache uncontrolled",
        "summary":summary(rows),"groups":{g:summary([r for r in rows if r["group"]==g]) for g in GROUPS},
        "limitations":["Metadata and article results are mixed by existing service.","No independent relevance labels; navigation top5 is a narrow proxy.","URL availability not checked.","Not an independent verification of catalog document count.","No cold-start or concurrent-load measurement."],
        "rows":rows}
    if label in ("V221","V222","V223","V224","V225") and len(rows)==100 and result["summary"]["valid_responses"]==100:
        # Keep the original hundred unchanged. These additional cases exercise
        # curated aliases outside the original ten names, not an unseen relevance test.
        additional={"Гитхаб":"github.com","Ютуб":"youtube.com","Телеграм":"telegram.org",
                    "Майкрософт":"microsoft.com","Эпл":"apple.com","Мозилла":"mozilla.org",
                    "Stack Overflow":"stackoverflow.com","Почта России":"pochta.ru",
                    "Сбербанк":"sberbank.ru","Вайлдберриз":"wildberries.ru",
                    "BMW":"bmw.ru","В контакте":"vk.com"}
        checks=[]
        for q,domain in additional.items():
            row=ask(q)
            row["expected_domain"]=domain
            row["expected_top5"]=any(x["host"]==domain or x["host"].endswith("."+domain) for x in row["top5"])
            checks.append(row)
            print("Alias:",q,row["status"],row["expected_top5"],flush=True)
            time.sleep(.15)
        result["additional_alias_checks"]={"summary":summary(checks),"rows":checks,
            "note":"Separate curated-alias coverage checks; archive may not contain the expected domain."}
        print("Additional aliases:",result["additional_alias_checks"]["summary"]["navigation_top5_hits"],"/",len(checks))
    if label in ("V222","V223","V224","V225") and len(rows)==100 and result["summary"]["valid_responses"]==100:
        cases = {"краснадар":"краснодар","музка":"музыка",
                 "vepsrf":"музыка","rfktylfhm":"календарь",
                 "ноутбку":"ноутбук","gjujlf":"погода",
                 "rf r":"", "qzjxv 987654321":""}
        if label in ("V224","V225"):
            cases["акустичиская система"] = "акустическая система"
        checks=[]
        for q,expected in cases.items():
            row=ask(q)
            row["expected_correction"]=expected or None
            row["correction_matches"]=(row.get("corrected_query")==expected and row["status"]=="ok") if expected else (not row.get("corrected_query") and row["status"] in ("ok","empty"))
            checks.append(row)
            print("Correction:",q,row["status"],row.get("corrected_query"),row["correction_matches"],flush=True)
            time.sleep(.15)
        result["correction_checks"]={"matched":sum(r["correction_matches"] for r in checks),"cases":len(checks),"rows":checks,
            "note":"Checks reported correction metadata, not human relevance. Original nonempty results can legitimately prevent fallback."}
        result["telegram_domain_diagnostic"]=ask("telegram.org")
        print("Correction checks:",result["correction_checks"]["matched"],"/",len(checks))
        print("Telegram domain:",result["telegram_domain_diagnostic"]["status"],result["telegram_domain_diagnostic"]["count"])
    if label in ("V224","V225") and len(rows)==100 and result["summary"]["valid_responses"]==100:
        print("Read-only catalog domain audit...",flush=True)
        result["catalog_domain_audit"] = catalog_domain_audit()
        print("Catalog domain audit:",result["catalog_domain_audit"],flush=True)
    if label == "V225" and len(rows)==100 and result["summary"]["valid_responses"]==100:
        checks=[]
        for q, expected in (("Телеграм",{"telegram.org"}),("telegram.org",{"telegram.org"}),
                            ("SEYVEO",{"seyveo.com","seyveo.ru"}),("seyveo.com",{"seyveo.com"}),
                            ("seyveo.ru",{"seyveo.ru"}),("telegram новости",set()),("telegram.org.evil.example",set())):
            row=ask(q)
            actual={r["host"] for r in row["top5"] if r["kind"]=="registered"}
            checks.append({"query":q,"expected":sorted(expected),"actual":sorted(actual),
                           "passed":actual==expected and row["status"] in ("ok","empty"),"response":row})
            time.sleep(.15)
        result["registered_site_checks"]={"matched":sum(r["passed"] for r in checks),"cases":len(checks),"rows":checks,
            "note":"Directory entries are curated addresses, not archive or live indexed documents."}
        print("Registered directory:",result["registered_site_checks"]["matched"],"/",len(checks),flush=True)
    temp=path.with_suffix(".tmp")
    temp.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    os.replace(temp,path)
    print(json.dumps(result["summary"],ensure_ascii=False,indent=2))
    print("Report:",path)
    return 0 if len(rows)==100 and result["summary"]["valid_responses"]==100 else 1

if __name__=="__main__":
    raise SystemExit(main())
