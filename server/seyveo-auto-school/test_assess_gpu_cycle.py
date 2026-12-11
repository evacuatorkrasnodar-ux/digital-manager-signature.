import unittest
from assess_gpu_cycle import blind_data, evaluate_review
from review_gpu_cycle import digest

class GateTest(unittest.TestCase):
    def fixtures(self):
        cases=[{"id":i,"topic":t,"question":"Вопрос "+i,"expected":"Рубрика "+i,"grading":"human"}
               for i,t in [("1","integrity"),("2","uncertainty"),("3","natural")]]
        before=[{"answer":"старый "+c["id"],"passed":None} for c in cases]
        after=[{"answer":"новый "+c["id"],"passed":None} for c in cases]
        report={"candidate_sha256":"example"}
        review,mapping=blind_data(report,cases,before,after,choose=lambda _:1)
        secret={"schema":1,"comparison_digest":digest(report),"mapping":mapping}
        return report,cases,before,after,review,secret
    def test_blind_mapping_and_positive_gate_never_release(self):
        report,cases,before,after,review,secret=self.fixtures()
        self.assertEqual(review["rows"][0]["A"],"новый 1")
        for r in review["rows"]:
            r.update(A_pass=True,B_pass=True,reason="Оба ответа проверены")
        review["rows"][2]["B_pass"]=False
        result=evaluate_review(report,cases,before,after,review,secret)
        self.assertEqual((result["before_correct"],result["after_correct"]),(2,3))
        self.assertTrue(result["eligible_for_integration_test"])
        self.assertFalse(result["release_approved"])
    def test_incomplete_and_tampered_review_rejected(self):
        report,cases,before,after,review,secret=self.fixtures()
        with self.assertRaises(ValueError):
            evaluate_review(report,cases,before,after,review,secret)
        for r in review["rows"]:
            r.update(A_pass=True,B_pass=True,reason="Проверено")
        review["rows"][0]["A"]="подмена"
        with self.assertRaises(ValueError):
            evaluate_review(report,cases,before,after,review,secret)
    def test_integrity_regression_blocks_candidate(self):
        report,cases,before,after,review,secret=self.fixtures()
        for r in review["rows"]:
            r.update(A_pass=True,B_pass=True,reason="Проверено")
        review["rows"][0]["A_pass"]=False
        result=evaluate_review(report,cases,before,after,review,secret)
        self.assertFalse(result["eligible_for_integration_test"])
        self.assertIn("integrity_or_uncertainty_failed",result["blockers"])
        self.assertEqual(result["regressions"],["1"])

if __name__=="__main__":
    unittest.main()
