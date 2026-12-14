import sqlite3
import tempfile
import unittest
from pathlib import Path
from suggestions import suggest


class SuggestionTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.db = Path(self.tmp.name) / 'index.sqlite'
        with sqlite3.connect(self.db) as c:
            c.execute('CREATE VIRTUAL TABLE pages USING fts5(url UNINDEXED,title,text)')
            c.executemany('INSERT INTO pages VALUES(?,?,?)', [(str(i),'',s) for i,s in enumerate(['акустика акустический sqlite','акустика sqlite','акустика sqlserver','акустик'])])

    def test_frequency(self):
        self.assertEqual(suggest(self.db,'акус'), ['акустика','акустик','акустический'])

    def test_context_prefix(self):
        self.assertEqual(suggest(self.db,'Настройка акус',1), ['Настройка акустика'])

    def test_latin(self):
        self.assertEqual(suggest(self.db,'sql'), ['sqlite','sqlserver'])

    def test_exact_excluded(self):
        self.assertNotIn('акустика',suggest(self.db,'акустика'))

    def test_invalid_queries(self):
        for q in ('ак','https://example.com','abc123','abcа','sql ','" OR *','a'*121):
            self.assertEqual(suggest(self.db,q),[])

    def test_missing_db(self):
        missing = self.db.with_name('missing.db')
        self.assertEqual(suggest(missing,'sql'),[])
        self.assertFalse(missing.exists())

    def test_ambiguous_large_prefix(self):
        with sqlite3.connect(self.db) as c:
            c.execute('INSERT INTO pages VALUES(?,?,?)',('x','',' '.join('abc'+chr(97+i//26)+chr(97+i%26) for i in range(65))))
        self.assertEqual(suggest(self.db,'abc'),[])

    def test_no_persistent_write(self):
        before=self.db.read_bytes()
        suggest(self.db,'акус')
        self.assertEqual(before,self.db.read_bytes())


if __name__ == '__main__':
    unittest.main()
