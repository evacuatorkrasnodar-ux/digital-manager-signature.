import gzip
import json
import tempfile
import unittest
from pathlib import Path
from common_crawl_import import stage
from index import build, search

def record(url, text, date="2025-01-01T00:00:00Z", extra=""):
    payload = text.encode("utf-8")
    headers = (
        "WARC/1.0\r\nWARC-Type: conversion\r\n"
        f"WARC-Target-URI: {url}\r\nWARC-Date: {date}\r\n"
        f"Content-Type: text/plain\r\n{extra}Content-Length: {len(payload)}\r\n\r\n"
    ).encode("utf-8")
    return headers + payload + b"\r\n\r\n"

class ArchiveTests(unittest.TestCase):
    def test_stage_and_existing_index(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            source, staged = root/"test.warc.wet.gz", root/"staged.jsonl"
            text = "Настройка акустики. Проверка расположения колонок и измерение частотного отклика."
            good = record("https://example.org/a", text)
            source.write_bytes(gzip.compress(good + good +
                record("https://other.example/a", text) +
                record("https://example.org/a?private=1", text) +
                record("https://example.org/b", text, extra="WARC-Truncated: length\r\n") +
                record("https://example.org/c", text, date="2999-01-01T00:00:00Z")))
            self.assertEqual(stage(source, staged, ["example.org"]), 1)
            row = json.loads(staged.read_text(encoding="utf-8"))
            self.assertEqual(row["url"], "https://example.org/a")
            self.assertFalse(row["approved"])
            self.assertEqual(row["fetched_at"], 1735689600)
            db = root/"sandbox.sqlite"
            self.assertFalse(db.exists())
            build(str(db), staged)
            self.assertEqual(search(str(db), "акустики")[0]["url"], row["url"])
            with self.assertRaises(FileExistsError):
                stage(source, staged, ["example.org"])
            self.assertEqual(json.loads(staged.read_text(encoding="utf-8")), row)

    def test_corruption_removes_only_new_staging_file(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            source, staged = root/"bad.wet", root/"staged.jsonl"
            source.write_bytes(b"WARC/1.0\r\nContent-Length: 100\r\n\r\nshort")
            with self.assertRaises(ValueError):
                stage(source, staged, ["example.org"])
            self.assertFalse(staged.exists())
            self.assertTrue(source.exists())

if __name__ == "__main__":
    unittest.main()
