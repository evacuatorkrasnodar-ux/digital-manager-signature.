"""V87: offline Common Crawl WET -> staged SEYVEO JSONL.
No network, no live database changes, no automatic knowledge approval.
Use only records whose reuse rights you have checked.
"""
import argparse
import gzip
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

MAX_RECORD = 8 * 1024 * 1024
MAX_LINE = 8192
MAX_HEADERS = 64
MAX_SCAN = 2 * 1024**3

def records(stream, scan_limit=MAX_SCAN):
    scanned = 0
    def line():
        nonlocal scanned
        value = stream.readline(MAX_LINE + 1)
        scanned += len(value)
        if len(value) > MAX_LINE or scanned > scan_limit:
            raise ValueError("archive limit")
        return value
    while True:
        marker = line()
        if not marker:
            return
        if not marker.strip():
            continue
        if marker.strip() not in (b"WARC/1.0", b"WARC/1.1"):
            raise ValueError("invalid WARC marker")
        headers = {}
        for _ in range(MAX_HEADERS):
            row = line()
            if row in (b"\r\n", b"\n"):
                break
            if b":" not in row:
                raise ValueError("invalid WARC header")
            key, value = row.split(b":", 1)
            key = key.decode("ascii").lower()
            decoded = value.strip().decode("utf-8")
            if key in headers:
                # Common Crawl repeats WARC-Protocol for HTTP and TLS.
                # Keep the first value of these unused repeatable fields only.
                if key in ("warc-protocol", "warc-concurrent-to"):
                    continue
                raise ValueError("duplicate WARC header: " + key)
            headers[key] = decoded
        else:
            raise ValueError("too many WARC headers")
        length = headers.get("content-length", "")
        if not re.fullmatch(r"[0-9]{1,9}", length):
            raise ValueError("invalid content length")
        size = int(length)
        if size > MAX_RECORD or scanned + size > scan_limit:
            raise ValueError("archive limit")
        payload = stream.read(size)
        scanned += len(payload)
        if len(payload) != size:
            raise ValueError("truncated record")
        yield headers, payload

def candidate(headers, payload, hosts):
    if headers.get("warc-type") != "conversion" or "warc-truncated" in headers:
        return None
    if headers.get("content-type", "").split(";")[0].strip().lower() != "text/plain":
        return None
    url = headers.get("warc-target-uri", "")
    if not url or len(url) > 2048 or any(ord(c) < 33 or ord(c) == 127 for c in url):
        return None
    try:
        p = urlsplit(url)
        if (p.scheme != "https" or p.hostname not in hosts or p.username or p.password
                or p.port not in (None, 443) or p.query or p.fragment):
            return None
        stamp = datetime.fromisoformat(headers["warc-date"].replace("Z", "+00:00"))
        if stamp.tzinfo is None or not 0 < stamp.timestamp() <= datetime.now(timezone.utc).timestamp():
            return None
        body = " ".join(payload.decode("utf-8").split())
    except (ValueError, KeyError, OverflowError, UnicodeError):
        return None
    if len(body) < 60:
        return None
    # WET has no trustworthy HTML title field. Use the actual host, not a guessed title.
    return {"url": url, "title": p.hostname, "text": body[:100000],
            "fetched_at": stamp.timestamp(), "archive_date": stamp.isoformat(),
            "source": "Common Crawl WET", "archive": True, "approved": False}

def stage(archive, output, hosts, limit=1000):
    hosts = frozenset(host.lower() for host in hosts)
    if not hosts or len(hosts) > 100 or any(not re.fullmatch(r"[a-z0-9.-]+", h) for h in hosts):
        raise ValueError("provide explicit authorized hostnames")
    if not isinstance(limit, int) or not 1 <= limit <= 10000:
        raise ValueError("limit must be 1..10000")
    archive, output = Path(archive), Path(output)
    if archive.resolve() == output.resolve():
        raise ValueError("input and output must differ")
    opener = gzip.open if archive.suffix == ".gz" else open
    seen = set()
    count = 0
    created = False
    try:
        with opener(archive, "rb") as src:
            with output.open("x", encoding="utf-8") as dst:
                created = True
                for headers, body in records(src):
                    row = candidate(headers, body, hosts)
                    if row is None or row["url"] in seen:
                        continue
                    dst.write(json.dumps(row, ensure_ascii=False) + "\n")
                    seen.add(row["url"])
                    count += 1
                    if count >= limit:
                        break
    except Exception:
        if created:
            output.unlink(missing_ok=True)
        raise
    return count

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", help="Local .warc.wet.gz file")
    parser.add_argument("--output", required=True, help="New staging JSONL file")
    parser.add_argument("--host", action="append", required=True, help="Exact authorized hostname; repeatable")
    parser.add_argument("--limit", type=int, default=1000)
    parser.add_argument("--rights-reviewed", action="store_true", required=True,
                        help="Confirm rights and privacy review of selected content")
    args = parser.parse_args()
    count = stage(args.archive, args.output, args.host, args.limit)
    print(f"Staged {count} archive records. No live index or approved knowledge changed.")

if __name__ == "__main__":
    main()
