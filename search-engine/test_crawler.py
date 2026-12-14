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

if __name__ == "__main__":
    unittest.main()
