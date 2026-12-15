"""V217: read-only local archive search with bounded URL-key lookup."""
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit
from index import search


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
    return (strong[:10] + metadata + supporting[:3] + strong[10:])[:20]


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

def archive_search(base, query):
    base = Path(base)
    catalog = base / "FineWebCatalogV165" / "url-metadata.sqlite"
    wiki = base / "WikiTextPilotV166"
    databases = [(catalog, "metadata")]
    pointer = wiki / "CURRENT.json"
    if pointer.is_file():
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
        if not rows:
            rows = search(str(db), query, limit=20, read_only=True)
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
        result = merge_results(query, articles, metadata)
        if os.environ.get("SEYVEO_HOST_DIVERSITY") != "0":
            result = diversify_results(query, result)
    return {"status": "ok" if result else "empty", "results": result,
            "archive_mode": True, "available_indexes": available}

def selftest(base):
    import tempfile
    ranking_selftest()
    domain_selftest()
    diversity_selftest()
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
