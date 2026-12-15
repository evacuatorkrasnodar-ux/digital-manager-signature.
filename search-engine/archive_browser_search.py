"""V167: read-only local archive search, no network and no AI."""
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit
from index import search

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
        for row in search(str(db), query, limit=20, read_only=True):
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
    result = articles[:10] + metadata[:20 - min(10, len(articles))]
    if len(result) < 20:
        result += articles[10:10 + 20 - len(result)]
    return {"status": "ok" if result else "empty", "results": result,
            "archive_mode": True, "available_indexes": available}

def selftest(base):
    import tempfile
    with tempfile.TemporaryDirectory() as empty:
        assert archive_search(empty, "test")["status"] == "unconfigured"
    wiki = archive_search(base, "Россия")
    catalog = archive_search(base, "08.od.ua")
    assert wiki["status"] == "ok" and any(r["archive_kind"] == "article" for r in wiki["results"]), "Wikipedia smoke test failed"
    assert catalog["status"] == "ok" and any(r["archive_kind"] == "metadata" for r in catalog["results"]), "Catalog smoke test failed"
    print("V167: 3 archive smoke checks passed")

if __name__ == "__main__":
    try:
        base = Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"
        if sys.argv[1:] == ["--selftest"]:
            selftest(base)
            sys.exit(0)
        query = sys.argv[1].strip()
        if not query or len(query) > 400:
            raise ValueError("Invalid query")
        print(json.dumps(archive_search(base, query), ensure_ascii=False))
    except Exception as error:
        if sys.argv[1:] == ["--selftest"]:
            print("V167 self-test failed:", error, file=sys.stderr)
            sys.exit(1)
        print(json.dumps({"status":"unavailable","results":[]}))
