"""V130: bounded, local lexical completions for the last typed word."""
import re
import sqlite3
from contextlib import closing
from pathlib import Path

MAX_CANDIDATES = 64
_PATTERN = re.compile(r'[a-zа-яё]+(?: [a-zа-яё]+){0,3}', re.I)


def suggest(db, query, limit=5):
    """Return query completions; never send queries outside the device."""
    if not isinstance(query, str) or len(query) > 120 or not _PATTERN.fullmatch(query):
        return []
    limit = max(1, min(int(limit), 5))
    lead, _, last = query.rpartition(' ')
    prefix = last.lower().replace('ё', 'е')
    if not 3 <= len(prefix) <= 24:
        return []
    script = r'[а-я]+' if re.fullmatch(r'[а-я]+', prefix) else r'[a-z]+'
    if not re.fullmatch(script, prefix):
        return []
    upper = prefix[:-1] + chr(ord(prefix[-1]) + 1)
    uri = Path(db).resolve().as_uri() + '?mode=ro'
    try:
        with closing(sqlite3.connect(uri, uri=True, timeout=0.1)) as conn:
            conn.execute('CREATE VIRTUAL TABLE temp.sv_completion USING fts5vocab(main,pages,row)')
            rows = conn.execute('SELECT term,doc FROM temp.sv_completion WHERE term>=? AND term<? ORDER BY term LIMIT ?',
                                (prefix, upper, MAX_CANDIDATES + 1)).fetchall()
    except sqlite3.Error:
        return []
    if len(rows) > MAX_CANDIDATES:
        return []
    words = [(word, count) for word, count in rows if word != prefix and len(word) <= 48 and re.fullmatch(script, word)]
    words.sort(key=lambda row: (-row[1], len(row[0]), row[0]))
    return [(lead + ' ' if lead else '') + word for word, _ in words[:limit]]


if __name__ == '__main__':
    import json
    import sys
    if len(sys.argv) != 3:
        raise SystemExit(2)
    print(json.dumps(suggest(sys.argv[1], sys.argv[2]), ensure_ascii=False))
