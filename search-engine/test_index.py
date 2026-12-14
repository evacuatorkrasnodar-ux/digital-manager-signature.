import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from contextlib import closing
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

    def test_archive_does_not_replace_live_and_keeps_capture_date(self):
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            source = Path(d)/"pages.jsonl"
            def add(**row):
                source.write_text(json.dumps(row,ensure_ascii=False)+"\n",encoding="utf-8")
                build(db,source)
            url = "https://example.org/a"
            add(url=url,title="Live",text="livepage",fetched_at=1700000000)
            add(url=url,title="Archive",text="archivepage",fetched_at=1735689600,archive=True)
            self.assertEqual(search(db,"livepage")[0]["archive"],False)
            self.assertEqual(search(db,"archivepage"),[])
            other = "https://example.org/b"
            add(url=other,title="Archive",text="archivepage",fetched_at=1735689600,archive=True)
            row = search(db,"archivepage")[0]
            self.assertTrue(row["archive"])
            self.assertEqual(row["fetched_at"],1735689600)
            add(url=other,title="Older",text="oldpage",fetched_at=1700000000,archive=True)
            self.assertEqual(search(db,"oldpage"),[])
            add(url=other,title="Live",text="livepage",fetched_at=1720000000)
            self.assertEqual(search(db,"archivepage"),[])
            self.assertFalse(next(x for x in search(db,"livepage") if x["url"]==other)["archive"])

    def test_legacy_index_read_and_migration(self):
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            with closing(sqlite3.connect(db)) as conn, conn:
                conn.execute("CREATE VIRTUAL TABLE pages USING fts5(url UNINDEXED,title,text)")
                conn.execute("CREATE TABLE page_meta(url TEXT PRIMARY KEY,fetched_at REAL)")
                conn.execute("INSERT INTO pages VALUES(?,?,?)",("https://example.org/legacy","Legacy","legacyword"))
                conn.execute("INSERT INTO page_meta VALUES(?,?)",("https://example.org/legacy",None))
            self.assertFalse(search(db,"legacyword")[0]["archive"])
            source=Path(d)/"pages.jsonl"
            source.write_text(json.dumps({"url":"https://example.org/legacy","title":"Archive","text":"oldword","archive":True,"fetched_at":1735689600}),encoding="utf-8")
            build(db,source)
            self.assertEqual(search(db,"oldword"),[])
            self.assertEqual(len(search(db,"legacyword")),1)

    def test_natural_russian_query_and_title_relevance(self):
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            source = Path(d)/"pages.jsonl"
            records = [
                {"url":"https://example.org/a","title":"Настройка домашней акустики","text":"Акустика и музыка"},
                {"url":"https://example.org/b","title":"Музыка","text":"Настройка домашней акустики"},
                {"url":"https://example.org/c","title":"Домашний ремонт","text":"Домашние стены"},
            ]
            source.write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in records),encoding="utf-8")
            build(db,source)
            for query in ("как настроить домашнюю акустику","настройка домашней акустики"):
                results = search(db,query)
                self.assertEqual(len(results),2)
                self.assertEqual(results[0]["url"],records[0]["url"])
                self.assertFalse(any(row["partial"] for row in results))
            self.assertTrue(search(db,"акустика несуществующее")[0]["partial"])
            self.assertEqual(search(db,"!!!"),[])

    def test_tracking_duplicates_preserve_content_parameters_and_live_source(self):
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            source = Path(d)/"pages.jsonl"
            records = [
                {"url":"https://example.org/a?id=1&utm_source=test","title":"Acoustics setup","text":"acoustics setup","archive":True,"fetched_at":1700000000},
                {"url":"https://example.org/a?id=1#section","title":"Acoustics setup","text":"acoustics setup"},
                {"url":"https://example.org/a?id=2","title":"Acoustics setup","text":"acoustics setup"},
            ]
            source.write_text("\n".join(json.dumps(x) for x in records),encoding="utf-8")
            build(db,source)
            results = search(db,"acoustics")
            self.assertEqual(len(results),2)
            self.assertEqual({row["url"] for row in results},{records[1]["url"],records[2]["url"]})
            self.assertFalse(any(row["archive"] for row in results))

    def test_unchanged_content_updates_only_metadata(self):
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            source = Path(d)/"pages.jsonl"
            def add(text, fetched, archive=False):
                row = {"url":"https://example.org/a","title":"Acoustics","text":text,"fetched_at":fetched,"archive":archive}
                source.write_text(json.dumps(row),encoding="utf-8")
                build(db,source)
            def snapshot():
                with closing(sqlite3.connect(db)) as conn, conn:
                    return (conn.execute("SELECT id,block FROM pages_data ORDER BY id").fetchall(),
                            conn.execute("SELECT fetched_at,archive,content_digest FROM page_meta").fetchone())
            add("acoustics setup",1700000000,True)
            initial, meta = snapshot()
            self.assertEqual(len(meta[2]),32)
            add("acoustics setup",1700000000,True)
            self.assertEqual(snapshot(),(initial,meta))
            add("acoustics setup",1710000000)
            unchanged, live = snapshot()
            self.assertEqual(initial,unchanged)
            self.assertEqual(live,(1710000000,0,meta[2]))
            self.assertFalse(search(db,"acoustics")[0]["archive"])
            add("acoustics calibration",1720000000)
            self.assertNotEqual(snapshot()[1][2],meta[2])
            self.assertEqual(search(db,"setup"),[])
            self.assertEqual(len(search(db,"calibration")),1)

    def test_rowid_migration_and_in_place_update(self):
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            source = Path(d)/"pages.jsonl"
            url = "https://example.org/legacy"
            with closing(sqlite3.connect(db)) as conn, conn:
                conn.execute("CREATE VIRTUAL TABLE pages USING fts5(url UNINDEXED,title,text)")
                conn.execute("INSERT INTO pages(rowid,url,title,text) VALUES(17,?,?,?)",(url,"Legacy","oldword"))
            source.write_text(json.dumps({"url":url,"title":"Updated","text":"newword","fetched_at":1710000000}),encoding="utf-8")
            build(db,source)
            with closing(sqlite3.connect(db)) as conn, conn:
                self.assertEqual(conn.execute("SELECT rowid,url FROM pages").fetchall(),[(17,url)])
                self.assertEqual(conn.execute("SELECT page_rowid FROM page_meta WHERE url=?",(url,)).fetchone(),(17,))
                self.assertEqual(conn.execute("PRAGMA integrity_check").fetchone()[0],"ok")
            self.assertEqual(search(db,"oldword"),[])
            self.assertEqual(search(db,"newword")[0]["url"],url)

    def test_bounded_input_skips_invalid_records_and_resumes(self):
        from index import MAX_RECORD_BYTES
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            source = Path(d)/"pages.jsonl"
            valid = {"url":"https://example.org/valid","title":"Valid","text":"survivor"}
            invalid = {"url":"https://example.org/invalid","title":"Bad","text":"\ud800"}
            with source.open("wb") as stream:
                stream.write(b"x" * (MAX_RECORD_BYTES + 65537) + b"\n")
                stream.write(b"\xff\n")
                stream.write(b"[]\n")
                stream.write(json.dumps(invalid).encode("ascii") + b"\n")
                stream.write(json.dumps(valid).encode("ascii"))
            build(db,source)
            self.assertEqual(len(search(db,"survivor")),1)
            with closing(sqlite3.connect(db)) as conn, conn:
                self.assertEqual(conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0],1)

    def test_compact_preserves_results_and_rowids(self):
        from index import compact
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            source = Path(d)/"pages.jsonl"
            def add(rows):
                source.write_text("\n".join(json.dumps(x) for x in rows),encoding="utf-8")
                build(db,source)
            add([{"url":"https://example.org/a","title":"Acoustic setup","text":"oldword "*1000},
                 {"url":"https://example.org/b","title":"Music","text":"acoustic music"}])
            add([{"url":"https://example.org/a","title":"Acoustic setup","text":"newword"}])
            queries = ["acoustic","newword","oldword","acoustic unknown"]
            before = [search(db,q) for q in queries]
            with closing(sqlite3.connect(db)) as conn, conn:
                rowids = conn.execute("SELECT rowid,url FROM pages ORDER BY rowid").fetchall()
            compact(db)
            self.assertEqual([search(db,q) for q in queries],before)
            with closing(sqlite3.connect(db)) as conn, conn:
                self.assertEqual(conn.execute("SELECT rowid,url FROM pages ORDER BY rowid").fetchall(),rowids)
                self.assertEqual(conn.execute("PRAGMA integrity_check").fetchone()[0],"ok")
            add([{"url":"https://example.org/a","title":"Updated","text":"aftercompact"}])
            self.assertEqual(search(db,"aftercompact")[0]["url"],"https://example.org/a")
            self.assertEqual(search(db,"newword"),[])

    def test_compact_missing_database_is_not_created(self):
        from index import compact
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)/"missing.sqlite"
            with self.assertRaises(sqlite3.OperationalError):
                compact(path)
            self.assertFalse(path.exists())

    def test_v106_new_metadata_uses_one_btree_and_legacy_still_works(self):
        with tempfile.TemporaryDirectory() as d:
            source = Path(d)/"pages.jsonl"
            rows = [{"url":"https://example.org/a","title":"Acoustic setup","text":"acoustic calibration","fetched_at":1700000000},
                    {"url":"https://example.org/b","title":"Music","text":"acoustic music","fetched_at":1700000001}]
            source.write_text("\n".join(json.dumps(x) for x in rows),encoding="utf-8")
            new = str(Path(d)/"new.sqlite")
            old = str(Path(d)/"old.sqlite")
            with closing(sqlite3.connect(old)) as conn, conn:
                conn.execute("CREATE TABLE page_meta(url TEXT PRIMARY KEY,fetched_at REAL,archive INTEGER NOT NULL DEFAULT 0)")
            for db in (new,old):
                build(db,source)
                build(db,source)
            with closing(sqlite3.connect(new)) as conn, conn:
                self.assertIn("WITHOUT ROWID",conn.execute("SELECT sql FROM sqlite_master WHERE name='page_meta'").fetchone()[0])
                self.assertEqual(conn.execute("SELECT COUNT(*) FROM page_meta").fetchone()[0],2)
                self.assertEqual(conn.execute("SELECT COUNT(*) FROM page_meta m JOIN pages p ON p.rowid=m.page_rowid AND p.url=m.url").fetchone()[0],2)
            with closing(sqlite3.connect(old)) as conn, conn:
                self.assertNotIn("WITHOUT ROWID",conn.execute("SELECT sql FROM sqlite_master WHERE name='page_meta'").fetchone()[0])
            self.assertEqual(search(new,"acoustic"),search(old,"acoustic"))
            rows[0]["text"]="updated calibration"
            rows[0]["fetched_at"]=1700000002
            source.write_text(json.dumps(rows[0]),encoding="utf-8")
            for db in (new,old):
                build(db,source)
            self.assertEqual(search(new,"updated"),search(old,"updated"))
            self.assertEqual(search(new,"acoustic"),search(old,"acoustic"))

    def test_v124_russian_spelling_fallback_and_mixed_query(self):
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            source = Path(d)/"pages.jsonl"
            rows = [
                {"url":"https://example.org/a","title":"Расчёт SQLite","text":"Расчёт параметров"},
                {"url":"https://example.org/b","title":"Расчет JSON","text":"Расчет данных"},
                {"url":"https://example.org/c","title":"SQLite","text":"Описание базы"},
            ]
            source.write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in rows),encoding="utf-8")
            build(db,source)
            for query, expected in (("расчет SQLite","a"),("расчёт JSON","b"),("расчёт SQLite","a"),("расче\u0308т SQLite","a")):
                result = search(db,query)
                self.assertEqual(result[0]["url"],"https://example.org/"+expected)
                self.assertFalse(result[0]["partial"])
            self.assertTrue(search(db,"SQLite неизвестное")[0]["partial"])
            self.assertEqual(search(db,"несуществующийтермин"),[])

    def test_v124_orthographic_expansion_is_bounded(self):
        from index import _orthographic
        self.assertEqual(_orthographic("SQLite"),["SQLite"])
        self.assertEqual(_orthographic("JSON"),["JSON"])
        self.assertLessEqual(len(_orthographic("е"*400)),6)
        self.assertIn("расчет",_orthographic("расчёт"))

    def test_v127_partial_coverage_prioritizes_more_query_terms(self):
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            source = Path(d)/"pages.jsonl"
            rows = [
                {"url":"https://example.org/a","title":"SQLite JSON","text":"Описание SQLite и JSON"},
                {"url":"https://example.org/b","title":"SQLite","text":"SQLite "*80},
                {"url":"https://example.org/c","title":"JSON","text":"JSON "*80},
            ]
            source.write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in rows),encoding="utf-8")
            build(db,source)
            result=search(db,"SQLite JSON unknownterm")
            self.assertEqual(len(result),3)
            self.assertTrue(all(row["partial"] for row in result))
            self.assertEqual(result[0]["url"],rows[0]["url"])
            full=search(db,"SQLite JSON")
            self.assertEqual(len(full),1)
            self.assertFalse(full[0]["partial"])

    def test_v128_keyboard_layout_fallback_preserves_valid_queries(self):
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            source = Path(d)/"pages.jsonl"
            rows = [
                {"url":"https://example.org/a","title":"Акустика","text":"Акустика музыка"},
                {"url":"https://example.org/b","title":"SQLite","text":"SQLite database"},
                {"url":"https://example.org/c","title":"ghbdtn","text":"ghbdtn exact code"},
            ]
            source.write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in rows),encoding="utf-8")
            build(db,source)
            for query, corrected, suffix in (("frecnbrf","акустика","a"),("ыйдшеу","sqlite","b")):
                result=search(db,query)
                self.assertEqual(result[0]["url"],"https://example.org/"+suffix)
                self.assertEqual(result[0]["corrected_query"],corrected)
                self.assertFalse(result[0]["partial"])
            for query in ("SQLite","акустика","ghbdtn"):
                self.assertNotIn("corrected_query",search(db,query)[0])
            self.assertEqual(search(db,"zqxzqx"),[])

    def test_v128_layout_rejects_mixed_scripts_and_identifiers(self):
        from index import _layout_candidate
        for query in ("SQLite база","http://example.org","abc123","a","example@host"):
            self.assertIsNone(_layout_candidate(query))

    def test_v129_single_typo_correction_and_ambiguity(self):
        with tempfile.TemporaryDirectory() as d:
            db = str(Path(d)/"index.sqlite")
            source = Path(d)/"pages.jsonl"
            rows = [
                {"url":"https://example.org/a","title":"Акустика SQLite","text":"Акустика SQLite"},
                {"url":"https://example.org/b","title":"Карта","text":"Карта"},
                {"url":"https://example.org/c","title":"Карма","text":"Карма"},
            ]
            source.write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in rows),encoding="utf-8")
            build(db,source)
            for query, corrected in (("акустка","акустика"),("акуситка","акустика"),("акусттика","акустика"),("акустика sqltie","акустика sqlite")):
                result=search(db,query)
                self.assertEqual(result[0]["url"],rows[0]["url"])
                self.assertEqual(result[0]["corrected_query"],corrected)
                self.assertFalse(result[0]["partial"])
            self.assertEqual(search(db,"карпа"),[])
            self.assertNotIn("corrected_query",search(db,"акустика")[0])
            self.assertEqual(search(db,"акустка123"),[])
            self.assertEqual(search(db,"акустка неизвестноеслово"),[])

    def test_v129_edit_distance(self):
        from index import _one_edit
        for a,b in (("акустка","акустика"),("акусттика","акустика"),("акуситка","акустика"),("акустека","акустика")):
            self.assertTrue(_one_edit(a,b))
        for a,b in (("same","same"),("abc","axz"),("abc","abcde")):
            self.assertFalse(_one_edit(a,b))

if __name__ == "__main__":
    unittest.main()
