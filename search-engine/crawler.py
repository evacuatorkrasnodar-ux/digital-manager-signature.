"""Offline CLI crawler. Run only on domains you are authorized to crawl."""
import argparse
import collections
import json
import math
import os
import time
import urllib.parse as u
import urllib.request as req
from urllib.error import HTTPError
import urllib.robotparser as robots
from html.parser import HTMLParser

AGENT = "SEYVEO-Crawler/0.1"
LIMIT = 2_000_000

class NoRedirect(req.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

opener = req.build_opener(NoRedirect())

class Page(HTMLParser):
    """V112: prefer semantic main content; retain a conservative fallback.

    Navigation links remain available for discovery even when their text is
    excluded from the index. No JavaScript, CSS execution or extra dependency.
    """
    VOID = frozenset("area base br col embed hr img input link meta param source track wbr".split())
    INVISIBLE = frozenset(("script", "style", "noscript", "template"))
    MAX_DEPTH = 512

    def __init__(self, clean=False):
        super().__init__()
        self.clean = clean
        self.title, self.links = [], []
        self._visible, self._main = [], []
        self._stack = []

    @property
    def body(self):
        return self._main if self._main else self._visible

    def handle_starttag(self, tag, attrs):
        parent = self._stack[-1][1:] if self._stack else (False, False, False, False, False)
        hidden, chrome, main, head, title = parent
        attrs = dict(attrs)
        role = (attrs.get("role") or "").strip().lower()
        hidden = hidden or tag in self.INVISIBLE or "hidden" in attrs or (attrs.get("aria-hidden") or "").strip().lower() == "true"
        chrome = chrome or tag == "nav" or role in ("navigation", "search")
        if self.clean:
            classes = set((attrs.get("class") or "").lower().split())
            ident = (attrs.get("id") or "").lower()
            chrome = chrome or role in {"complementary", "banner", "contentinfo"} or bool(classes & {"side_categories", "breadcrumb", "site-navigation", "site-footer", "site-header", "advertisement"}) or ident in {"site-navigation", "site-footer", "site-header"}
        main = main or tag == "main" or role == "main"
        head = head or tag == "head"
        title = title or tag == "title"
        if tag == "a" and not hidden:
            href = attrs.get("href")
            if href:
                self.links.append(href)
        if tag not in self.VOID:
            if len(self._stack) >= self.MAX_DEPTH:
                raise ValueError("HTML nesting too deep")
            self._stack.append((tag, hidden, chrome, main, head, title))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if tag in self.VOID:
            return
        for i in range(len(self._stack) - 1, -1, -1):
            if self._stack[i][0] == tag:
                del self._stack[i:]
                break

    def handle_data(self, data):
        data = data.strip()
        if not data:
            return
        hidden, chrome, main, head, title = self._stack[-1][1:] if self._stack else (False, False, False, False, False)
        if hidden:
            return
        if title:
            self.title.append(data)
        elif not head and not chrome:
            self._visible.append(data)
            if main:
                self._main.append(data)

# V114: use only server-provided, bounded, safe HTTP validators.
def validators(headers):
    out = {}
    if "no-store" in (headers.get("Cache-Control") or "").lower():
        return out
    for name in ("ETag", "Last-Modified"):
        value = headers.get(name)
        if isinstance(value, str) and 0 < len(value) <= 1024 and all(32 <= ord(c) <= 126 for c in value):
            out[name] = value
    return out

def fetch(url, delay, html_only=False, conditional=None):
    time.sleep(delay)
    headers = {"User-Agent": AGENT}
    if conditional:
        headers.update(conditional)
    with opener.open(req.Request(url, headers=headers), timeout=15) as response:
        mime = response.headers.get_content_type()
        if html_only and mime != "text/html":
            return "", mime, {}
        data = response.read(LIMIT + 1)
        if len(data) > LIMIT:
            raise ValueError("Response too large")
        return data.decode(response.headers.get_content_charset() or "utf-8", errors="replace"), mime, validators(response.headers)

def load_policy(origin, delay):
    policy = robots.RobotFileParser()
    try:
        raw, _, _ = fetch(u.urlunsplit(("https", origin.netloc, "/robots.txt", "", "")), delay)
        policy.parse(raw.splitlines())
    except HTTPError as exc:
        if exc.code != 404:
            raise RuntimeError("Cannot verify robots.txt; stopping conservatively") from exc
        policy.parse(["User-agent: *", "Disallow:"])
        print("robots.txt absent (404); authorized crawl only")
    except Exception as exc:
        raise RuntimeError("Cannot verify robots.txt; stopping conservatively") from exc
    delay = max(delay, policy.crawl_delay(AGENT) or 0, policy.crawl_delay("*") or 0)
    return policy, delay

def page_record(url, raw, stamps):
    clean = os.environ.get("SEYVEO_SEARCH_QUALITY") == "1"
    page = Page(clean=clean)
    page.feed(raw)
    page.close()
    if clean and not " ".join(page.body).strip():
        page = Page()
        page.feed(raw)
        page.close()
    title, text = " ".join(page.title), " ".join(page.body)
    if clean:
        title, text = " ".join(title.split()), " ".join(text.split())
    record = {"url": url, "title": title[:300],
              "text": text[:100000], "fetched_at": time.time()}
    record.update(stamps)
    return record, page.links

def crawl(seed, output, max_pages, delay):
    origin = u.urlsplit(seed)
    if origin.scheme != "https" or not origin.hostname or origin.username or origin.password:
        raise ValueError("An authorized HTTPS seed is required")
    def allowed(url):
        p = u.urlsplit(url)
        return p.scheme == "https" and p.netloc == origin.netloc
    policy, delay = load_policy(origin, delay)
    # Only unique, permitted URLs occupy the bounded frontier.
    # Keep query parameters intact: they can identify distinct documents.
    queue = collections.deque()
    queued, seen = set(), set()
    def enqueue(base, link):
        try:
            target = u.urldefrag(u.urljoin(base, link))[0]
            if (len(target) > 8192 or target in seen or target in queued
                    or len(queue) >= max_pages * 10
                    or not allowed(target) or not policy.can_fetch(AGENT, target)):
                return
        except (ValueError, UnicodeError):
            return
        queue.append(target)
        queued.add(target)
    enqueue(seed, seed)
    with open(output, "w", encoding="utf-8") as file:
        while queue and len(seen) < max_pages:
            url = queue.popleft()
            queued.remove(url)
            seen.add(url)
            try:
                raw, mime, stamps = fetch(url, delay, html_only=True)
                if mime != "text/html":
                    continue
                record, links = page_record(url, raw, stamps)
                file.write(json.dumps(record, ensure_ascii=False) + "\n")
                for link in links:
                    enqueue(url, link)
            except HTTPError as exc:
                # Do not keep requesting pages when the server asks us to slow down
                # or indicates that the service is temporarily unavailable.
                if exc.code in (429, 503):
                    raise RuntimeError("Server temporarily limits crawling; stopped") from exc
                print("Skipped", url, type(exc).__name__)
            except Exception as exc:
                print("Skipped", url, type(exc).__name__)

from contextlib import contextmanager

@contextmanager
def new_snapshot(output):
    """Exclusive output; remove incomplete snapshots on ordinary failures."""
    from pathlib import Path
    dest = open(output, "x", encoding="utf-8")
    try:
        with dest:
            yield dest
    except BaseException:
        Path(output).unlink(missing_ok=True)
        raise

def fresh_capture(record, now, min_age):
    """Use only successful capture/check timestamps, never future dates."""
    stamp = record.get("checked_at", record.get("fetched_at"))
    return (min_age is not None and type(stamp) in (int, float)
            and math.isfinite(stamp) and 0 < stamp <= now
            and now - stamp < min_age)

def refresh(seed, previous, output, max_pages, delay, min_age=None):
    """Refresh a bounded list of existing captures, writing a complete new
    snapshot. On 304, preserve the original text and capture date. On a
    failed/blocked request retain the old capture unchanged. Never overwrite
    the input snapshot. New links are not discovered by this operation.
    """
    from pathlib import Path
    from index import _bounded_records
    origin = u.urlsplit(seed)
    if origin.scheme != "https" or not origin.hostname or origin.username or origin.password:
        raise ValueError("An authorized HTTPS seed is required")
    if Path(previous).resolve() == Path(output).resolve():
        raise ValueError("Output must be a separate new file")
    if min_age is not None and (not math.isfinite(min_age) or not 0 <= min_age <= 30*86400):
        raise ValueError("min_age must be between zero and 30 days")
    policy, delay = load_policy(origin, delay)
    counts = {"updated": 0, "unchanged": 0, "retained": 0}
    if min_age is not None:
        counts["fresh"] = 0
    seen = set()
    with open(previous, "rb") as source, new_snapshot(output) as dest:
        for record in _bounded_records(source):
            url = record.get("url")
            if not isinstance(url, str) or len(url) > 8192:
                continue
            try:
                p = u.urlsplit(url)
                permitted = (p.scheme == "https" and p.netloc == origin.netloc
                             and not p.fragment and policy.can_fetch(AGENT, url))
            except (ValueError, UnicodeError):
                permitted = False
            if not permitted or url in seen:
                counts["retained"] += 1
            elif fresh_capture(record, time.time(), min_age):
                counts["fresh"] += 1
            elif len(seen) >= max_pages:
                counts["retained"] += 1
            else:
                seen.add(url)
                old = validators(record)
                conditional = {}
                if "ETag" in old:
                    conditional["If-None-Match"] = old["ETag"]
                if "Last-Modified" in old:
                    conditional["If-Modified-Since"] = old["Last-Modified"]
                try:
                    raw, mime, stamps = fetch(url, delay, html_only=True, conditional=conditional)
                    if mime == "text/html":
                        record, _ = page_record(url, raw, stamps)
                        if min_age is not None:
                            record["checked_at"] = record["fetched_at"]
                        counts["updated"] += 1
                    else:
                        counts["retained"] += 1
                except HTTPError as exc:
                    exc.close()
                    if exc.code == 304 and conditional:
                        if min_age is not None:
                            record["checked_at"] = time.time()
                        counts["unchanged"] += 1
                    elif exc.code in (429, 503):
                        # The incomplete output is removed by new_snapshot.
                        raise RuntimeError("Server temporarily limits crawling; stopped") from exc
                    else:
                        counts["retained"] += 1
                except Exception:
                    counts["retained"] += 1
            dest.write(json.dumps(record, ensure_ascii=False) + "\n")
    return counts

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("seed")
    parser.add_argument("--output", default="pages.jsonl")
    parser.add_argument("--max-pages", type=int, default=30)
    parser.add_argument("--delay", type=float, default=2)
    parser.add_argument("--refresh-from", help="previous JSONL snapshot; requires a new output file")
    parser.add_argument("--min-age", type=float, help="skip recently verified captures for this many seconds (0..2592000; refresh only)")
    args = parser.parse_args()
    limit, delay = max(1, min(args.max_pages, 1000)), max(2, args.delay)
    if args.min_age is not None and not args.refresh_from:
        parser.error("--min-age requires --refresh-from")
    if args.refresh_from:
        print(json.dumps(refresh(args.seed, args.refresh_from, args.output, limit, delay, min_age=args.min_age)))
    else:
        crawl(args.seed, args.output, limit, delay)
