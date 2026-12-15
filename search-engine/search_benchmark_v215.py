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
            row["top5"].append({"label":str(item.get("label",""))[:300],"host":p.hostname or "","kind":item.get("archive_kind"),"url":str(item.get("url",""))[:8192]})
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

# V226: separate expanded coverage and repeatability test. These are synthetic
# queries, not independent human relevance labels. No changes to the archive.
EXPANDED_TOPICS = {
    "computing": ("видеокарта", "твердотельный накопитель", "локальная сеть", "файловая система", "виртуальная машина", "резервное копирование", "беспроводная клавиатура", "сетевой адаптер", "система охлаждения процессора", "блок питания компьютера"),
    "audio": ("акустическая система", "активный сабвуфер", "цифровой усилитель", "ламповый усилитель", "параметрический эквалайзер", "студийный монитор", "аналоговый микшер", "цифроаналоговый преобразователь", "акустическая панель", "беспроводные наушники"),
    "automotive": ("автоматическая коробка передач", "тормозная система", "система впрыска топлива", "турбокомпрессор", "автомобильный аккумулятор", "система охлаждения двигателя", "система стабилизации", "датчик давления шин", "электроусилитель руля", "автомобильный кондиционер"),
    "home": ("двухконтурный котёл", "газовая горелка", "тепловой насос", "циркуляционный насос", "умный термостат", "система вентиляции", "водяной тёплый пол", "солнечный коллектор", "фильтр воды", "система капельного полива"),
    "web": ("протокол HTTPS", "доменное имя", "поисковый индекс", "сертификат TLS", "кэш браузера", "веб сервер", "расширение браузера", "локальный сервер", "система управления контентом", "прогрессивное веб приложение"),
    "programming": ("язык JavaScript", "язык Rust", "база данных SQLite", "система контроля версий", "контейнер Docker", "регулярное выражение", "структура данных", "алгоритм сортировки", "асинхронная функция", "интерфейс API"),
    "science": ("магнитное поле", "электромагнитная волна", "гравитационное поле", "квантовая механика", "теплопроводность", "оптическая линза", "электрический ток", "звуковая волна", "спектральный анализ", "атмосферное давление"),
    "media": ("формат FLAC", "формат AAC", "формат WAV", "кодек H265", "контейнер MP4", "формат WebP", "растровая графика", "векторная графика", "цветовой профиль", "частота дискретизации"),
    "electronics": ("литий ионный аккумулятор", "сенсорный экран", "оптический датчик", "пьезоэлектрический датчик", "цифровой осциллограф", "импульсный блок питания", "светодиодная лампа", "сверхпроводник", "полевой транзистор", "контроллер заряда"),
    "ai": ("языковая модель", "нейронная сеть", "векторное представление", "обработка естественного языка", "машинное обучение", "распознавание речи", "синтез речи", "компьютерное зрение", "квантование модели", "поиск по документам"),
}

def expanded_exam(baseline):
    queries = [(group,q) for group,topics in EXPANDED_TOPICS.items()
               for topic in topics for q in (topic, "что такое "+topic, topic+" принцип работы")]
    assert len(queries)==300
    assert len({q.casefold() for _,q in queries})==300
    assert not ({q.casefold() for _,q in queries} & {r["query"].casefold() for r in baseline})
    # Deterministic shuffled order avoids repeating all variants consecutively.
    import random
    random.Random(226).shuffle(queries)
    repeats = [(r["group"],r["query"]) for r in baseline]
    random.Random(227).shuffle(repeats)
    rows, repeated = [], []
    original = {r["query"]:r for r in baseline}
    consecutive = 0
    start = time.monotonic()
    stop = None
    for stage, cases, destination in (("expanded",queries,rows),("repeat",repeats,repeated)):
        for group,q in cases:
            if time.monotonic()-start > 900:
                stop="time_budget"
                break
            row=ask(q)
            row["group"]=group
            if stage=="repeat":
                prev=original[q]
                row["same_status"]=prev["status"]==row["status"]
                row["same_top5_urls"]=[x["url"] for x in prev["top5"]]==[x["url"] for x in row["top5"]]
            destination.append(row)
            consecutive=0 if row["status"] in ("ok","empty") else consecutive+1
            if (len(rows)+len(repeated))%10==0 or consecutive:
                print("V226 extra:",len(rows)+len(repeated),"/ 400",stage,row["status"],flush=True)
            if consecutive>=5:
                stop="five_failures"
                break
            time.sleep(.15)
        if stop:
            break
    return {"planned":400,"complete":len(rows)==300 and len(repeated)==100,
            "stop_reason":stop,"elapsed_seconds":round(time.monotonic()-start,2),
            "expanded_summary":summary(rows),
            "expanded_groups":{g:summary([r for r in rows if r["group"]==g]) for g in EXPANDED_TOPICS},
            "repeat_summary":summary(repeated),
            "same_status":sum(r["same_status"] for r in repeated),
            "same_top5_urls":sum(r["same_top5_urls"] for r in repeated),
            "expanded_rows":rows,"repeat_rows":repeated,
            "note":"300 synthetic queries from 100 topics, then repeat the original 100. URL order stability is not relevance; cache and system load uncontrolled."}

# New topics with five different informational/commercial formulations each.
QUALITY_TOPICS = {
    "computing": ("жёсткий диск","операционная система","графический процессор","монитор 4K","сетевой коммутатор","точка доступа WiFi","оптический привод","карта памяти","источник бесперебойного питания","процессорный кулер"),
    "audio": ("полочная акустика","напольная акустика","акустический кабель","фонокорректор","проигрыватель винила","стереоресивер","AV ресивер","измерительный микрофон","звукоизоляция комнаты","пассивный кроссовер"),
    "automotive": ("дизельный двигатель","бензиновый двигатель","свеча зажигания","топливный фильтр","масляный фильтр","радиатор охлаждения","шаровая опора","рулевая рейка","автомобильный генератор","видеорегистратор"),
    "home": ("настенный котёл","расширительный бак","радиатор отопления","водонагреватель","посудомоечная машина","индукционная плита","робот пылесос","очиститель воздуха","бытовой увлажнитель","дренажный насос"),
    "web": ("протокол HTTP","сервер DNS","защита cookie","веб сокет","почтовый сервер","сетевой прокси","облачное хранилище","база знаний","поисковый робот","карта сайта"),
    "programming": ("язык TypeScript","язык Kotlin","язык Java","язык Swift","язык Csharp","формат JSON","формат CSV","хеш таблица","двоичное дерево","очередь задач"),
    "science": ("сила трения","закон Ома","электрическое сопротивление","закон сохранения энергии","скорость света","период колебаний","резонанс частот","солнечное затмение","космический телескоп","орбита планеты"),
    "media": ("формат JPEG","формат PNG","формат TIFF","формат SVG","кодек AV1","формат Opus","формат OGG","частота кадров","глубина цвета","динамический диапазон"),
    "electronics": ("диодный мост","электрический конденсатор","катушка индуктивности","трансформатор напряжения","операционный усилитель","датчик температуры","датчик движения","микроконтроллер","печатная плата","солнечная батарея"),
    "ai": ("обучение с учителем","обучение без учителя","градиентный спуск","механизм внимания","токенизация текста","контекстное окно","векторная база","поиск сходства","модель распознавания изображений","генерация текста"),
}

def quality_exam(baseline, expanded):
    import random
    queries=[(group,mode,template.format(topic)) for group,topics in QUALITY_TOPICS.items()
             for topic in topics for mode,template in (
                 ("neutral","{}"),("information","что такое {}"),("information","{} инструкция"),
                 ("commercial","{} цена"),("commercial","купить {}"))]
    previous={r["query"].casefold() for r in baseline+expanded}
    assert len(queries)==500 and len({q.casefold() for _,_,q in queries})==500
    assert not ({q.casefold() for _,_,q in queries} & previous)
    random.Random(228).shuffle(queries)
    rows=[]
    start=time.monotonic()
    stop=None
    consecutive=0
    for group,mode,q in queries:
        if time.monotonic()-start>1200:
            stop="time_budget"
            break
        row=ask(q)
        row.update(group=group,intent_fixture=mode)
        rows.append(row)
        consecutive=0 if row["status"] in ("ok","empty") else consecutive+1
        if len(rows)%10==0 or consecutive:
            print("V227 quality:",len(rows),"/ 500",row["status"],flush=True)
        if consecutive>=5:
            stop="five_failures"
            break
        time.sleep(.15)
    return {"planned":500,"complete":len(rows)==500,"stop_reason":stop,
            "elapsed_seconds":round(time.monotonic()-start,2),"summary":summary(rows),
            "groups":{g:summary([r for r in rows if r["group"]==g]) for g in QUALITY_TOPICS},
            "intents":{m:summary([r for r in rows if r["intent_fixture"]==m]) for m in ("neutral","information","commercial")},
            "rows":rows,"note":"500 queries from 100 topics. Intent labels describe the template, not actual user intent or relevance."}

def official_entry_checks():
    cases={
        "Python":"https://www.python.org/","SQLite":"https://sqlite.org/",
        "Windows":"https://www.microsoft.com/windows/","Гитхаб":"https://github.com/",
        "Мозилла":"https://www.mozilla.org/","Docker":"https://www.docker.com/",
        "язык Rust":"https://www.rust-lang.org/","Git":"https://git-scm.com/",
        "Гугл":"https://www.google.com/","Википедия":"https://ru.wikipedia.org/"}
    checks=[]
    for q,url in cases.items():
        row=ask(q)
        first=row["top5"][0] if row["top5"] else {}
        checks.append({"query":q,"expected":url,"actual":first.get("url"),
                       "passed":row["status"]=="ok" and first.get("kind")=="registered" and first.get("url")==url,
                       "response":row})
        time.sleep(.15)
    return {"cases":len(checks),"matched":sum(r["passed"] for r in checks),"rows":checks,
            "note":"Checks configured directory entries, not live page availability or independent relevance."}

def main():
    queries=[(group,q) for group,items in GROUPS.items() for q in items]
    assert len(queries)==100 and len({q for _,q in queries})==100
    assert percentile([1,2,3,4],.5)==2 and percentile([1,2,3,4],.95)==4
    label = sys.argv[1] if len(sys.argv) == 2 and sys.argv[1] in ("V215","V216","V217","V219","V220","V221","V222","V223","V224","V225","V226","V227") else "V215"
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
    if label in ("V221","V222","V223","V224","V225","V226","V227") and len(rows)==100 and result["summary"]["valid_responses"]==100:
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
    if label in ("V222","V223","V224","V225","V226","V227") and len(rows)==100 and result["summary"]["valid_responses"]==100:
        cases = {"краснадар":"краснодар","музка":"музыка",
                 "vepsrf":"музыка","rfktylfhm":"календарь",
                 "ноутбку":"ноутбук","gjujlf":"погода",
                 "rf r":"", "qzjxv 987654321":""}
        if label in ("V224","V225","V226","V227"):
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
    if label in ("V224","V225","V226","V227") and len(rows)==100 and result["summary"]["valid_responses"]==100:
        print("Read-only catalog domain audit...",flush=True)
        result["catalog_domain_audit"] = catalog_domain_audit()
        print("Catalog domain audit:",result["catalog_domain_audit"],flush=True)
    if label in ("V225","V226","V227") and len(rows)==100 and result["summary"]["valid_responses"]==100:
        checks=[]
        for q, expected in (("Телеграм",{"telegram.org"}),("telegram.org",{"telegram.org"}),
                            ("SEYVEO",set()),("Сэйвео",set()),("seyveo.com",set()),
                            ("seyveo.ru",set()),("telegram новости",set()),("telegram.org.evil.example",set())):
            row=ask(q)
            actual={r["host"] for r in row["top5"] if r["kind"]=="registered"}
            checks.append({"query":q,"expected":sorted(expected),"actual":sorted(actual),
                           "passed":actual==expected and row["status"] in ("ok","empty"),"response":row})
            time.sleep(.15)
        result["registered_site_checks"]={"matched":sum(r["passed"] for r in checks),"cases":len(checks),"rows":checks,
            "note":"Directory entries are curated addresses, not archive or live indexed documents."}
        print("Registered directory:",result["registered_site_checks"]["matched"],"/",len(checks),flush=True)
    if label in ("V226","V227") and len(rows)==100 and result["summary"]["valid_responses"]==100:
        print("V226 expanded exam: 300 new queries + 100 repeats",flush=True)
        result["expanded_exam"]=expanded_exam(rows)
    if label == "V227" and result.get("expanded_exam",{}).get("complete"):
        result["official_entry_checks"]=official_entry_checks()
        result["quality_exam"]=quality_exam(rows,result["expanded_exam"]["expanded_rows"])
    temp=path.with_suffix(".tmp")
    temp.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    os.replace(temp,path)
    print(json.dumps(result["summary"],ensure_ascii=False,indent=2))
    print("Report:",path)
    expanded=result.get("expanded_exam",{})
    expanded_ok=(label not in ("V226","V227") or (expanded.get("complete") and expanded["expanded_summary"]["valid_responses"]==300 and expanded["repeat_summary"]["valid_responses"]==100))
    quality=result.get("quality_exam",{})
    quality_ok=(label!="V227" or (quality.get("complete") and quality["summary"]["valid_responses"]==500 and result.get("official_entry_checks",{}).get("matched")==10))
    return 0 if len(rows)==100 and result["summary"]["valid_responses"]==100 and expanded_ok and quality_ok else 1

if __name__=="__main__":
    raise SystemExit(main())
