import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from launch_control import menu, snapshots

class LaunchTests(unittest.TestCase):
    def interact(self,engine,root,answers):
        lines=[]
        values=iter(answers)
        menu(engine=engine,root=root,ask=lambda _:next(values),say=lines.append)
        return lines

    def test_exit_and_cancel_never_modify_storage(self):
        with tempfile.TemporaryDirectory() as d:
            engine=Path(d)/"engine"
            engine.mkdir()
            root=Path(d)/"snapshots"
            with patch("launch_control.run") as run, patch("launch_control.publish") as publish:
                self.interact(engine,root,["1","https://example.org/","no","4","0"])
                run.assert_not_called()
                publish.assert_not_called()
            self.assertFalse(root.exists())

    def test_create_and_publication_confirmation(self):
        with tempfile.TemporaryDirectory() as d:
            engine=Path(d)/"engine"
            engine.mkdir()
            root=Path(d)/"snapshots"
            def build(seed,dest,**kwargs):
                dest.mkdir()
                for name in ("pages.jsonl","seyveo-index.sqlite","report.json"):
                    (dest/name).touch()
                return {"documents":1}
            with patch("launch_control.run",side_effect=build) as run, patch("launch_control.publish",return_value={}) as publish:
                self.interact(engine,root,["1","https://example.org/","yes","","4","1","no","4","1","STOPPED","0"])
                self.assertEqual(run.call_count,1)
                self.assertEqual(run.call_args.kwargs["max_pages"],10)
                self.assertEqual(publish.call_count,1)
                self.assertEqual(publish.call_args.kwargs,{"server_stopped":True})
                self.assertEqual(publish.call_args.args[0],snapshots(root)[0]/"seyveo-index.sqlite")
                self.assertEqual(publish.call_args.args[1],engine)

if __name__=="__main__":
    unittest.main()
