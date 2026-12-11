import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from continue_gpu_cycle import compare, inspect
from prepare_gpu_cycle import BASE
from review_gpu_cycle import digest

class CycleTest(unittest.TestCase):
    def test_compare_does_not_count_manual_as_passed(self):
        before=[{"id":"a","passed":True},{"id":"b","passed":False},{"id":"c","passed":None}]
        after=[{"id":"a","passed":False},{"id":"b","passed":True},{"id":"c","passed":None}]
        r=compare(before,after)
        self.assertEqual(r["regressions"],["a"])
        self.assertEqual(r["improvements"],["b"])
        self.assertEqual(r["human_pending"],1)
        self.assertFalse(r["release_approved"])
    def test_review_binding_and_exam_leakage(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            prior,reviewed,exam=root/"prior.zip",root/"review.zip",root/"exam.json"
            with zipfile.ZipFile(prior,"w") as z:
                z.writestr("P/SEYVEO_Pilot07_adapter/adapter_config.json",json.dumps({"base_model_name_or_path":BASE,"peft_type":"LORA","r":8,"lora_alpha":16}))
                z.writestr("P/SEYVEO_Pilot07_adapter/adapter_model.safetensors",b"0"*2048)
                z.writestr("P/report/train.json",json.dumps([{"q":"Старый вопрос","a":"Старый ответ"}]))
                z.writestr("P/report/exam.json",json.dumps([{"q":"Старый экзамен"}]))
            rows=[{"prompt":[{"role":"user","content":q}],"completion":[{"role":"assistant","content":a}]}
                for q,a in [("Старый вопрос","Старый ответ"),("Привет","Привет!")]]
            ident=digest({"q":"Привет","a":"Привет!","category":"school_experimental"})
            manifest={"schema":1,"base":BASE,"source_adapter":"Pilot07","human_review_recorded":True,
                "dataset_digest":digest(rows),"replay_rows":1,"approved_new":1,"decisions":{ident:{"decision":"approve","reason":"Проверено"}}}
            with zipfile.ZipFile(reviewed,"w") as z:
                z.writestr("review-manifest.json",json.dumps(manifest))
                z.writestr("reviewed-training.jsonl","\n".join(json.dumps(x) for x in rows))
            cases=[{"id":"1","question":"Сколько будет два плюс два?","expected":"4","topic":"math","grading":"exact"},
                {"id":"2","question":"Как понять собеседника?","expected":"Смысл","topic":"chat","grading":"human"}]
            data={"schema":1,"dataset_digest":digest(rows),"cases":cases}
            exam.write_text(json.dumps(data),encoding="utf-8")
            self.assertEqual(len(inspect(prior,reviewed,exam)[0]),2)
            cases[0]["question"]="Привет"
            exam.write_text(json.dumps(data),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"overlap"):
                inspect(prior,reviewed,exam)
if __name__=="__main__":
    unittest.main()
