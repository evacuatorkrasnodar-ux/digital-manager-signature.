import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from prepare_gpu_cycle import BASE, build, key, prepare, row

class HandoffTest(unittest.TestCase):
    def test_conflicts_and_exam_are_excluded(self):
        old = [row("Привет", "Привет!", "old"), row("Тест", "Ответ", "old")]
        new = [row(" привет ", "Привет!", "new"), row("Новый вопрос", "Один ответ", "new"),
               row("Новый вопрос", "Другой ответ", "new"), row("Другой вопрос", "Хорошо", "new")]
        replay, pending, conflicts, counts = build(old, {key("Тест")}, new)
        self.assertEqual(len(replay), 1)
        self.assertEqual(len(pending), 1)
        self.assertEqual(len(conflicts), 1)
        self.assertEqual(counts["prior_exam_overlap"], 1)
    def test_local_handoff_preserves_prior_and_never_approves(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            source, school, output = root/"prior.zip", root/"school.jsonl", root/"handoff.zip"
            with zipfile.ZipFile(source, "w") as z:
                z.writestr("P/SEYVEO_Pilot07_adapter/adapter_config.json", json.dumps({"base_model_name_or_path": BASE, "peft_type":"LORA","r":8}))
                z.writestr("P/SEYVEO_Pilot07_adapter/adapter_model.safetensors", b"0"*2048)
                z.writestr("P/report/train.json", json.dumps([{"q":"Привет","a":"Привет!","category":"old"}]))
                z.writestr("P/report/exam.json", json.dumps([["pilot07_natural","Экзамен","Ответ","exact"], {"q":"Другой экзамен"}]))
            school.write_text(json.dumps({"prompt":[{"role":"user","content":"Как дела?"}],"completion":[{"role":"assistant","content":"Хорошо!"}]}), encoding="utf-8")
            result = prepare(source, school, output)
            self.assertEqual(result["replay_rows"], 1)
            self.assertEqual(result["exam_questions"], 2)
            self.assertEqual(result["pending_review_rows"], 1)
            self.assertFalse(result["training_approved"])
            with zipfile.ZipFile(output) as z:
                self.assertEqual(set(z.namelist()), {"manifest.json","replay.json","conflicts.json","school_pending_review.json"})
            with self.assertRaises(FileExistsError):
                prepare(source, school, output)

if __name__ == "__main__":
    unittest.main()
