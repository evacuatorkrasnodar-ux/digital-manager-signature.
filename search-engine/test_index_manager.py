import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

from index_manager import run
from index import search

SEED = "https://example.org/"
POLICY = ("User-agent: *\nDisallow:", "text/plain", {})

class ManagerTests(unittest.TestCase):
    def test_build_then_refresh_in_separate_directories(self):
        with tempfile.TemporaryDirectory() as d:
            first, second = Path(d)/"first", Path(d)/"second"
            html = '<title>Acoustics</title><main>Speaker calibration</main>'
            with patch("crawler.fetch", side_effect=[POLICY, (html,"text/html",{"ETag":'"1"'})]):
                report = run(SEED,first,max_pages=1)
            self.assertEqual(report["documents"],1)
            self.assertEqual(report["integrity"],"ok")
            self.assertFalse(report["production_changed"])
            self.assertEqual(search(str(first/"seyveo-index.sqlite"),"calibration")[0]["url"],SEED)
            original = (first/"pages.jsonl").read_bytes()
            with patch("crawler.fetch",side_effect=[POLICY,HTTPError(SEED,304,"Not Modified",{},None)]) as fetch:
                report = run(SEED,second,previous_dir=first,max_pages=1)
                self.assertEqual(fetch.call_args.kwargs["conditional"],{"If-None-Match":'"1"'})
            self.assertEqual(report["refresh"]["unchanged"],1)
            self.assertEqual((first/"pages.jsonl").read_bytes(),original)
            self.assertEqual(search(str(first/"seyveo-index.sqlite"),"calibration"),search(str(second/"seyveo-index.sqlite"),"calibration"))
            self.assertEqual(json.loads((second/"report.json").read_text(encoding="utf-8")),report)

    def test_empty_or_failed_crawl_does_not_leave_output(self):
        with tempfile.TemporaryDirectory() as d:
            out = Path(d)/"new"
            with patch("crawler.fetch",side_effect=[POLICY,("", "application/pdf",{})]):
                with self.assertRaisesRegex(ValueError,"No usable"):
                    run(SEED,out,max_pages=1)
            self.assertFalse(out.exists())
            with patch("crawler.fetch",side_effect=[POLICY,HTTPError(SEED,429,"Slow down",{},None)]):
                with self.assertRaises(RuntimeError):
                    run(SEED,out,max_pages=1)
            self.assertFalse(out.exists())

    def test_existing_directory_and_foreign_input_are_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            old, new = Path(d)/"old", Path(d)/"new"
            old.mkdir()
            marker = old/"pages.jsonl"
            marker.write_text(json.dumps({"url":"https://other.example/","title":"A","text":"old","fetched_at":1}),encoding="utf-8")
            with patch("crawler.fetch") as fetch:
                with self.assertRaises(FileExistsError):
                    run(SEED,old)
                with self.assertRaisesRegex(ValueError,"Foreign"):
                    run(SEED,new,previous_dir=old)
                fetch.assert_not_called()
            self.assertTrue(marker.exists())
            self.assertFalse(new.exists())

if __name__ == "__main__":
    unittest.main()
