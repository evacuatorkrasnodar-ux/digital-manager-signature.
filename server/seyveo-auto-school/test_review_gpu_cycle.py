import csv
import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from prepare_gpu_cycle import BASE
from review_gpu_cycle import template, finalize

class ReviewTest(unittest.TestCase):
    def test_explicit_review_and_conflict_exclusion(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            source, review, output=root/"input.zip", root/"review.csv", root/"reviewed.zip"
            replay=[{"q":"Старый вопрос","a":"Старый ответ","category":"old"}]
            pending=[{"q":"Новый вопрос","a":"Новый ответ","category":"school"}]
            conflicts=[{"existing":replay[0],"candidate":dict(replay[0],a="Другой ответ"),"source":"school"}]
            manifest={"schema":1,"base":BASE,"source_adapter":"Pilot07","training_approved":False,"replay_rows":1,"pending_review_rows":1,"conflict_rows":1}
            with zipfile.ZipFile(source,"w") as z:
                for name,value in [("manifest.json",manifest),("replay.json",replay),("school_pending_review.json",pending),("conflicts.json",conflicts)]:
                    z.writestr(name,json.dumps(value))
            self.assertEqual(template(source,review),1)
            with self.assertRaises(ValueError):
                finalize(source,review,output)
            with review.open(encoding="utf-8-sig",newline="") as f:
                reader=csv.DictReader(f,delimiter=";")
                rows=list(reader)
                fields=reader.fieldnames
            rows[0]["decision"]="approve"
            rows[0]["reason"]="Смысл и ответ проверены"
            with review.open("w",encoding="utf-8-sig",newline="") as f:
                writer=csv.DictWriter(f,fieldnames=fields,delimiter=";")
                writer.writeheader()
                writer.writerows(rows)
            result=finalize(source,review,output)
            self.assertEqual(result["approved_new"],1)
            self.assertEqual(result["replay_rows"],0)
            self.assertFalse(result["deployment_approved"])
            with zipfile.ZipFile(output) as z:
                line=json.loads(z.read("reviewed-training.jsonl"))
                self.assertEqual(line["prompt"][0]["content"],"Новый вопрос")
            with self.assertRaises(FileExistsError):
                finalize(source,review,output)

if __name__=="__main__":
    unittest.main()
