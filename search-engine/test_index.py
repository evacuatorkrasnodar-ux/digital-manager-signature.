import json
import tempfile
import unittest
from pathlib import Path
from index import build, search

class IndexTests(unittest.TestCase):
    def test_roundtrip(self):
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            source = Path(d)/"pages.jsonl"
            records = [
                {"url":"https://example.org/a","title":"Настройка акустики","text":"Акустика и музыка"},
                {"url":"https://example.org/b","title":"Музыка","text":"Настройка акустики"},
                {"url":"http://example.org/c","title":"Акустика","text":"Акустика"}
            ]
            source.write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in records),encoding="utf-8")
            build(db,source)
            build(db,source)
            results = search(db,"настройка акустики")
            self.assertEqual(len(results),2)
            self.assertEqual(results[0]["url"],records[0]["url"])
            self.assertFalse(results[0]["partial"])
            self.assertTrue(search(db,"акустика несуществующее")[0]["partial"])
            self.assertEqual(search(db,"!!!"),[])
            self.assertEqual(search(db,"несуществующее"),[])
            self.assertEqual(len(search(db,"акустика",1)),1)
            search(db,'" OR *')
if __name__ == "__main__":
    unittest.main()
