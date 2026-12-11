import unittest
from make_holdout import build_exam
from prepare_gpu_cycle import key

class HoldoutTest(unittest.TestCase):
    def test_seed_and_exact_exclusion(self):
        first=build_exam([],12)
        self.assertEqual(first,build_exam([],12))
        self.assertGreaterEqual(len(first),50)
        self.assertEqual(len({key(x["question"]) for x in first}),len(first))
        train=[{"prompt":[{"role":"user","content":first[0]["question"]}],"completion":[{"role":"assistant","content":"Ответ"}]}]
        second=build_exam(train,12)
        self.assertNotIn(key(first[0]["question"]),{key(x["question"]) for x in second})
        self.assertTrue(any(x["grading"]=="exact" for x in second))
        self.assertTrue(any(x["grading"]=="human" for x in second))
if __name__=="__main__":
    unittest.main()
