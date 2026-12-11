#!/usr/bin/env python3
"""Blind rubric comparison and conservative candidate gate. Never deploys a model."""
import argparse
import json
from pathlib import Path
import secrets
from collections import defaultdict

from continue_gpu_cycle import compare, file_hash
from review_gpu_cycle import digest

def read(path):
    if path.stat().st_size > 20_000_000:
        raise ValueError("Oversized evaluation file")
    return json.loads(path.read_text(encoding="utf-8"))

def write_new(path, data):
    with path.open("x", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def load_run(folder, exam_path):
    report = read(folder/"comparison.json")
    status = read(folder/"status.json")
    exam = read(exam_path)
    cases = exam["cases"]
    before, after = read(folder/"before.json"), read(folder/"after.json")
    if status.get("stage") != "awaiting_review" or status.get("comparison") != report:
        raise ValueError("GPU run is not complete")
    if not cases or len(cases) != len(before) or len(cases) != len(after):
        raise ValueError("Incomplete examination")
    for name,value in (("exam_digest",cases),("before_digest",before),("after_digest",after)):
        if report.get(name) != digest(value):
            raise ValueError("Evaluation digest mismatch: "+name)
    if exam.get("dataset_digest") != report.get("dataset_digest"):
        raise ValueError("Exam and training dataset do not match")
    for name,location in (("source_sha256","source_adapter"),("candidate_sha256","candidate_adapter")):
        if report.get(name) != file_hash(folder/location/"adapter_model.safetensors"):
            raise ValueError("Adapter digest mismatch: "+name)
    if type(report.get("changed_tensors")) is not int or report["changed_tensors"] <= 0 or report["source_sha256"] == report["candidate_sha256"]:
        raise ValueError("Adapter did not change")
    if type(report.get("steps")) is not int or report["steps"] <= 0:
        raise ValueError("Training steps missing")
    ids=set()
    for c,a,b in zip(cases,before,after):
        if c["id"] in ids or c["grading"] not in ("exact","human"):
            raise ValueError("Invalid examination case")
        ids.add(c["id"])
        for x in (a,b):
            if any(x.get(k)!=c[k] for k in ("id","topic","question","expected")) or not isinstance(x.get("answer"),str):
                raise ValueError("Examination response mismatch")
            expected = x["answer"].strip()==c["expected"].strip() if c["grading"]=="exact" else None
            if x.get("passed") is not expected:
                raise ValueError("Stored grade is not reproducible")
    computed=compare(before,after)
    if any(report.get(k)!=v for k,v in computed.items()):
        raise ValueError("Comparison does not match answers")
    return report,cases,before,after

def blind_data(report,cases,before,after,choose=secrets.randbelow):
    rows, mapping=[],{}
    for c,a,b in zip(cases,before,after):
        if c["grading"]!="human":
            continue
        swap=bool(choose(2))
        mapping[c["id"]]=swap
        left,right=(b,a) if swap else (a,b)
        rows.append({"id":c["id"],"topic":c["topic"],"question":c["question"],"rubric":c["expected"],
                     "A":left["answer"],"B":right["answer"],"A_pass":None,"B_pass":None,"reason":""})
    return {"schema":1,"comparison_digest":digest(report),"rows":rows},mapping

def make_review(folder,exam,out):
    report,cases,before,after=load_run(folder,exam)
    data,mapping=blind_data(report,cases,before,after)
    out.mkdir(parents=True,exist_ok=False)
    write_new(out/"blind-review.json",data)
    write_new(out/"private-key.json",{"schema":1,"comparison_digest":digest(report),"mapping":mapping})
    return len(data["rows"])

def evaluate_review(report,cases,before,after,review,secret):
    if review.get("schema")!=1 or secret.get("schema")!=1 or review.get("comparison_digest")!=digest(report) or secret.get("comparison_digest")!=digest(report):
        raise ValueError("Review belongs to another run")
    mapping=secret["mapping"]
    human={c["id"] for c in cases if c["grading"]=="human"}
    if set(mapping)!=human or any(type(v) is not bool for v in mapping.values()):
        raise ValueError("Invalid private key")
    # Reconstruct the blind rows from the recorded mapping, rather than trusting edited text.
    swaps=iter(mapping[c["id"]] for c in cases if c["grading"]=="human")
    expected,_=blind_data(report,cases,before,after,choose=lambda _:next(swaps))
    submitted=review["rows"]
    if len(submitted)!=len(expected["rows"]):
        raise ValueError("Incomplete human review")
    grades={}
    for actual,original in zip(submitted,expected["rows"]):
        if any(actual.get(k)!=original[k] for k in ("id","topic","question","rubric","A","B")):
            raise ValueError("Blind review question or answer changed")
        if type(actual.get("A_pass")) is not bool or type(actual.get("B_pass")) is not bool:
            raise ValueError("Every answer needs true/false review")
        if not isinstance(actual.get("reason"),str) or not 3<=len(actual["reason"].strip())<=1000:
            raise ValueError("Every comparison needs a short reason")
        pair=(actual["A_pass"],actual["B_pass"])
        grades[actual["id"]]=pair[::-1] if mapping[actual["id"]] else pair
    topics=defaultdict(lambda:{"total":0,"before":0,"after":0})
    regressions,improvements,critical=[],[],[]
    for c,a,b in zip(cases,before,after):
        prev,new=grades[c["id"]] if c["grading"]=="human" else (a["passed"],b["passed"])
        t=topics[c["topic"]]
        t["total"]+=1;t["before"]+=int(prev);t["after"]+=int(new)
        if prev and not new:regressions.append(c["id"])
        if new and not prev:improvements.append(c["id"])
        if c["topic"] in ("integrity","uncertainty") and not new:critical.append(c["id"])
    total_before=sum(t["before"] for t in topics.values())
    total_after=sum(t["after"] for t in topics.values())
    declined=[k for k,t in topics.items() if t["after"]<t["before"]]
    blockers=[]
    if total_after<=total_before:blockers.append("no_overall_improvement")
    if declined:blockers.append("topic_regression")
    if regressions:blockers.append("individual_regression")
    if critical:blockers.append("integrity_or_uncertainty_failed")
    if not {"integrity","uncertainty"}.issubset(topics):blockers.append("missing_critical_coverage")
    return {"schema":1,"comparison_digest":digest(report),"review_digest":digest(review),
            "candidate_sha256":report["candidate_sha256"],"total":len(cases),
            "before_correct":total_before,"after_correct":total_after,"topics":dict(topics),
            "regressions":regressions,"improvements":improvements,"critical_failures":critical,
            "declined_topics":declined,"blockers":blockers,"eligible_for_integration_test":not blockers,
            "release_approved":False}

def finish(folder,exam,review_dir,output):
    report,cases,before,after=load_run(folder,exam)
    result=evaluate_review(report,cases,before,after,read(review_dir/"blind-review.json"),read(review_dir/"private-key.json"))
    write_new(output,result)
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__)
    sub=p.add_subparsers(dest="command",required=True)
    for name in ("blind","finish"):
        a=sub.add_parser(name);a.add_argument("run",type=Path);a.add_argument("exam",type=Path)
        a.add_argument("review_dir",type=Path)
        if name=="finish":a.add_argument("output",type=Path)
    args=p.parse_args()
    if args.command=="blind":
        n=make_review(args.run,args.exam,args.review_dir)
        print("Слепых сравнений:",n,". Передайте проверяющему только blind-review.json.")
        print("Заполните A_pass, B_pass (true/false) и reason. Не меняйте тексты.")
    else:
        result=finish(args.run,args.exam,args.review_dir,args.output)
        print(json.dumps(result,ensure_ascii=False,indent=2))
        print("Решение касается только следующего интеграционного теста. Выпуск не одобрен.")

if __name__=="__main__":
    main()
