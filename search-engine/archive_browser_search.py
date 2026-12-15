"""V217: read-only local archive search with bounded URL-key lookup."""
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit, unquote
from index import search, _layout_candidate, _one_edit
import archive_quality_v227 as quality
from article_quality_v229 import ranked as deep_rank
import article_index_v231 as deep231
import result_quality_v232 as cleanup


# V216: cross-corpus ordering uses visible lexical evidence, not incomparable BM25 scores.
# A domain query is navigation intent; only matching hosts are returned.
def domain_query(query):
    q = query.strip().casefold().rstrip(".")
    if len(q) > 253 or not re.fullmatch(r"[a-z0-9\u0400-\u04ff-]+(?:\.[a-z0-9\u0400-\u04ff-]+)+", q):
        return None
    try:
        labels = q.encode("idna").decode("ascii").split(".")
    except UnicodeError:
        return None
    if not all(re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", x) for x in labels):
        return None
    if not (labels[-1].isalpha() and len(labels[-1]) >= 2 or labels[-1].startswith("xn--")):
        return None
    return ".".join(labels)

def host_of(row):
    try:
        return (urlsplit(row["url"]).hostname or "").rstrip(".").encode("idna").decode("ascii").lower()
    except (ValueError, UnicodeError):
        return ""


def exact_domain_rows(db, host):
    """Bounded read-only URL-key seeks; no FTS query or new index."""
    from contextlib import closing
    import sqlite3
    variants = [host]
    try:
        unicode_host = host.encode("ascii").decode("idna")
        if unicode_host != host:
            variants.append(unicode_host)
    except UnicodeError:
        pass
    found = {}
    with closing(sqlite3.connect(Path(db).resolve().as_uri() + "?mode=ro", uri=True)) as conn:
        for scheme in ("https", "http"):
            for name in variants:
                for candidate in (name, "www." + name):
                    root = scheme + "://" + candidate
                    # Exact bare URL and root page first, then a bounded path range.
                    exact = conn.execute(
                        "SELECT url,fetched_at,archive FROM page_meta WHERE url IN (?,?) AND archive=1 ORDER BY length(url),url",
                        (root, root + "/")).fetchall()
                    paths = conn.execute(
                        "SELECT url,fetched_at,archive FROM page_meta WHERE url>=? AND url<? AND archive=1 ORDER BY url LIMIT 20",
                        (root + "/", root + "0")).fetchall()
                    for url, stamp, archived in exact + paths:
                        row = {"url":url,"label":urlsplit(url).hostname,"snippet":"","score":0.0,
                               "partial":False,"fetched_at":stamp,"archive":bool(archived)}
                        if host_of(row) in (host, "www." + host):
                            found.setdefault(url,row)
    # Prefer actual root pages, HTTPS, then the shorter URL. Never synthesize a URL.
    return sorted(found.values(), key=lambda row: (
        urlsplit(row["url"]).path not in ("","/") or bool(urlsplit(row["url"]).query),
        urlsplit(row["url"]).scheme != "https",
        host_of(row) != host, len(row["url"]), row["url"]))[:20]

def domain_selftest():
    import sqlite3
    import tempfile
    from contextlib import closing
    with tempfile.TemporaryDirectory() as folder:
        db = Path(folder) / "sample.sqlite"
        with closing(sqlite3.connect(db)) as conn, conn:
            conn.execute("CREATE TABLE page_meta(url TEXT PRIMARY KEY,fetched_at REAL,archive INTEGER) WITHOUT ROWID")
            urls = ["https://example.org/a","https://example.org/","http://example.org/",
                    "https://www.example.org/x","https://example.org.evil.net/",
                    "https://notexample.org/","https://shop.example.org/",
                    "https://example.org@evil.net/","https://пример.рф/"]
            conn.executemany("INSERT INTO page_meta VALUES (?,1,1)", [(u,) for u in urls])
            conn.execute("INSERT INTO page_meta VALUES ('https://example.org/live',1,0)")
            plan = conn.execute("EXPLAIN QUERY PLAN SELECT url FROM page_meta WHERE url>=? AND url<? ORDER BY url LIMIT 20",("https://example.org/","https://example.org0")).fetchall()
            assert any("SEARCH" in str(row) and "PRIMARY KEY" in str(row) for row in plan), plan
        results = exact_domain_rows(db,"example.org")
        assert len(results) == 4 and results[0]["url"] == "https://example.org/"
        assert {row["url"] for row in results} == set(urls[:4])
        assert exact_domain_rows(db,"missing.org") == []
        assert exact_domain_rows(db,"xn--e1afmkfd.xn--p1ai")[0]["url"] == urls[-1]
    print("V217: 5 URL-key lookup checks passed")

def words(value):
    return re.findall(r"[^\W_]+", value.casefold().replace("ё", "е"))

_FILLERS = frozenset("как что где когда какой какая какие такое пожалуйста расскажи покажи найди поищи в на и для по о об с из the a an how to what is".split())

# V226: bounded lexical reranking of existing URL candidates, not page content.
def rank_url_evidence(query, rows):
    if (os.environ.get("SEYVEO_URL_EVIDENCE") == "0" or domain_query(query)
            or not re.fullmatch(r"[a-zA-Zа-яА-ЯёЁ0-9 -]{1,160}", query)):
        return rows
    terms = list(dict.fromkeys(w for w in words(query) if w not in _FILLERS))
    # Restrict to multi-term queries. Avoid overconfidence on a single token.
    if not 2 <= len(terms) <= 12 or not any(len(t) >= 4 for t in terms):
        return rows
    def key(row):
        # Corrections and partial matches retain their status; do not score
        # corrected results against the wrong input. Query params aren't evidence.
        if row.get("corrected_query"):
            return (int(not row.get("partial")), 0, 0)
        try:
            p = urlsplit(row["url"])
            host = p.hostname or ""
            try:
                host = host.encode("ascii").decode("idna")
            except (UnicodeError, ValueError):
                pass
            tokens = words(host + " " + unquote(p.path[:8192]))
        except (ValueError, KeyError, TypeError):
            return (0, 0, 0)
        exact = sum(t in tokens for t in terms)
        covered = sum(any(w == t or (len(t) >= 5 and w.startswith(t)) for w in tokens) for t in terms)
        # Promote only when all terms are visibly represented. Otherwise preserve
        # the previous order, except for partial results with different coverage.
        return (int(not row.get("partial")), int(covered == len(terms)), exact if covered == len(terms) else (covered if row.get("partial") else 0))
    if any(r.get("corrected_query") for r in rows):
        return rows
    return sorted(rows, key=key, reverse=True)

def url_evidence_selftest():
    def row(url, **kw):
        return dict(url=url, **kw)
    a = row("https://example.org/other")
    b = row("https://example.net/настройка-звука")
    c = row("https://example.com/?q=настройка-звука")
    d = row("https://example.org/%D0%BD%D0%B0%D1%81%D1%82%D1%80%D0%BE%D0%B9%D0%BA%D0%B0-%D0%B7%D0%B2%D1%83%D0%BA%D0%B0")
    e = row("https://example.org/настройка", partial=True)
    p = row("https://example.net/настройка-звука", partial=True)
    old = os.environ.pop("SEYVEO_URL_EVIDENCE", None)
    try:
        assert rank_url_evidence("настройка звука", [a,b,c]) == [b,a,c]
        assert rank_url_evidence("как настроить звук", [a,b]) == [a,b]
        assert rank_url_evidence("настройка звука", [a,d]) == [d,a]
        assert rank_url_evidence("настройка звука", [p,a,e]) == [a,p,e]
        assert rank_url_evidence("настройка звука", [c,a]) == [c,a]
        assert rank_url_evidence("example.org", [a,b]) == [a,b]
        assert rank_url_evidence("C++", [a,b]) == [a,b]
        assert rank_url_evidence("музыка", [a,b]) == [a,b]
        assert rank_url_evidence("настройка звука", [a,dict(b,corrected_query="настройка звука")])[0] == a
        assert rank_url_evidence("настройка звука", []) == []
        os.environ["SEYVEO_URL_EVIDENCE"] = "0"
        assert rank_url_evidence("настройка звука", [a,b]) == [a,b]
    finally:
        if old is None:
            os.environ.pop("SEYVEO_URL_EVIDENCE", None)
        else:
            os.environ["SEYVEO_URL_EVIDENCE"] = old
    print("V226: 11 URL evidence checks passed")

def merge_results(query, articles, metadata):
    host = domain_query(query)
    if host:
        matched = [row for row in metadata if host_of(row) == host or host_of(row).endswith("." + host)]
        # Keep exact host and www first; within each tier preserve existing lexical order.
        return sorted(matched, key=lambda row: host_of(row) not in (host, "www." + host))[:20]

    terms = [w for w in dict.fromkeys(words(query)) if w not in _FILLERS][:12] or words(query)[:12]
    if not terms:
        return []
    def covers(tokens):
        # Exact token or sufficiently long prefix; do not treat short fragments as evidence.
        return all(any(w == t or (len(t) >= 5 and w.startswith(t)) for w in tokens) for t in terms)
    strong, supporting = [], []
    for row in articles:
        if row.get("partial") or row.get("corrected_query"):
            continue
        title = words(str(row.get("label", "")))
        snippet = words(str(row.get("snippet", "")))
        if covers(title):
            strong.append(row)
        elif covers(title + snippet):
            supporting.append(row)
    # Exact title matches lead; archive addresses are not pushed below incidental
    # mentions in full-text articles. Weak/partial article hits are omitted.
    # Limit supporting articles to three, without inventing evidence for metadata.
    metadata = rank_url_evidence(query, metadata)
    return (strong[:10] + metadata + supporting[:3] + strong[10:])[:20]



# V221: small curated navigation hints, never generated URLs or automatic redirects.
# Exact aliases only; ordinary text results are retained even for ambiguous names.
NAVIGATION_ALIASES = {
    "бмв": "bmw.ru", "bmw": "bmw.ru",
    "рутуб": "rutube.ru", "rutube": "rutube.ru",
    "википедия": "wikipedia.org", "wikipedia": "wikipedia.org",
    "яндекс": "yandex.ru", "yandex": "yandex.ru",
    "гугл": "google.com", "google": "google.com",
    "вконтакте": "vk.com", "в контакте": "vk.com", "vk": "vk.com",
    "озон": "ozon.ru", "ozon": "ozon.ru",
    "авито": "avito.ru", "avito": "avito.ru",
    "рбк": "rbc.ru", "rbc": "rbc.ru",
    "хабр": "habr.com", "habr": "habr.com",
    "гитхаб": "github.com", "github": "github.com",
    "ютуб": "youtube.com", "youtube": "youtube.com",
    "телеграм": "telegram.org", "telegram": "telegram.org",
    "майкрософт": "microsoft.com", "microsoft": "microsoft.com",
    "эпл": "apple.com", "apple": "apple.com",
    "мозилла": "mozilla.org", "mozilla": "mozilla.org",
    "стек оверфлоу": "stackoverflow.com", "stack overflow": "stackoverflow.com",
    "почта россии": "pochta.ru",
    "сбербанк": "sberbank.ru", "sberbank": "sberbank.ru",
    "вайлдберриз": "wildberries.ru", "wildberries": "wildberries.ru",
}

def navigation_domain(query):
    return NAVIGATION_ALIASES.get(" ".join(query.casefold().split()))

def promote_navigation(query, rows, lookup):
    domain = navigation_domain(query)
    if not domain:
        return rows
    try:
        candidates = lookup(domain).get("results", [])
        matched = [r for r in candidates if r.get("archive_kind") == "metadata"
                   and r.get("archive") and (host_of(r) == domain or host_of(r).endswith("." + domain))]
        if not matched:
            return rows
        first = next((r for r in matched if urlsplit(r["url"]).scheme == "https"), matched[0])
    except Exception:
        # A failed optional hint must not replace the ordinary search result.
        return rows
    return ([first] + [r for r in rows if r["url"] != first["url"]])[:20]

def navigation_selftest():
    candidate = {"url":"https://github.com/archive", "archive_kind":"metadata", "archive":True}
    wrong = {"url":"https://github.com.evil.example/", "archive_kind":"metadata", "archive":True}
    normal = {"url":"https://example.org/article", "archive_kind":"metadata", "archive":True}
    calls = []
    def lookup(domain):
        calls.append(domain)
        return {"results":[wrong,candidate]}
    assert promote_navigation(" ГИТХАБ ", [normal], lookup) == [candidate,normal]
    assert calls == ["github.com"]
    assert promote_navigation("github", [normal,candidate], lookup) == [candidate,normal]
    assert promote_navigation("github issues", [normal], lookup) == [normal]
    assert len(calls) == 2
    assert promote_navigation("github", [normal], lambda d: {"results":[wrong]}) == [normal]
    assert promote_navigation("github", [normal], lambda d: {"results":[]}) == [normal]
    assert navigation_domain("ПОЧТА   РОССИИ") == "pochta.ru"
    assert navigation_domain("озон в атмосфере") is None
    assert navigation_domain("bmw.ru") is None
    print("V221: 10 navigation hint checks passed")


# V222: conservative archive-only fallback using the existing edit/layout helpers.
# A small explicit lexicon is not a general spellchecker. Never change URLs or
# identifiers; V224 permits a single retry for partial-only or singleton layout hits.
_CORRECTION_WORDS = frozenset("""
автомобиль автомобили двигатель ремонт запчасти колесо колеса шины тормоза
акустика акустическая акустический система музыка музыкальный песня песни
наушники колонка колонки усилитель эквалайзер сабвуфер звук звука настройка
кино кинотеатр фильм фильмы видео радио аудио фотография фотографии
компьютер ноутбук процессор память оперативная монитор экран клавиатура
браузер поиск поисковая интернет сайт сайты роутер телефон смартфон
программа программы программирование калькулятор календарь документы
электричество математика физика история география биология космос
краснодар москва петербург сочи казань екатеринбург новосибирск
россия армения ереван байкал волгоград ростов самара владивосток
погода прогноз рецепт рецепты магазин магазины доставка покупка
квартира дом сад котел котёл отопление спорт книги книга
как что где когда какой какая какие для на в и по с из
выбрать подключить настроить установить создать скачать найти купить
python linux windows android iphone apple microsoft github telegram youtube
""".split()) | frozenset(NAVIGATION_ALIASES)

def correction_candidate(query):
    if domain_query(query) or navigation_domain(query):
        return None
    q = " ".join(query.casefold().split())
    if not re.fullmatch(r"[a-zа-яё ]{4,160}", q):
        return None
    tokens = q.split()
    if not 1 <= len(tokens) <= 8:
        return None
    if all(t in _CORRECTION_WORDS for t in tokens):
        return None
    layout = _layout_candidate(q)
    if layout and (navigation_domain(layout) or all(t in _CORRECTION_WORDS for t in layout.split())):
        # Don't reinterpret a sentence containing known correctly typed words.
        if not any(t in _CORRECTION_WORDS for t in tokens):
            return layout
    missing = [i for i,t in enumerate(tokens) if t not in _CORRECTION_WORDS]
    if len(missing) != 1:
        return None
    i = missing[0]
    term = tokens[i]
    if not re.fullmatch(r"[а-яё]{5,24}", term):
        return None
    candidates = [w for w in _CORRECTION_WORDS if re.fullmatch(r"[а-яё]+",w) and _one_edit(term,w)]
    if len(candidates) != 1:
        return None
    tokens[i] = candidates[0]
    return " ".join(tokens)

def recover_empty_query(query, result, lookup):
    status = result.get("status")
    if status not in ("ok", "empty"):
        return result
    candidate = correction_candidate(query)
    if not candidate:
        return result
    original = result.get("results", [])
    if status == "ok":
        if os.environ.get("SEYVEO_WEAK_CORRECTION") == "0":
            return result
        # A nonempty full-match result normally wins. Allow a retry only for
        # partial-only results or a singleton hit with a known EN->RU layout.
        layout = _layout_candidate(query)
        singleton_layout = (len(original) == 1 and layout == candidate
                            and bool(re.fullmatch(r"[a-z ]+", query.strip().lower()))
                            and bool(re.fullmatch(r"[а-яё ]+", candidate)))
        if not original or not (all(r.get("partial") for r in original) or singleton_layout):
            return result
    alternative = lookup(candidate)
    if alternative.get("status") != "ok":
        return result
    rows = [dict(r, corrected_query=candidate) for r in alternative["results"]
            if not r.get("partial") and r.get("corrected_query", candidate) == candidate]
    if not rows:
        return result
    # Keep unmatched original results separately available in the returned list,
    # after corrected results. The correction label remains explicit.
    seen = {r["url"] for r in rows if "url" in r}
    if status == "ok":
        # Reserve one slot for an original hit when it differs.
        originals = [r for r in original if r.get("url") not in seen]
        if originals:
            rows = rows[:19] + originals[:max(1,20-len(rows[:19]))]
    return dict(alternative, results=rows[:20], corrected_query=candidate)

def correction_selftest():
    assert correction_candidate("краснадар") == "краснодар"
    assert correction_candidate("музка") == "музыка"
    assert correction_candidate("акустичиская система") == "акустическая система"
    assert correction_candidate("vsep rf") is None
    assert correction_candidate("vepsrf") == "музыка"
    assert correction_candidate("rfktylfhm") == "календарь"
    assert correction_candidate("музыка") is None
    assert correction_candidate("BMW X5") is None
    assert correction_candidate("C++") is None
    assert correction_candidate("bmw.ru") is None
    assert correction_candidate("qzjxv 987654321") is None
    empty = {"status":"empty","results":[]}
    normal = {"status":"ok","results":[{"url":"https://example.org/"}]}
    assert recover_empty_query("музка", normal, lambda q: None) is normal
    assert recover_empty_query("музка", empty, lambda q: normal)["results"][0]["corrected_query"] == "музыка"
    assert recover_empty_query("музка", empty, lambda q: {"status":"ok","results":[{"partial":True}]}) is empty
    print("V222: 14 correction checks passed")
    old = os.environ.pop("SEYVEO_WEAK_CORRECTION", None)
    try:
        partial = {"status":"ok","results":[{"url":"https://old.example/", "partial":True}]}
        assert recover_empty_query("акустичиская система", partial, lambda q: normal)["corrected_query"] == "акустическая система"
        assert recover_empty_query("gjujlf", normal, lambda q: normal)["corrected_query"] == "погода"
        assert recover_empty_query("gjujlf", normal, lambda q: empty) is normal
        assert recover_empty_query("музка", normal, lambda q: normal) is normal
        two = {"status":"ok","results":normal["results"]*2}
        assert recover_empty_query("gjujlf", two, lambda q: normal) is two
        assert recover_empty_query("gjujlf", {"status":"unavailable"}, lambda q: normal)["status"] == "unavailable"
        assert recover_empty_query("gjujlf", normal, lambda q: {"status":"ok","results":[{"partial":True}]}) is normal
        kept = recover_empty_query("акустичиская система", partial, lambda q: normal)
        assert kept["results"][-1] == partial["results"][0]
        os.environ["SEYVEO_WEAK_CORRECTION"] = "0"
        assert recover_empty_query("gjujlf", normal, lambda q: normal) is normal
    finally:
        if old is None:
            os.environ.pop("SEYVEO_WEAK_CORRECTION", None)
        else:
            os.environ["SEYVEO_WEAK_CORRECTION"] = old
    print("V224: 9 weak-result correction checks passed")

def diversify_results(query, rows):
    """V220: stable host diversity in top five, only among existing candidates."""
    if domain_query(query) or len(rows) < 3:
        return rows
    first, deferred = [], []
    counts = {}
    for row in rows:
        host = host_of(row)
        key = host.removeprefix("www.")
        if len(first) < 5 and counts.get(key, 0) < 2:
            first.append(row)
            counts[key] = counts.get(key, 0) + 1
        else:
            deferred.append(row)
    # No result discarded; if alternatives are scarce, fill with prior matches.
    return first + deferred

def diversity_selftest():
    def row(host, n):
        return {"url": "https://" + host + "/" + str(n)}
    a = [row("example.org", n) for n in range(5)]
    b = row("other.org", 0)
    c = row("third.org", 0)
    d = row("fourth.org", 0)
    rows = a + [b, c, d]
    assert diversify_results("test", rows) == a[:2] + [b, c, d] + a[2:]
    assert diversify_results("example.org", rows) == rows
    assert diversify_results("test", a) == a
    assert diversify_results("test", []) == []
    assert diversify_results("test", a[:2] + [row("www.example.org", 5), b])[2] == b
    assert len(diversify_results("test", rows)) == len(rows)
    print("V220: 6 host diversity checks passed")

def ranking_selftest():
    def row(url, label, snippet="", **kwargs):
        return dict(url=url,label=label,snippet=snippet,**kwargs)
    unrelated = row("https://ru.wikipedia.org/wiki/a","Киевская Русь","Россия")
    relevant = row("https://ru.wikipedia.org/wiki/b","Россия","Государство")
    mention = row("https://ru.wikipedia.org/wiki/c","Школа","музыка")
    partial = row("https://ru.wikipedia.org/wiki/d","Музыка",partial=True)
    exact = row("https://example.org/","example.org")
    www = row("https://www.example.org/","www.example.org")
    sub = row("https://shop.example.org/","shop.example.org")
    wrong = row("https://notexample.org/","notexample.org")
    spoof = row("https://example.org.evil.net/","example.org.evil.net")
    assert merge_results("example.org",[unrelated],[wrong,sub,spoof,exact,www]) == [exact,www,sub]
    assert merge_results("EXAMPLE.ORG.",[unrelated],[wrong,spoof]) == []
    assert merge_results("Россия",[unrelated,relevant],[exact])[0] == relevant
    assert merge_results("музыка",[mention,partial,unrelated],[exact]) == [exact,mention]
    assert merge_results("настройка звука",[unrelated],[exact]) == [exact]
    assert merge_results("музыка",[partial,unrelated],[]) == []
    assert len(merge_results("музыка",[],[exact]*25)) == 20
    assert domain_query("пример.рф") == "xn--e1afmkfd.xn--p1ai"
    assert domain_query("3.14") is None and domain_query("https://example.org") is None
    print("V216: 9 ranking checks passed")

# V225: small explicit navigation directory, independent of the archive.
# Registration is not crawling, a verified live page, or an archive capture.
# Only exact names and domains match; never manufacture URLs from user input.
_REGISTERED_SITES = (
    ("https://telegram.org/", "Telegram", ("telegram", "телеграм", "telegram.org", "www.telegram.org")),
    # Curated canonical entry points, not fetched or verified live.
    ("https://www.python.org/", "Python · официальный сайт", ("python", "python.org", "www.python.org")),
    ("https://sqlite.org/", "SQLite · официальный сайт", ("sqlite", "sqlite.org", "база данных sqlite")),
    ("https://www.microsoft.com/windows/", "Windows · Microsoft", ("windows", "microsoft windows")),
    ("https://github.com/", "GitHub · официальный сайт", ("github", "гитхаб", "github.com")),
    ("https://www.mozilla.org/", "Mozilla · официальный сайт", ("mozilla", "мозилла", "mozilla.org", "www.mozilla.org")),
    ("https://www.docker.com/", "Docker · официальный сайт", ("docker", "docker.com", "контейнер docker", "www.docker.com")),
    ("https://www.rust-lang.org/", "Rust · официальный сайт языка", ("rust-lang.org", "язык rust", "www.rust-lang.org")),
    ("https://git-scm.com/", "Git · официальный сайт", ("git", "git-scm.com")),
    ("https://www.google.com/", "Google · официальный сайт", ("google", "гугл", "google.com", "www.google.com")),
    ("https://ru.wikipedia.org/", "Википедия · главная страница", ("википедия", "wikipedia", "wikipedia.org", "ru.wikipedia.org")),
    # SEYVEO domains are not published yet. Add entries only after deployment
    # and successful HTTPS availability checks.
)

def registered_sites(query):
    key = " ".join(query.casefold().split())
    return [{"url":url, "label":label, "snippet":url,
             "archive":False, "archive_kind":"registered", "partial":False,
             "registration_source":"curated_directory"}
            for url,label,aliases in _REGISTERED_SITES if key in aliases]

def merge_registered(query, rows):
    if os.environ.get("SEYVEO_REGISTERED_SITES") == "0":
        return rows
    registered = registered_sites(query)
    if not registered:
        return rows
    # Prefer the directory card for the exact same root; retain other pages.
    seen = {r["url"].rstrip("/") for r in registered}
    return (registered + [r for r in rows if r["url"].rstrip("/") not in seen])[:20]

def registered_selftest():
    assert [r["url"] for r in registered_sites(" ТЕЛЕГРАМ ")] == ["https://telegram.org/"]
    assert registered_sites("SEYVEO") == [] and registered_sites("Сэйвео") == []
    assert all(registered_sites(q) == [] for q in ("seyveo.ru", "seyveo.com", "www.seyveo.ru", "www.seyveo.com", "сейвео"))
    assert registered_sites("telegram.org.evil.example") == []
    assert registered_sites("telegram новости") == []
    assert registered_sites("https://telegram.org/") == []
    assert all(not r["archive"] and r["archive_kind"] == "registered" for r in registered_sites("telegram"))
    old = os.environ.pop("SEYVEO_REGISTERED_SITES", None)
    try:
        archived = {"url":"https://telegram.org/news","archive":True}
        duplicate = {"url":"https://telegram.org","archive":True}
        rows = merge_registered("telegram", [duplicate,archived])
        assert len(rows) == 2 and rows[-1] == archived
        assert merge_registered("обычный запрос", [archived]) == [archived]
        assert len(merge_registered("telegram", [{"url":f"https://example.org/{i}"} for i in range(20)])) == 20
        os.environ["SEYVEO_REGISTERED_SITES"] = "0"
        assert merge_registered("telegram", [archived]) == [archived]
    finally:
        if old is None:
            os.environ.pop("SEYVEO_REGISTERED_SITES", None)
        else:
            os.environ["SEYVEO_REGISTERED_SITES"] = old
    print("V225: 11 registered directory checks passed")

def experimental_deep_index(base):
    mode=os.environ.get("SEYVEO_DEEP_INDEX")
    if mode=="231":
        return deep231.ready(base)
    if mode!="1":
        return None
    root = base / "DeepIndexV229"
    db = root / "articles.sqlite"
    marker = root / "EXPERIMENT_READY.json"
    try:
        if (root.is_symlink() or db.is_symlink() or marker.is_symlink()
                or not root.resolve().is_relative_to(base.resolve())
                or (root / ".writer.lock").exists()
                or marker.stat().st_size > 4096):
            return None
        info = json.loads(marker.read_text(encoding="utf-8"))
        st = db.stat()
        if (info["version"] == "V229" and info["documents"] == 10000
                and info["index_bytes"] == st.st_size
                and info["mtime_ns"] == st.st_mtime_ns
                and info["snapshot_date"] == "2023-11-01" and db.is_file()):
            return db
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return None

def archive_search(base, query, *, allow_correction=True):
    base = Path(base)
    catalog = base / "FineWebCatalogV165" / "url-metadata.sqlite"
    wiki = base / "WikiTextPilotV166"
    databases = [(catalog, "metadata")]
    pointer = wiki / "CURRENT.json"
    deep = experimental_deep_index(base)
    deep_mode = deep is not None and os.environ.get("SEYVEO_DEEP_INDEX")=="231"
    article_lookup_mode = "not_requested"
    if deep is not None:
        databases.append((deep, "article"))
    elif pointer.is_file():
        try:
            if pointer.stat().st_size > 4096:
                raise ValueError("Invalid snapshot pointer")
            name = json.loads(pointer.read_text(encoding="utf-8"))["generation"]
            if not isinstance(name, str) or not re.fullmatch(r"sample-[a-zA-Z0-9_-]+", name):
                raise ValueError("Invalid snapshot name")
            databases.append((wiki / name / "articles.sqlite", "article"))
        except (OSError, ValueError, KeyError, TypeError):
            return {"status": "unavailable", "results": []}
    groups = {"metadata": [], "article": []}
    available = 0
    for db, kind in databases:
        if not db.is_file():
            continue
        if not db.resolve().is_relative_to(base.resolve()):
            return {"status": "unavailable", "results": []}
        available += 1
        if kind == "article" and domain_query(query) and os.environ.get("SEYVEO_ARCHIVE_RANK_MODE") != "legacy":
            continue
        host = domain_query(query) if kind == "metadata" else None
        rows = []
        if host and os.environ.get("SEYVEO_ARCHIVE_RANK_MODE") != "legacy" and os.environ.get("SEYVEO_DOMAIN_LOOKUP") != "0":
            rows = exact_domain_rows(db, host)
        if kind == "article" and deep_mode and db == deep:
            rows, article_lookup_mode = deep231.article_lookup(base, query)
        elif not rows:
            rows = search(str(db), query, limit=20, read_only=True)
        if kind == "article" and db == deep and not deep_mode:
            rows = deep_rank(query, rows)
        for row in rows:
            p = urlsplit(row["url"])
            if not row.get("archive") or p.username or p.password:
                continue
            if kind == "article" and (p.scheme != "https" or p.hostname != "ru.wikipedia.org"):
                continue
            if kind == "metadata" and p.scheme not in ("http", "https"):
                continue
            row["archive_kind"] = kind
            if kind == "article":
                row["snapshot_date"] = "2023-11-01"
            else:
                row["snippet"] = ""
            groups[kind].append(row)
    if not available:
        return {"status": "unconfigured", "results": []}
    # Rank independently; reserve space for both source types, never compare
    # lexical scores from different corpora.
    articles, metadata = groups["article"], groups["metadata"]
    if os.environ.get("SEYVEO_ARCHIVE_RANK_MODE") == "legacy":
        result = articles[:10] + metadata[:20 - min(10, len(articles))]
        if len(result) < 20:
            result += articles[10:10 + 20 - len(result)]
    else:
        # Filter URL hints before ranking, with no change to stored records.
        articles = quality.filter_explicit(query, articles)
        metadata = quality.filter_explicit(query, metadata)
        if not domain_query(query):
            metadata = quality.rank_metadata(query, metadata)
        if deep_mode and not domain_query(query) and not navigation_domain(query):
            metadata = cleanup.rank_paths(query, metadata)
            metadata = cleanup.cap_results(query, metadata)
        result = merge_results(query, articles, metadata)
        host = domain_query(query)
        if host:
            result = quality.rank_domain(result, host, host_of)
        if os.environ.get("SEYVEO_NAVIGATION_HINTS") != "0":
            result = promote_navigation(query, result, lambda domain: archive_search(base, domain))
        if os.environ.get("SEYVEO_HOST_DIVERSITY") != "0":
            result = diversify_results(query, result)
        if not host and not navigation_domain(query):
            result = quality.reserve_article(query, result, articles)
            if deep_mode:
                result = cleanup.prune_incidental(query, result)
                result = cleanup.cap_results(query, result)
    if os.environ.get("SEYVEO_ARCHIVE_RANK_MODE") != "legacy":
        result = merge_registered(query, result)
    response = {"status": "ok" if result else "empty", "results": result,
                "archive_mode": True, "available_indexes": available,
                "experimental_deep_index": deep is not None,
                "deep_index_version": "V231" if deep_mode else ("V229" if deep is not None else None),
                "article_lookup_mode": article_lookup_mode}
    if allow_correction and os.environ.get("SEYVEO_ARCHIVE_CORRECTION") != "0" and os.environ.get("SEYVEO_ARCHIVE_RANK_MODE") != "legacy":
        return recover_empty_query(query, response, lambda q: archive_search(base, q, allow_correction=False))
    return response

def selftest(base):
    import tempfile
    ranking_selftest()
    domain_selftest()
    diversity_selftest()
    navigation_selftest()
    correction_selftest()
    registered_selftest()
    url_evidence_selftest()
    quality.selftest()
    cleanup.selftest()
    with tempfile.TemporaryDirectory() as empty:
        assert archive_search(empty, "test")["status"] == "unconfigured"
    wiki = archive_search(base, "Россия")
    catalog = archive_search(base, "08.od.ua")
    assert wiki["status"] == "ok" and any(r["archive_kind"] == "article" for r in wiki["results"]), "Wikipedia smoke test failed"
    assert catalog["status"] == "ok" and any(r["archive_kind"] == "metadata" for r in catalog["results"]), "Catalog smoke test failed"
    print("V167: 3 archive smoke checks passed")


def serve_archive(base):
    """Private UTF-8 line protocol, one request at a time; no listener or writes."""
    stream = sys.stdin.buffer
    while True:
        line = stream.readline(8193)
        if not line:
            return
        if len(line) > 8192 or not line.endswith(b"\n"):
            return
        try:
            q = json.loads(line.decode("utf-8"))
            if not isinstance(q, str) or not q.strip() or len(q) > 400:
                raise ValueError("Invalid query")
            result = archive_search(base, q.strip())
            payload = json.dumps(result, ensure_ascii=False).encode("utf-8")
            if len(payload) > 65536:
                raise ValueError("Oversize response")
        except Exception:
            payload = b'{"status":"unavailable","results":[]}'
        sys.stdout.buffer.write(payload + b"\n")
        sys.stdout.buffer.flush()

if __name__ == "__main__":
    try:
        base = Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"
        if sys.argv[1:] == ["--serve"]:
            serve_archive(base)
            sys.exit(0)
        if sys.argv[1:] == ["--rank-selftest"]:
            ranking_selftest()
            domain_selftest()
            diversity_selftest()
            navigation_selftest()
            correction_selftest()
            registered_selftest()
            url_evidence_selftest()
            quality.selftest()
            sys.exit(0)
        if sys.argv[1:] == ["--selftest"]:
            selftest(base)
            sys.exit(0)
        query = sys.argv[1].strip()
        if not query or len(query) > 400:
            raise ValueError("Invalid query")
        print(json.dumps(archive_search(base, query), ensure_ascii=False))
    except Exception as error:
        if sys.argv[1:] in (["--selftest"], ["--rank-selftest"]):
            print("V217 self-test failed:", error, file=sys.stderr)
            sys.exit(1)
        print(json.dumps({"status":"unavailable","results":[]}))
