"""Offline CLI crawler. Run only on domains you are authorized to crawl."""
import argparse
import collections
import json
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

    def __init__(self):
        super().__init__()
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

def crawl(seed, output, max_pages, delay):
    origin = u.urlsplit(seed)
    if origin.scheme != "https" or not origin.hostname or origin.username or origin.password:
        raise ValueError("An authorized HTTPS seed is required")
    def allowed(url):
        p = u.urlsplit(url)
        return p.scheme == "https" and p.netloc == origin.netloc
    def fetch(url, html_only=False):
        time.sleep(delay)
        with opener.open(req.Request(url, headers={"User-Agent": AGENT}), timeout=15) as response:
            mime = response.headers.get_content_type()
            # V113: inspect headers before downloading an unindexable body.
            if html_only and mime != "text/html":
                return "", mime
            data = response.read(LIMIT + 1)
            if len(data) > LIMIT:
                raise ValueError("Response too large")
            return data.decode(response.headers.get_content_charset() or "utf-8", errors="replace"), mime
    policy = robots.RobotFileParser()
    try:
        raw, _ = fetch(u.urlunsplit(("https", origin.netloc, "/robots.txt", "", "")))
        policy.parse(raw.splitlines())
    except HTTPError as exc:
        if exc.code != 404:
            raise RuntimeError("Cannot verify robots.txt; stopping conservatively") from exc
        policy.parse(["User-agent: *", "Disallow:"])
        print("robots.txt absent (404); authorized crawl only")
    except Exception as exc:
        raise RuntimeError("Cannot verify robots.txt; stopping conservatively") from exc
    delay = max(delay, policy.crawl_delay(AGENT) or 0, policy.crawl_delay("*") or 0)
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
                raw, mime = fetch(url, html_only=True)
                if mime != "text/html":
                    continue
                page = Page()
                page.feed(raw)
                record = {"url": url, "title": " ".join(page.title)[:300],
                          "text": " ".join(page.body)[:100000], "fetched_at": time.time()}
                file.write(json.dumps(record, ensure_ascii=False) + "\n")
                for link in page.links:
                    enqueue(url, link)
            except HTTPError as exc:
                # Do not keep requesting pages when the server asks us to slow down
                # or indicates that the service is temporarily unavailable.
                if exc.code in (429, 503):
                    raise RuntimeError("Server temporarily limits crawling; stopped") from exc
                print("Skipped", url, type(exc).__name__)
            except Exception as exc:
                print("Skipped", url, type(exc).__name__)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("seed")
    parser.add_argument("--output", default="pages.jsonl")
    parser.add_argument("--max-pages", type=int, default=30)
    parser.add_argument("--delay", type=float, default=2)
    args = parser.parse_args()
    crawl(args.seed, args.output, max(1, min(args.max_pages, 1000)), max(2, args.delay))
