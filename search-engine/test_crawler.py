import unittest
from crawler import Page

def parse(html):
    page = Page()
    page.feed(html)
    page.close()
    return page

class CleanWebTests(unittest.TestCase):
    def test_main_content_excludes_site_chrome_and_retains_discovery(self):
        page = parse("""<html><head><title>Acoustics &amp; Music</title>
          <meta name="description" content="metadata"></head><body>
          <header>Brand menu</header><nav><a href="/next">Next page</a></nav>
          <div role="main"><h1>Acoustic setup</h1><p>Useful <b>text</b></p>
          <nav>Table of contents</nav><div hidden><a href="/hidden">Secret</a></div>
          <script>bad script</script><style>bad CSS</style>
          <template>template text</template><div aria-hidden="true">Hidden</div>
          <a href="/reference">Reference</a><br/>More text</div>
          <footer>Site footer</footer></body></html>""")
        self.assertEqual(" ".join(page.title), "Acoustics & Music")
        self.assertEqual(" ".join(page.body), "Acoustic setup Useful text Reference More text")
        self.assertEqual(page.links, ["/next", "/reference"])

    def test_fallback_preserves_plain_article_and_non_navigation_header(self):
        page = parse("<header>Heading</header><article><p>First</p><p>Second</p></article><div role='navigation'>Menu</div>")
        self.assertEqual(" ".join(page.body), "Heading First Second")

    def test_empty_main_uses_visible_fallback(self):
        page = parse("<main><span hidden>Nothing</span></main><article>Useful article</article>")
        self.assertEqual(" ".join(page.body), "Useful article")

    def test_void_tags_and_nested_hidden_do_not_hide_following_content(self):
        page = parse("<main><div hidden><img src='x'><span>Invisible</span></div><p>Visible<br/>again</p></main>")
        self.assertEqual(" ".join(page.body), "Visible again")

    def test_malformed_nested_tags_and_depth_bound(self):
        page = parse("<main><div hidden><span>Invisible</div>Visible</main>")
        self.assertEqual(" ".join(page.body), "Visible")
        with self.assertRaises(ValueError):
            parse("<div>" * (Page.MAX_DEPTH + 1))

class SmartCrawlerTests(unittest.TestCase):
    def run_crawl(self, pages, max_pages=4, fail=None):
        import json
        import tempfile
        from pathlib import Path
        from email.message import Message
        from urllib.error import HTTPError
        from unittest.mock import patch
        from crawler import crawl
        calls, reads = [], []
        class Response:
            def __init__(self, path, body, mime):
                self.path, self.body = path, body
                self.headers = Message()
                self.headers["Content-Type"] = mime
            def __enter__(self):
                return self
            def __exit__(self, *args):
                return False
            def read(self, n):
                reads.append(self.path)
                return self.body.encode("utf-8")[:n]
        def open_page(request, timeout):
            from urllib.parse import urlsplit
            parts = urlsplit(request.full_url)
            self.assertEqual(parts.netloc, "example.org")
            path = parts.path + ("?" + parts.query if parts.query else "")
            calls.append(path)
            if path == "/robots.txt":
                return Response(path, "User-agent: *\nDisallow: /blocked\n", "text/plain")
            if path == fail:
                raise HTTPError(request.full_url, 429, "Slow down", {}, None)
            body, mime = pages[path]
            return Response(path, body, mime)
        with tempfile.TemporaryDirectory() as d:
            output = Path(d) / "pages.jsonl"
            with patch("crawler.opener.open", side_effect=open_page), patch("crawler.time.sleep"):
                if fail:
                    with self.assertRaisesRegex(RuntimeError, "temporarily limits"):
                        crawl("https://example.org/", output, max_pages, 2)
                else:
                    crawl("https://example.org/", output, max_pages, 2)
            records = [json.loads(line) for line in output.read_text(encoding="utf-8").splitlines()]
        return calls, reads, records

    def test_v113_duplicates_do_not_fill_frontier_and_query_is_preserved(self):
        links = '<a href="/same#fragment">same</a>' * 100
        links += '<a href="/blocked">blocked</a>' * 100
        links += '<a href="https://[bad">bad</a><a href="/item?id=1">one</a><a href="/item?id=2">two</a>'
        pages = {"/": (links, "text/html"), "/same": ("same", "text/html"),
                 "/item?id=1": ("one", "text/html"), "/item?id=2": ("two", "text/html")}
        calls, _, records = self.run_crawl(pages)
        self.assertEqual(calls, ["/robots.txt", "/", "/same", "/item?id=1", "/item?id=2"])
        self.assertEqual(len(records), 4)

    def test_v113_non_html_body_not_downloaded(self):
        pages = {"/": ('<a href="/asset">asset</a><a href="/next">next</a>', "text/html"),
                 "/asset": ("binary", "application/pdf"), "/next": ("text", "text/html")}
        calls, reads, records = self.run_crawl(pages)
        self.assertIn("/asset", calls)
        self.assertNotIn("/asset", reads)
        self.assertEqual(len(records), 2)

    def test_v113_rate_limit_stops_following_requests(self):
        pages = {"/": ('<a href="/slow">slow</a><a href="/next">next</a>', "text/html")}
        calls, _, records = self.run_crawl(pages, fail="/slow")
        self.assertEqual(calls, ["/robots.txt", "/", "/slow"])
        self.assertEqual(len(records), 1)

class RefreshTests(unittest.TestCase):
    def test_v114_refresh_preserves_304_and_updates_changed_pages(self):
        import json
        import tempfile
        from pathlib import Path
        from urllib.error import HTTPError
        from unittest.mock import patch
        from crawler import refresh
        previous = [
            {"url":"https://example.org/a","title":"A","text":"old","fetched_at":1,"ETag":'"a"'},
            {"url":"https://example.org/b","title":"B","text":"old","fetched_at":1,"Last-Modified":"Wed, 01 Jan 2025 00:00:00 GMT"},
            {"url":"https://example.org/blocked","text":"retained","fetched_at":1}
        ]
        calls = []
        def mocked_fetch(url, delay, html_only=False, conditional=None):
            calls.append((url, conditional))
            if url.endswith("/robots.txt"):
                return "User-agent: *\nDisallow: /blocked\n", "text/plain", {}
            if url.endswith("/a"):
                raise HTTPError(url, 304, "Not Modified", {}, None)
            return "<title>New B</title><p>new text</p>", "text/html", {"ETag":'"b2"'}
        with tempfile.TemporaryDirectory() as d:
            src, dst = Path(d)/"old.jsonl", Path(d)/"new.jsonl"
            original = "\n".join(json.dumps(row) for row in previous)
            src.write_text(original,encoding="utf-8")
            with patch("crawler.fetch", side_effect=mocked_fetch):
                counts = refresh("https://example.org/",src,dst,10,2)
            result = [json.loads(line) for line in dst.read_text(encoding="utf-8").splitlines()]
            self.assertEqual(src.read_text(encoding="utf-8"),original)
            self.assertEqual(result[0],previous[0])
            self.assertEqual(result[1]["text"],"new text")
            self.assertEqual(result[1]["ETag"],'"b2"')
            self.assertEqual(result[2],previous[2])
            self.assertEqual(counts,{"updated":1,"unchanged":1,"retained":1})
            self.assertEqual(calls[1][1],{"If-None-Match":'"a"'})
            self.assertEqual(calls[2][1],{"If-Modified-Since":previous[1]["Last-Modified"]})
            self.assertEqual(len(calls),3)
            with self.assertRaises(ValueError):
                refresh("https://example.org/",src,src,10,2)

    def test_v114_validators_and_failed_snapshot_cleanup(self):
        import json
        import tempfile
        from pathlib import Path
        from urllib.error import HTTPError
        from unittest.mock import patch
        from crawler import refresh, validators
        self.assertEqual(validators({"ETag":"bad\r\nvalue"}),{})
        self.assertEqual(validators({"ETag":'"a"',"Cache-Control":"no-store"}),{})
        with tempfile.TemporaryDirectory() as d:
            src, dst = Path(d)/"old.jsonl",Path(d)/"new.jsonl"
            src.write_text(json.dumps({"url":"https://example.org/a","text":"old"}),encoding="utf-8")
            with patch("crawler.fetch",side_effect=[("User-agent: *\nDisallow:","text/plain",{}),HTTPError("https://example.org/a",429,"Slow down",{},None)]):
                with self.assertRaisesRegex(RuntimeError,"temporarily limits"):
                    refresh("https://example.org/",src,dst,10,2)
            self.assertTrue(src.exists())
            self.assertFalse(dst.exists())

class WebMemoryTests(unittest.TestCase):
    def test_v115_recent_verified_capture_survives_restart(self):
        import json
        import tempfile
        from pathlib import Path
        from urllib.error import HTTPError
        from unittest.mock import patch
        from crawler import refresh
        row = {"url":"https://example.org/a","title":"A","text":"old","fetched_at":100,"ETag":'"a"'}
        with tempfile.TemporaryDirectory() as d:
            src, dst, next_file = [Path(d)/name for name in ("old.jsonl","new.jsonl","next.jsonl")]
            src.write_text(json.dumps(row),encoding="utf-8")
            policy = ("User-agent: *\nDisallow:","text/plain",{})
            with patch("crawler.time.time",return_value=1000), patch("crawler.fetch",side_effect=[policy,HTTPError(row["url"],304,"Not Modified",{},None)]) as fetch:
                counts = refresh("https://example.org/",src,dst,10,2,min_age=60)
                self.assertEqual(fetch.call_count,2)
            result = json.loads(dst.read_text(encoding="utf-8"))
            self.assertEqual(result,dict(row,checked_at=1000))
            self.assertEqual(counts["unchanged"],1)
            with patch("crawler.time.time",return_value=1030), patch("crawler.fetch",return_value=policy) as fetch:
                counts = refresh("https://example.org/",dst,next_file,10,2,min_age=60)
                self.assertEqual(fetch.call_count,1) # robots only
            self.assertEqual(counts["fresh"],1)
            self.assertEqual(json.loads(next_file.read_text(encoding="utf-8")),result)
            self.assertEqual(json.loads(src.read_text(encoding="utf-8")),row)

    def test_v115_invalid_or_expired_dates_do_not_skip(self):
        from crawler import fresh_capture
        for stamp in (None, True, "1000", float("nan"), float("inf"), 1001, 0, 940):
            self.assertFalse(fresh_capture({"checked_at":stamp},1000,60))
        self.assertTrue(fresh_capture({"fetched_at":999},1000,60))
        self.assertFalse(fresh_capture({"fetched_at":999},1000,0))
        self.assertFalse(fresh_capture({"fetched_at":999},1000,None))

if __name__ == "__main__":
    unittest.main()
