"""V227: conservative URL-only archive quality. No network or database writes."""
import os
import re
from urllib.parse import urlsplit, unquote

def tokens(value):
    return re.findall(r"[^\W_]+", value.casefold().replace("ё","е"))

# A narrow lexical hint, not a classifier or security reputation database.
_EXPLICIT = frozenset("porn porno pornography pornographic порно порнография порнографический xxx".split())
_BUY = frozenset("купить цена цены стоимость заказать магазин продажа buy price shop purchase".split())
_INFO = frozenset("как что почему зачем принцип устройство определение инструкция tutorial guide documentation docs".split())
_FILLERS = frozenset("как что где когда какой какая какие такое пожалуйста расскажи покажи найди поищи в на и для по о об с из the a an how to what is принцип работы".split())

def intent(query):
    q = set(tokens(query))
    if q & _BUY:
        return "commercial"
    if q & _INFO:
        return "information"
    return "neutral"

def url_tokens(row):
    try:
        p = urlsplit(row["url"])
        host = p.hostname or ""
        try:
            host = host.encode("ascii").decode("idna")
        except UnicodeError:
            pass
        return set(tokens(host + " " + unquote(p.path[:8192])))
    except (ValueError, KeyError, TypeError):
        return set()

def filter_explicit(query, rows):
    if os.environ.get("SEYVEO_URL_SAFE_HINT") == "0" or set(tokens(query)) & _EXPLICIT:
        return rows
    return [r for r in rows if not (url_tokens(r) & _EXPLICIT)]

def enabled():
    return os.environ.get("SEYVEO_SMART_RELEVANCE") != "0"

def rank_metadata(query, rows):
    """Stable tiers only; never compare lexical scores across corpora."""
    if not enabled() or any(r.get("corrected_query") for r in rows):
        return rows
    mode = intent(query)
    if mode == "neutral":
        return rows
    def key(r):
        evidence = url_tokens(r)
        # Exact token signals only. Unknown sites stay in prior order.
        # Full matches remain ahead of partial matches.
        positive = _BUY if mode == "commercial" else _INFO
        negative = _INFO if mode == "commercial" else _BUY
        return (not r.get("partial"), bool(evidence & positive) - bool(evidence & negative))
    return sorted(rows, key=key, reverse=True)

def rank_domain(rows, host, host_of):
    if not enabled():
        return rows
    def key(r):
        p = urlsplit(r["url"])
        return (p.scheme != "https", host_of(r) not in (host, "www."+host),
                p.path not in ("","/") or bool(p.query))
    return sorted(rows, key=key)

def reserve_article(query, result, articles):
    """At most one supporting article, if all query terms have visible evidence.
    Require evidence in the title too, not just incidental snippet mentions."""
    if not enabled() or intent(query)=="commercial":
        return result
    terms = list(dict.fromkeys(t for t in tokens(query) if t not in _FILLERS))
    if not 2 <= len(terms) <= 12 or any(r.get("corrected_query") for r in result):
        return result
    def matches(term, pool):
        return any(w==term or (len(term)>=5 and w.startswith(term)) for w in pool)
    if any(r.get("archive_kind")=="article" for r in result[:5]):
        return result
    for row in articles:
        if row.get("partial") or row.get("corrected_query"):
            continue
        title = tokens(str(row.get("label","")))
        snippet = tokens(str(row.get("snippet","")))
        if not any(len(t)>=4 and matches(t,title) for t in terms):
            continue
        if not all(matches(t,title+snippet) for t in terms):
            continue
        remaining = [r for r in result if r["url"] != row["url"]]
        # Keep the first five results intact, reserve one slot after them.
        return (remaining[:5]+[row]+remaining[5:])[:20]
    return result

def selftest():
    from unittest.mock import patch
    def r(url, **kw):
        return dict(url=url, **kw)
    plain=r("https://example.org/topic")
    adult=r("https://example.org/%D0%BF%D0%BE%D1%80%D0%BD%D0%BE/topic")
    search_parameter=r("https://example.org/?q=porn")
    http=r("http://example.org/")
    secure=r("https://example.org/a")
    root=r("https://example.org/")
    buy=r("https://example.org/shop/item")
    info=r("https://example.org/guide/item")
    partial=r("https://example.org/guide/other",partial=True)
    article=r("https://ru.wikipedia.org/wiki/a", label="Акустическая система", snippet="Настройка звука",archive_kind="article")
    weak=r("https://ru.wikipedia.org/wiki/b",label="Школа",snippet="Настройка звука",archive_kind="article")
    pool=[r("https://example.org/"+str(i),archive_kind="metadata") for i in range(20)]
    with patch.dict(os.environ, {"SEYVEO_SMART_RELEVANCE":"1","SEYVEO_URL_SAFE_HINT":"1"}):
        assert filter_explicit("Авито",[adult,plain,search_parameter])==[plain,search_parameter]
        assert filter_explicit("порнография",[adult,plain])==[adult,plain]
        assert filter_explicit("тест",[r("https://example.org/pornographic"),plain])==[plain]
        assert intent("купить колонки")== "commercial"
        assert intent("как работает усилитель")=="information"
        assert intent("колонки")=="neutral"
        assert rank_metadata("купить колонки",[info,buy,plain])==[buy,plain,info]
        assert rank_metadata("как настроить звук",[buy,partial,info,plain])==[info,plain,buy,partial]
        assert rank_metadata("звук",[buy,info])==[buy,info]
        corrected=dict(info,corrected_query="звук")
        assert rank_metadata("как настроить звук",[buy,corrected])==[buy,corrected]
        assert rank_domain([http,secure,root],"example.org",lambda x:urlsplit(x["url"]).hostname)==[root,secure,http]
        assert reserve_article("акустическая система",pool,[article])==pool[:5]+[article]+pool[5:19]
        assert reserve_article("настройка звука",pool,[weak])==pool
        assert reserve_article("купить акустическая система",pool,[article])==pool
        assert reserve_article("акустическая система",pool,[dict(article,partial=True)])==pool
        assert reserve_article("акустическая система",[article]+pool[:19],[article])==[article]+pool[:19]
    with patch.dict(os.environ, {"SEYVEO_SMART_RELEVANCE":"0","SEYVEO_URL_SAFE_HINT":"0"}):
        assert rank_metadata("купить колонки",[info,buy])==[info,buy]
        assert rank_domain([http,root],"example.org",lambda x:urlsplit(x["url"]).hostname)==[http,root]
        assert reserve_article("акустическая система",pool,[article])==pool
        assert filter_explicit("Авито",[adult,plain])==[adult,plain]
    print("V227: 20 conservative quality checks passed")

if __name__=="__main__":
    selftest()
