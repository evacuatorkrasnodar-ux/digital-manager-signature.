import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from index import build, search
from index_publish import NAME, publish

class PublishTests(unittest.TestCase):
    def make_index(self, root, name, word):
        source = root / (name + ".jsonl")
        db = root / (name + ".sqlite")
        source.write_text(json.dumps({"url":"https://example.org/"+word,"title":word,"text":word}),encoding="utf-8")
        build(str(db),source)
        return db

    def test_publish_and_rollback(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            folder = root/"live"
            folder.mkdir()
            old = self.make_index(root,"old","oldword")
            new = self.make_index(root,"new","newword")
            first = publish(old,folder,server_stopped=True)
            self.assertIsNone(first["backup"])
            before = (folder/NAME).read_bytes()
            result = publish(new,folder,server_stopped=True)
            backup = Path(result["backup"])
            self.assertEqual(backup.read_bytes(),before)
            self.assertEqual(search(str(folder/NAME),"newword")[0]["url"],"https://example.org/newword")
            self.assertEqual(search(str(folder/NAME),"oldword"),[])
            publish(backup,folder,server_stopped=True)
            self.assertEqual(search(str(folder/NAME),"oldword")[0]["url"],"https://example.org/oldword")
            self.assertTrue(new.is_file())
            self.assertTrue(backup.is_file())

    def test_corrupt_source_or_sidecar_keeps_active_index(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            folder = root/"live"
            folder.mkdir()
            source = self.make_index(root,"old","oldword")
            publish(source,folder,server_stopped=True)
            before = (folder/NAME).read_bytes()
            bad = root/"bad.sqlite"
            bad.write_bytes(b"not a database")
            with self.assertRaises((ValueError,sqlite3.DatabaseError)):
                publish(bad,folder,server_stopped=True)
            self.assertEqual((folder/NAME).read_bytes(),before)
            sidecar = Path(str(folder/NAME)+"-wal")
            sidecar.touch()
            with self.assertRaisesRegex(ValueError,"sidecar"):
                publish(source,folder,server_stopped=True)
            self.assertEqual((folder/NAME).read_bytes(),before)
            self.assertFalse((folder/".seyveo-index-publish.lock").exists())

    def test_confirmation_lock_and_failed_replace(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            folder = root/"live"
            folder.mkdir()
            source = self.make_index(root,"old","oldword")
            with self.assertRaisesRegex(ValueError,"confirmation"):
                publish(source,folder)
            self.assertFalse((folder/NAME).exists())
            publish(source,folder,server_stopped=True)
            before = (folder/NAME).read_bytes()
            lock = folder/".seyveo-index-publish.lock"
            lock.touch()
            with self.assertRaises(FileExistsError):
                publish(source,folder,server_stopped=True)
            self.assertTrue(lock.exists())
            lock.unlink()
            with patch("index_publish.os.replace",side_effect=PermissionError("busy")):
                with self.assertRaises(PermissionError):
                    publish(source,folder,server_stopped=True)
            self.assertEqual((folder/NAME).read_bytes(),before)
            self.assertFalse(lock.exists())
            self.assertEqual(list(folder.glob(".seyveo-index-*.sqlite")),[])

if __name__ == "__main__":
    unittest.main()
