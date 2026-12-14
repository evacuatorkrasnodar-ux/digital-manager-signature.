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

if __name__ == "__main__":
    unittest.main()
