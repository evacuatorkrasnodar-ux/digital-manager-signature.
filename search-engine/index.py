"""Build and query the SEYVEO local search index using Python and SQLite FTS5."""
import argparse
import json
import os
import re
import sqlite3
from contextlib import closing
import unicodedata
from urllib.parse import urlsplit, unquote

# V96: cap individual JSONL records without loading the entire input.
# 2 MiB accommodates escaped Unicode in the supported 100,000-character body.
MAX_RECORD_BYTES = 2 * 1024 * 1024
MAX_URL_CHARS = 8192

def _bounded_records(stream):
    while True:
        line = stream.readline(MAX_RECORD_BYTES + 1)
        if not line:
            return
        if len(line) > MAX_RECORD_BYTES:
            # Discard the remainder of this record in small chunks.
            while line and not line.endswith(b"\n"):
                line = stream.readline(65536)
            continue
        try:
            item = json.loads(line.decode("utf-8"))
        except (ValueError, RecursionError):
            continue
        if isinstance(item, dict):
            yield item

def build(db, source, allow_http_archive_metadata=False):
    # V150: indexing-only dependencies are not needed by search workers.
    import hashlib
    import math
    import time
    with closing(sqlite3.connect(db)) as conn, conn:
        conn.execute("BEGIN IMMEDIATE")
        conn.execute("CREATE VIRTUAL TABLE IF NOT EXISTS pages USING fts5(url UNINDEXED, title, text, tokenize='unicode61')")
        meta_existed = conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='page_meta'").fetchone() is not None
        # V106: new databases store metadata in one URL-keyed B-tree rather
        # than a rowid table plus a second unique URL index. Existing tables
        # are left unchanged; FTS rowids and all document text stay intact.
        conn.execute("CREATE TABLE IF NOT EXISTS page_meta(url TEXT PRIMARY KEY, fetched_at REAL, archive INTEGER NOT NULL DEFAULT 0, content_digest BLOB, page_rowid INTEGER) WITHOUT ROWID")
        columns = {row[1] for row in conn.execute("PRAGMA table_info(page_meta)")}
        if not meta_existed:
            conn.execute("INSERT INTO page_meta(url,page_rowid) SELECT url,rowid FROM pages WHERE 1 ON CONFLICT(url) DO UPDATE SET page_rowid=excluded.page_rowid")
        if "archive" not in columns:
            conn.execute("ALTER TABLE page_meta ADD COLUMN archive INTEGER NOT NULL DEFAULT 0")
        if "content_digest" not in columns:
            conn.execute("ALTER TABLE page_meta ADD COLUMN content_digest BLOB")
        # V95: map URLs to FTS rowids once, avoiding a full scan for each URL.
        # DDL and the migration share the same transaction as the import.
        if "page_rowid" not in columns:
            conn.execute("ALTER TABLE page_meta ADD COLUMN page_rowid INTEGER")
            conn.execute("INSERT INTO page_meta(url,page_rowid) SELECT url,rowid FROM pages WHERE 1 ON CONFLICT(url) DO UPDATE SET page_rowid=excluded.page_rowid")
        with open(source, "rb") as file:
            for item in _bounded_records(file):
                try:
                    url = item["url"]
                    if not isinstance(url, str) or len(url) > MAX_URL_CHARS:
                        continue
                    parsed = urlsplit(url)
                    historical_http = (allow_http_archive_metadata and parsed.scheme == "http"
                                       and item.get("archive") is True
                                       and item.get("content_kind") == "url_metadata_only")
                    if (parsed.scheme != "https" and not historical_http) or not parsed.hostname or parsed.username or parsed.password:
                        continue
                    title = item.get("title", "")
                    body = item.get("text", "")
                    if not isinstance(title, str) or not isinstance(body, str):
                        continue
                    title, body = title[:300], body[:100000]
                    # Reject invalid surrogate strings before SQLite sees them.
                    url.encode("utf-8")
                    title_bytes, body_bytes = title.encode("utf-8"), body.encode("utf-8")
                except (ValueError, KeyError, TypeError, AttributeError):
                    continue
                try:
                    fetched = float(item.get("fetched_at", 0))
                    if not math.isfinite(fetched) or not 0 < fetched <= time.time():
                        fetched = None
                except (ValueError, TypeError, OverflowError):
                    fetched = None
                previous = conn.execute("SELECT fetched_at,archive,content_digest,page_rowid FROM page_meta WHERE url=?", (url,)).fetchone()
                # Archive imports must not overwrite live or newer captures.
                # A legacy entry without a known date is also protected.
                if item.get("archive") is True:
                    if fetched is None:
                        continue
                    if previous and (not previous[1] or previous[0] is None or previous[0] >= fetched):
                        continue
                elif previous and not previous[1] and previous[0] is not None and (fetched is None or previous[0] > fetched):
                    continue
                # V94: do not retokenize or rewrite unchanged documents.
                # A length prefix prevents ambiguity between title and body.
                digest = hashlib.sha256()
                digest.update(len(title_bytes).to_bytes(4, "big"))
                digest.update(title_bytes)
                digest.update(body_bytes)
                fingerprint = digest.digest()
                archive = int(item.get("archive") is True)
                if previous and previous[2] == fingerprint:
                    if previous[:2] != (fetched, archive):
                        conn.execute("UPDATE page_meta SET fetched_at=?,archive=? WHERE url=?", (fetched,archive,url))
                    continue
                rowid = previous[3] if previous else None
                if rowid is not None and not conn.execute("SELECT 1 FROM pages WHERE rowid=? AND url=?", (rowid,url)).fetchone():
                    rowid = None
                if rowid is None and previous:
                    # Compatibility with legacy writers that don't maintain rowids.
                    conn.execute("DELETE FROM pages WHERE url=?", (url,))
                if rowid is None:
                    rowid = conn.execute("INSERT INTO pages(url,title,text) VALUES(?,?,?)", (url,title,body)).lastrowid
                else:
                    conn.execute("UPDATE pages SET title=?,text=? WHERE rowid=? AND url=?", (title,body,rowid,url))
                conn.execute("INSERT OR REPLACE INTO page_meta(url,fetched_at,archive,content_digest,page_rowid) VALUES(?,?,?,?,?)", (url,fetched,archive,fingerprint,rowid))

def compact(db):
    """Explicit offline maintenance: merge FTS segments and reclaim unused pages.
    Requires a backup and sufficient free disk space for SQLite VACUUM.
    Never invoked by normal searches or imports.
    """
    from pathlib import Path
    path = Path(db).resolve()
    # Do not silently create an empty database when the path is wrong.
    with closing(sqlite3.connect(path.as_uri() + "?mode=rw", uri=True)) as conn:
        with conn:
            conn.execute("INSERT INTO pages(pages) VALUES('integrity-check')")
            conn.execute("INSERT INTO pages(pages) VALUES('optimize')")
        conn.execute("VACUUM")
        with conn:
            conn.execute("INSERT INTO pages(pages) VALUES('integrity-check')")
            if conn.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise RuntimeError("SQLite integrity check failed")


# V92: bounded lexical retrieval, not semantic or factual verification.
_QUERY_FILLERS = frozenset('как что где когда какой какая какие такое пожалуйста расскажи покажи найди поищи в на и для по о об с из the a an how to what is'.split())
_RU_ENDINGS = ('иями','ями','ами','ого','ему','ому','ыми','ими','ить','ать','ять','ую','юю','ая','яя','ое','ее','ые','ие','ой','ей','ый','ий','ов','ев','ам','ям','ах','ях','ом','ем','а','я','у','ю','ы','и','е','о')

def _words(value):
    return re.findall(r'[^\W_]+', unicodedata.normalize('NFC', value).casefold(), flags=re.UNICODE)

# V124: one bounded orthographic fallback for Russian е/ё.
# Exact spelling wins; do not normalize the stored documents or English terms.
def _orthographic(term):
    if not re.fullmatch('[а-яё]+', term):
        return [term]
    plain = term.replace('ё','е')
    variants = [term, plain]
    if 'ё' not in term:
        for i, char in enumerate(term):
            if char == 'е':
                variants.append(term[:i]+'ё'+term[i+1:])
                if len(variants) >= 6:
                    break
    return list(dict.fromkeys(variants))

# V128: translate a single-script query only after normal full retrieval fails.
_EN_KEYS = "qwertyuiop[]asdfghjkl;'zxcvbnm,.\x60"
_RU_KEYS = "йцукенгшщзхъфывапролджэячсмитьбюё"
_TO_RU = str.maketrans(_EN_KEYS, _RU_KEYS)
_TO_EN = str.maketrans(_RU_KEYS, _EN_KEYS)

def _layout_candidate(query):
    q = query.strip().lower()
    # Ignore URLs, numeric identifiers, punctuation-heavy commands, and mixed scripts.
    if len(q)<4 or len(q)>400 or any(c in q for c in "/\\:@"):
        return None
    if re.fullmatch(r"[a-z\[\];',.\x60 ]+", q) and sum(c.isalpha() for c in q)>=4:
        return q.translate(_TO_RU)
    if re.fullmatch(r"[а-яё ]+", q) and sum(c.isalpha() for c in q)>=4:
        candidate = q.translate(_TO_EN)
        if re.fullmatch(r"[a-z ]+",candidate):
            return candidate
    return None

# V129: bounded spelling fallback against the existing FTS vocabulary.
# No dictionary download, no index rebuild, no unbounded vocabulary scan.
def _one_edit(a,b):
    if abs(len(a)-len(b))>1 or a==b:
        return False
    if len(a)==len(b):
        diff=[i for i,(x,y) in enumerate(zip(a,b)) if x!=y]
        return len(diff)==1 or (len(diff)==2 and diff[1]==diff[0]+1 and a[diff[0]]==b[diff[1]] and a[diff[1]]==b[diff[0]])
    if len(a)>len(b):
        a,b=b,a
    i=next((i for i,(x,y) in enumerate(zip(a,b)) if x!=y),len(a))
    return a==b[:i]+b[i+1:]

def _spelling_candidate(conn,query,terms):
    if len(terms)>4 or not re.fullmatch(r'[a-zа-яё ]+',query.strip().lower()):
        return None
    conn.execute("CREATE VIRTUAL TABLE IF NOT EXISTS temp.typo_vocab USING fts5vocab(main,pages,row)")
    missing=[]
    for term in terms:
        # Keep valid prefixes (including technical identifiers) intact.
        hi=term[:-1]+chr(ord(term[-1])+1)
        if not conn.execute("SELECT term FROM temp.typo_vocab WHERE term>=? AND term<? LIMIT 1",(term,hi)).fetchone():
            missing.append(term)
    if len(missing)!=1:
        return None
    term=missing[0]
    script=r'[а-яё]+' if re.fullmatch(r'[а-яё]+',term) else r'[a-z]+'
    if not 5<=len(term)<=24 or not re.fullmatch(script,term):
        return None
    prefix=term[:2]
    hi=prefix[:-1]+chr(ord(prefix[-1])+1)
    words=conn.execute("SELECT term FROM temp.typo_vocab WHERE term>=? AND term<? ORDER BY term LIMIT 129",(prefix,hi)).fetchall()
    if len(words)>128:
        return None
    candidates=[word for (word,) in words if re.fullmatch(script,word) and _one_edit(term,word)]
    if len(candidates)!=1:
        return None
    replacement=candidates[0]
    return " ".join(replacement if word==term else word for word in _words(query)), [replacement if t==term else t for t in terms]

def _relax(term):
    if len(term) >= 6 and re.fullmatch('[а-яё]+', term):
        for ending in _RU_ENDINGS:
            if term.endswith(ending) and len(term)-len(ending) >= 5:
                return term[:-len(ending)]
    return term

# Ignore fragments and common advertising tags only for result deduplication.
# Keep the original URL intact for navigation and preserve distinct content parameters.
def _result_key(url):
    parsed = urlsplit(url)
    tracking = {'gclid','fbclid','yclid','msclkid','utm_source','utm_medium','utm_campaign','utm_term','utm_content','utm_id'}
    query = '&'.join(part for part in parsed.query.split('&') if part.split('=',1)[0].lower() not in tracking)
    return (parsed.scheme.lower(),parsed.netloc.lower(),parsed.path,query)

# V154: file size is a cheap proxy for index scale, not a document count.
# Avoid COUNT(*) on every request. Explicit modes support audit and rollback.
def rank_mode(db):
    mode = os.environ.get("SEYVEO_SEARCH_RANK_MODE", "auto")
    if mode in ("legacy", "direct"):
        return mode
    if mode != "auto":
        return "legacy"
    try:
        return "direct" if os.path.getsize(db) >= 64 * 1024 * 1024 else "legacy"
    except OSError:
        return "legacy"


# V223: special-case the exact C++ query; unicode61 otherwise reduces it
# to a very broad single-letter prefix. No schema or index changes.
_CPP_MATCH = '"c" OR "cpp" OR "cplusplus" OR "cppreference"'
_CPP_EVIDENCE = re.compile(r'(?<!\w)(?:c\+\+(?!\+)|cpp|cplusplus|cppreference)(?!\w)', re.I)

def search(db, query, limit=20, *, read_only=False, time_budget=None):
    cpp_query = query.strip().casefold() == "c++" and os.environ.get("SEYVEO_TECHNICAL_QUERY") != "0"
    original = list(dict.fromkeys(_words(query[:400])))
    terms = [t for t in original if t not in _QUERY_FILLERS][:12] or original[:12]
    if not terms:
        return []
    relaxed = list(dict.fromkeys(_relax(t) for t in terms))
    limit = max(1,min(int(limit),50))
    candidate_limit = min(250,limit*5)
    def expression(tokens, operator, orthographic=False):
        groups = []
        for term in tokens:
            variants = _orthographic(term) if orthographic else [term]
            parts = ['"' + t + '"*' for t in variants]
            groups.append(parts[0] if len(parts)==1 else '('+' OR '.join(parts)+')')
        return operator.join(groups)
    if read_only:
        from pathlib import Path
        connection = sqlite3.connect(Path(db).resolve().as_uri() + '?mode=ro', uri=True)
    else:
        connection = sqlite3.connect(db)
    with closing(connection) as conn, conn:
        # Optional SQLite VM deadline for experimental article searches only.
        # Existing callers keep their previous behavior.
        if time_budget is not None:
            import time
            deadline=time.monotonic()+max(0.01,float(time_budget))
            conn.set_progress_handler(lambda: int(time.monotonic()>=deadline), 1000)
        has_meta = conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='page_meta'").fetchone()
        stamp = "m.fetched_at" if has_meta else "NULL"
        archived = "m.archive" if has_meta and "archive" in {row[1] for row in conn.execute("PRAGMA table_info(page_meta)")} else "NULL"
        # V93: FTS5 handles rank order; only bounded candidates join metadata.
        join = " LEFT JOIN page_meta m ON m.url=p.url" if has_meta else ""
        sql = ("SELECT p.url,p.title,p.excerpt,p.relevance," + stamp + "," + archived +
               " FROM (SELECT url,title,snippet(pages,2,'','',' … ',24) AS excerpt,rank AS relevance"
               " FROM pages WHERE pages MATCH ? AND rank MATCH 'bm25(0,5,1)' ORDER BY rank LIMIT ?) p" + join)
        # V153: experimental direct BM25 path; same weights, candidates and scoring.
        # V154: choose the path by index size, with explicit rollback.
        if rank_mode(db) == "direct":
            sql = ("SELECT p.url,p.title,p.excerpt,p.relevance," + stamp + "," + archived +
                   " FROM (SELECT url,title,snippet(pages,2,'','',' … ',24) AS excerpt,"
                   "bm25(pages,0,5,1) AS relevance FROM pages WHERE pages MATCH ?"
                   " ORDER BY relevance LIMIT ?) p" + join)

        rows = list(conn.execute(sql,(_CPP_MATCH if cpp_query else expression(terms," AND "),candidate_limit)))
        if cpp_query:
            # Exact FTS tokens still include ordinary letter C. Require visible
            # evidence in the bounded candidates and do not broaden on empty.
            rows = [row for row in rows if _CPP_EVIDENCE.search(" ".join((unquote(row[0]), row[1] or "", row[2] or "")))]
            if not rows:
                return []
        partial = False
        used = terms
        if not rows and relaxed != terms:
            used = relaxed
            rows = list(conn.execute(sql,(expression(used," AND "),candidate_limit)))
        orthographic = False
        # Preserve normal ranking and avoid additional SQL for exact matches.
        if not rows:
            for alternative in (terms, relaxed) if relaxed != terms else (terms,):
                if any(len(_orthographic(t))>1 for t in alternative):
                    rows = list(conn.execute(sql,(expression(alternative," AND ",True),candidate_limit)))
                    if rows:
                        used, orthographic = alternative, True
                        break
        corrected_query = None
        if not rows:
            candidate = _layout_candidate(query)
            if candidate:
                corrected_words = list(dict.fromkeys(_words(candidate)))
                corrected_terms = [t for t in corrected_words if t not in _QUERY_FILLERS][:12] or corrected_words[:12]
                if corrected_terms and corrected_terms != terms:
                    # At most one extra full-match lookup; never OR-search a guess.
                    rows = list(conn.execute(sql,(expression(corrected_terms," AND "),candidate_limit)))
                    if rows:
                        corrected_query = candidate
                        terms = used = corrected_terms
        if not rows:
            suggestion = _spelling_candidate(conn,query,terms)
            if suggestion:
                candidate, corrected_terms = suggestion
                rows = list(conn.execute(sql,(expression(corrected_terms," AND "),candidate_limit)))
                if rows:
                    corrected_query = candidate
                    terms = used = corrected_terms
        if not rows and len(used)>1:
            partial = True
            rows = list(conn.execute(sql,(expression(used," OR "),candidate_limit)))
    if not rows:
        return []
    peak = max(1e-12,max(-row[3] for row in rows))
    # V127: precompute alternatives once per query, not for each word/result.
    variants = [tuple(_orthographic(t) if orthographic else [t]) for t in used]
    if cpp_query:
        variants = [("c", "cpp", "cplusplus", "cppreference")]
    # V137: reuse title matches in visible coverage; identical scoring.
    def coverage_pair(title_words, snippet_words):
        def matches(word, group):
            return word in group if cpp_query else word.startswith(group)
        title_hits = tuple(any(matches(w, group) for w in title_words) for group in variants)
        return (sum(title_hits)/len(variants),
                sum(hit or any(matches(w, group) for w in snippet_words)
                    for hit,group in zip(title_hits,variants))/len(variants))
    # V138: retain only the best candidate per URL group while scoring.
    unique = {}
    def order(item):
        return (-item['score'], item['url'])
    for url,title,snippet,rank,fetched,archived in rows:
        title_words = _words(title or '')
        snippet_words = _words(snippet or '')
        exact = any(title_words[i:i+len(terms)] == terms for i in range(len(title_words)))
        title_coverage, visible_coverage = coverage_pair(title_words, snippet_words)
        score = 0.55*(-rank/peak)+0.23*title_coverage+0.12*visible_coverage+0.10*exact
        # A partial hit with more visible query terms outranks a single-word
        # coincidence, regardless of the latter's BM25 score. Full matches
        # retain their existing ranking. This is lexical, not semantic evidence.
        if partial:
            score = 0.70*visible_coverage+0.30*score
        item = {"url":url,"label":title or urlsplit(url).hostname,"snippet":snippet,
                "score":round(score,6),"partial":partial,"fetched_at":fetched,"archive":bool(archived)}
        key = _result_key(url)
        previous = unique.get(key)
        # Preserve live-over-archive preference, rank, URL tie-break and stable exact ties.
        if previous is None or (previous["archive"] and not item["archive"]) or (
                previous["archive"] == item["archive"] and order(item) < order(previous)):
            unique[key] = item
    selected = sorted(unique.values(),key=order)[:limit]
    if corrected_query is not None:
        for item in selected:
            item["corrected_query"] = corrected_query
    # V158: optional stable exact-title reranking within existing top results.
    # No extra database query or change to spelling, partial-match or dedup logic.
    if os.environ.get("SEYVEO_SEARCH_QUALITY") == "1" and not partial and corrected_query is None:
        def title_key(value):
            return " ".join(re.findall(r"[^\W_]+", value.split("|", 1)[0].casefold()))
        key = title_key(query)
        if key:
            selected.sort(key=lambda item: title_key(item["label"]) != key)
    return selected

def serve(db):
    """Bounded line protocol on private subprocess pipes; no network listener."""
    import sys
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
                raise ValueError("invalid query")
            result = search(db, q)
            payload = json.dumps(result, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
            if len(payload) > 256 * 1024:
                raise ValueError("response too large")
            sys.stdout.buffer.write(payload + b"\n")
            sys.stdout.buffer.flush()
        except (ValueError, sqlite3.Error, UnicodeError, RecursionError):
            return


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", default="seyveo-index.sqlite")
    sub = parser.add_subparsers(dest="command", required=True)
    b = sub.add_parser("build")
    b.add_argument("source")
    sub.add_parser("compact", help="offline index maintenance; back up first")
    sub.add_parser("serve", help="private subprocess line protocol")
    q = sub.add_parser("search")
    q.add_argument("query")
    q.add_argument("--limit", type=int, default=20)
    args = parser.parse_args()
    if args.command == "build":
        build(args.db,args.source)
    elif args.command == "compact":
        compact(args.db)
    elif args.command == "serve":
        serve(args.db)
    else:
        print(json.dumps(search(args.db,args.query,args.limit),ensure_ascii=False,indent=2))
