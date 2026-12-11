#!/usr/bin/env python3
"""Explicit human review of experimental school examples; no model training."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import zipfile
from prepare_gpu_cycle import BASE, MAX_BYTES, key, row

def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")).hexdigest()

def read_package(path):
    with zipfile.ZipFile(path) as z:
        def read(name):
            matches = [i for i in z.infolist() if i.filename == name]
            if len(matches) != 1 or matches[0].file_size > MAX_BYTES:
                raise ValueError("Invalid handoff member: " + name)
            return json.loads(z.read(matches[0]))
        manifest = read("manifest.json")
        replay, pending, conflicts = (read(n) for n in ("replay.json", "school_pending_review.json", "conflicts.json"))
    if manifest.get("schema") != 1 or manifest.get("base") != BASE or manifest.get("training_approved") is not False:
        raise ValueError("Unexpected handoff manifest")
    if not all(isinstance(x, list) for x in (replay, pending, conflicts)):
        raise ValueError("Invalid handoff lists")
    if len(replay) != manifest.get("replay_rows") or len(pending) != manifest.get("pending_review_rows") or len(conflicts) != manifest.get("conflict_rows"):
        raise ValueError("Manifest count mismatch")
    for item in replay + pending:
        if row(item["q"], item["a"], item["category"]) != item:
            raise ValueError("Noncanonical training row")
    questions = [key(x["q"]) for x in replay + pending]
    if len(set(questions)) != len(questions):
        raise ValueError("Duplicate training questions")
    return manifest, replay, pending, conflicts

FIELDS = ["id", "decision", "reason", "question", "answer"]
def display_text(text):
    # Prevent spreadsheet formula interpretation; review text is not reimported.
    return "'" + text if text.lstrip().startswith(("=", "+", "-", "@")) else text

def template(package, output):
    _, _, pending, _ = read_package(package)
    with output.open("x", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS, delimiter=";")
        writer.writeheader()
        for item in pending:
            writer.writerow({"id": digest(item), "decision": "", "reason": "",
                "question": display_text(item["q"]), "answer": display_text(item["a"])})
    return len(pending)

def decisions(path, pending):
    expected = {digest(item): item for item in pending}
    result = {}
    with path.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f, delimiter=";")
        if reader.fieldnames != FIELDS:
            raise ValueError("Unexpected review CSV columns")
        for r in reader:
            ident = r["id"]
            if ident not in expected or ident in result:
                raise ValueError("Unknown or duplicate review ID")
            item = expected[ident]
            if r["question"] != display_text(item["q"]) or r["answer"] != display_text(item["a"]):
                raise ValueError("Review text was changed; create a new candidate instead")
            decision = r["decision"].strip().lower()
            reason = r["reason"].strip()
            if decision not in ("approve", "reject") or len(reason) < 3 or len(reason) > 500:
                raise ValueError("Each row needs approve/reject and a short reason")
            result[ident] = {"decision": decision, "reason": reason}
    if set(result) != set(expected):
        raise ValueError("Review is incomplete")
    return result

def finalize(package, review, output):
    manifest, replay, pending, conflicts = read_package(package)
    reviewed = decisions(review, pending)
    approved = [x for x in pending if reviewed[digest(x)]["decision"] == "approve"]
    if not approved:
        raise ValueError("No new approved examples")
    # Historical rows with conflicts remain archived, but not in this training export.
    blocked = {key(x["existing"]["q"]) for x in conflicts}
    clean_replay = [x for x in replay if key(x["q"]) not in blocked]
    dataset = [{"prompt": [{"role":"user","content":x["q"]}],
                "completion":[{"role":"assistant","content":x["a"]}]} for x in clean_replay + approved]
    report = {"schema":1,"base":BASE,"source_adapter":manifest["source_adapter"],
        "source_manifest_digest":digest(manifest),"dataset_digest":digest(dataset),
        "replay_rows":len(clean_replay),"approved_new":len(approved),
        "rejected_new":len(pending)-len(approved),"excluded_conflicted_replay":len(replay)-len(clean_replay),
        "human_review_recorded":True,"independent_exam_passed":False,"deployment_approved":False,
        "decisions":reviewed}
    with zipfile.ZipFile(output, "x", zipfile.ZIP_DEFLATED) as z:
        z.writestr("reviewed-training.jsonl", "".join(json.dumps(x,ensure_ascii=False)+"\n" for x in dataset))
        z.writestr("review-manifest.json", json.dumps(report,ensure_ascii=False,indent=2))
    return report

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    t = sub.add_parser("template")
    t.add_argument("package", type=Path)
    t.add_argument("output", type=Path)
    f = sub.add_parser("finalize")
    f.add_argument("package", type=Path)
    f.add_argument("review", type=Path)
    f.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.command == "template":
        print("Кандидатов для проверки:", template(args.package, args.output))
        print("Заполните decision (approve/reject) и reason. Не редактируйте ID, вопрос и ответ.")
    else:
        report = finalize(args.package,args.review,args.output)
        print("Новых одобренных примеров:", report["approved_new"])
        print("Исторических примеров:", report["replay_rows"])
        print("Пакет создан. Экзамен и GPU-обучение ещё не выполнены.")

if __name__ == "__main__":
    main()
