import json
import sqlite3
import tempfile
import unittest
import zipfile
from pathlib import Path
from archive_batch import run_batch
from test_common_crawl_import import record

class BatchTests(unittest.TestCase):
    def test_batch_deduplicates_and_exports_candidate(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            a,b,out=root/"a.wet",root/"b.wet",root/"candidate.zip"
            text="Настройка акустики. Проверка расположения колонок и измерение частотного отклика."
            a.write_bytes(record("https://example.org/a",text))
            b.write_bytes(record("https://example.org/a",text)+record("https://example.org/b",text))
            result=run_batch([a,b],["example.org"],out,1000,"акустики")
            self.assertEqual(result["staged"],3)
            self.assertEqual(result["unique_pages"],2)
            self.assertEqual(result["integrity"],"ok")
            self.assertFalse(result["production_changed"])
            with zipfile.ZipFile(out) as z:
                self.assertEqual(set(z.namelist()),{"report.json","seyveo-index.sqlite"})
                self.assertEqual(json.loads(z.read("report.json"))["unique_pages"],2)
            with self.assertRaises(FileExistsError):
                run_batch([a],["example.org"],out)
    def test_empty_input_does_not_export_fake_index(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            a,out=root/"a.wet",root/"candidate.zip"
            a.write_bytes(record("https://other.example/a","Текст "*30))
            result=run_batch([a],["example.org"],out)
            self.assertEqual(result["status"],"empty")
            self.assertFalse(out.exists())
    def test_limit_applies_across_files(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            a,b,out=root/"a.wet",root/"b.wet",root/"candidate.zip"
            a.write_bytes(record("https://example.org/a","Текст "*30))
            b.write_bytes(record("https://example.org/b","Текст "*30))
            result=run_batch([a,b],["example.org"],out,1)
            self.assertEqual(result["unique_pages"],1)
            self.assertEqual(len(result["files"]),1)

if __name__=="__main__":
    unittest.main()
