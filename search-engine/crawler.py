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
    def __init__(self):
        super().__init__()
        self.title, self.body, self.links = [], [], []
        self.in_title = False
        self.skip = 0
    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript"):
            self.skip += 1
        if tag == "title":
            self.in_title = True
        if tag == "a":
            href = dict(attrs).get("href")
            if href:
                self.links.append(href)
    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript"):
            self.skip = max(0, self.skip - 1)
        if tag == "title":
            self.in_title = False
    def handle_data(self, data):
        if not self.skip and data.strip():
            (self.title if self.in_title else self.body).append(data.strip())

def crawl(seed, output, max_pages, delay):
    origin = u.urlsplit(seed)
    if origin.scheme != "https" or not origin.hostname or origin.username or origin.password:
        raise ValueError("An authorized HTTPS seed is required")
    def allowed(url):
        p = u.urlsplit(url)
        return p.scheme == "https" and p.netloc == origin.netloc
    def fetch(url):
        time.sleep(delay)
        with opener.open(req.Request(url, headers={"User-Agent": AGENT}), timeout=15) as response:
            data = response.read(LIMIT + 1)
            if len(data) > LIMIT:
                raise ValueError("Response too large")
            return data.decode(response.headers.get_content_charset() or "utf-8", errors="replace"), response.headers.get_content_type()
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
    queue = collections.deque([u.urldefrag(seed)[0]])
    seen = set()
    with open(output, "w", encoding="utf-8") as file:
        while queue and len(seen) < max_pages:
            url = queue.popleft()
            if url in seen or not allowed(url) or not policy.can_fetch(AGENT, url):
                continue
            seen.add(url)
            try:
                raw, mime = fetch(url)
                if mime != "text/html":
                    continue
                page = Page()
                page.feed(raw)
                record = {"url": url, "title": " ".join(page.title)[:300],
                          "text": " ".join(page.body)[:100000], "fetched_at": time.time()}
                file.write(json.dumps(record, ensure_ascii=False) + "\n")
                for link in page.links:
                    target = u.urldefrag(u.urljoin(url, link))[0]
                    if allowed(target) and target not in seen and len(queue) < max_pages * 10:
                        queue.append(target)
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
