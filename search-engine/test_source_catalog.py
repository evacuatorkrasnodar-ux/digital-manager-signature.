import copy
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from source_catalog import load_catalog
from launch_control import menu

class CatalogTests(unittest.TestCase):
    def test_reviewed_catalog_is_bounded_and_inactive(self):
        data=load_catalog()
        self.assertEqual(len(data["sources"]),1)
        source=data["sources"][0]
        self.assertEqual(source["status"],"pilot-only")
        self.assertEqual(len(source["pages"]),11)
        self.assertTrue(all(c["status"]=="review-required" for c in data["candidates"]))

    def test_unsafe_pages_and_missing_license_rejected(self):
        base=load_catalog()
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/"catalog.json"
            for bad in ("//other.example/page","/../page","/3/%2e%2e/page","/page?tracking=1"):
                data=copy.deepcopy(base)
                data["sources"][0]["pages"][-1]=bad
                path.write_text(json.dumps(data),encoding="utf-8")
                with self.assertRaises(ValueError):
                    load_catalog(path)
            data=copy.deepcopy(base)
            data["sources"][0]["pages"].remove("/3/license.html")
            path.write_text(json.dumps(data),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"license"):
                load_catalog(path)

    def test_menu_catalog_has_no_side_effects(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)/"snapshots"
            answers=iter(["6","0"])
            lines=[]
            with patch("launch_control.run") as run,patch("launch_control.publish") as publish:
                menu(engine=Path(d),root=root,ask=lambda _:next(answers),say=lines.append)
                run.assert_not_called()
                publish.assert_not_called()
            self.assertFalse(root.exists())
            self.assertTrue(any("python-docs" in line for line in lines))

if __name__=="__main__":
    unittest.main()
