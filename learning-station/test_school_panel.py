import tempfile
from pathlib import Path
import unittest
from school_panel import build_command,cycle_paths

class PanelTest(unittest.TestCase):
    def test_local_school_and_no_automatic_training(self):
        self.assertIn("--progress",build_command("progress"))
        self.assertIn("--batches=12",build_command("long"))
        with tempfile.TemporaryDirectory() as d:
            folder=Path(d);prior=folder/"results with spaces.zip"
            check=build_command("check",folder,prior)
            self.assertNotIn("--train",check)
            train=build_command("train",folder,prior)
            self.assertIn("--train",train)
            self.assertIn(str(prior),train)
            self.assertIn(str(cycle_paths(folder)["run"]),train)
            self.assertNotIn("--train",build_command("prepare",folder,prior))
    def test_missing_inputs_are_blocked(self):
        with self.assertRaises(ValueError):build_command("prepare")
        with self.assertRaises(ValueError):build_command("train",Path("."))
        with self.assertRaises(ValueError):build_command("check",Path("."))
if __name__=="__main__":
    unittest.main()
