#!/usr/bin/env python3
"""Build a local, inspectable training handoff. No GPU, network or deployment."""
import argparse
import json
import os
from pathlib import Path
import tempfile
import unicodedata
import zipfile

BASE = "unsloth/Qwen3-4B-Instruct-2507-unsloth-bnb-4bit"
MAX_BYTES = 20_000_000

def key(text):
    return " ".join(unicodedata.normalize("NFKC", text).casefold().split())

def read_member(z, suffix):
    matches = [i for i in z.infolist() if i.filename.endswith(suffix) and not i.is_dir()]
    if len(matches) != 1 or matches[0].file_size > MAX_BYTES:
        raise ValueError("Missing, ambiguous or oversized archive member: " + suffix)
    return json.loads(z.read(matches[0]))

def row(q, a, category):
    if not isinstance(q, str) or not isinstance(a, str):
        raise ValueError("Question and answer must be strings")
    if not q.strip() or not a.strip() or len(q) > 4000 or len(a) > 8000:
        raise ValueError("Invalid training example length")
    return {"q": q.strip(), "a": a.strip(), "category": str(category)}

def load_prior(path):
    with zipfile.ZipFile(path) as z:
        config = read_member(z, "/SEYVEO_Pilot07_adapter/adapter_config.json")
        if config.get("base_model_name_or_path") != BASE or config.get("peft_type") != "LORA":
            raise ValueError("Unexpected Pilot07 base or adapter type")
        weights = [x for x in z.infolist() if x.filename.endswith("/SEYVEO_Pilot07_adapter/adapter_model.safetensors")]
        if len(weights) != 1 or weights[0].file_size < 1024:
            raise ValueError("Pilot07 adapter weights missing")
        old = read_member(z, "/report/train.json")
        exam = read_member(z, "/report/exam.json")
    if not isinstance(old, list) or not isinstance(exam, list):
        raise ValueError("Unexpected Pilot07 report schema")
    questions = set()
    for x in exam:
        q = x.get("q") if isinstance(x, dict) else x[1] if isinstance(x, list) and len(x) >= 2 else None
        if not isinstance(q, str) or not q.strip():
            raise ValueError("Invalid examination question")
        questions.add(key(q))
    return [row(x["q"], x["a"], x.get("category", "prior")) for x in old], questions, config

def load_school(path):
    if not path.is_file():
        return []
    if path.stat().st_size > MAX_BYTES:
        raise ValueError("School dataset too large for this stage")
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        x = json.loads(line)
        p, c = x["prompt"], x["completion"]
        if len(p) != 1 or len(c) != 1 or p[0]["role"] != "user" or c[0]["role"] != "assistant":
            raise ValueError("Unsupported school example")
        rows.append(row(p[0]["content"], c[0]["content"], "school_experimental"))
    return rows

def build(prior, exam, school):
    # Keep historical answers, never silently resolve conflicting new labels.
    seen = {}
    replay = []
    counts = {"prior_duplicates": 0, "prior_exam_overlap": 0, "school_duplicates": 0, "school_exam_overlap": 0, "school_conflicts": 0}
    conflicts = []
    for item in prior:
        k = key(item["q"])
        if k in exam:
            counts["prior_exam_overlap"] += 1
            continue
        if k in seen:
            counts["prior_duplicates"] += 1
            if key(seen[k]["a"]) != key(item["a"]):
                conflicts.append({"existing": seen[k], "candidate": item, "source": "prior"})
            continue
        seen[k] = item
        replay.append(item)
    pending = {}
    blocked = set()
    for item in school:
        k = key(item["q"])
        if k in exam:
            counts["school_exam_overlap"] += 1
            continue
        if k in blocked:
            counts["school_conflicts"] += 1
            continue
        other = seen.get(k) or pending.get(k)
        if other:
            if key(other["a"]) == key(item["a"]):
                counts["school_duplicates"] += 1
            else:
                counts["school_conflicts"] += 1
                conflicts.append({"existing": other, "candidate": item, "source": "school"})
                pending.pop(k, None)
                blocked.add(k)
            continue
        pending[k] = item
    # A conflict in old data must be reviewed too; neither answer is exported.
    prior_blocked = {key(x["existing"]["q"]) for x in conflicts if x["source"] == "prior"}
    replay = [x for x in replay if key(x["q"]) not in prior_blocked]
    pending = {k:v for k,v in pending.items() if k not in prior_blocked}
    return replay, list(pending.values()), conflicts, counts

def default_school():
    base = Path(os.environ.get("LOCALAPPDATA", str(Path.home() / "AppData/Local"))) if os.name == "nt" else Path.home() / ".local/state"
    return base / "SEYVEO" / "auto-school" / "experimental-sft.jsonl"

def prepare(prior_zip, school_path, output):
    old, exam, config = load_prior(prior_zip)
    new = load_school(school_path)
    replay, pending, conflicts, counts = build(old, exam, new)
    manifest = {"schema": 1, "base": BASE, "source_adapter": "Pilot07", "rank": config.get("r"),
        "prior_rows": len(old), "school_rows": len(new), "replay_rows": len(replay), "pending_review_rows": len(pending),
        "exam_questions": len(exam), "counts": counts, "conflict_rows": len(conflicts),
        "training_approved": False, "adapter_included": False, "exact_overlap_only": True}
    payload = {"replay.json": replay, "school_pending_review.json": pending, "conflicts.json": conflicts, "manifest.json": manifest}
    output.parent.mkdir(parents=True, exist_ok=True)
    if output.exists():
        raise FileExistsError("Output already exists; choose a different filename")
    with tempfile.NamedTemporaryFile(dir=output.parent, suffix=".zip", delete=False) as t:
        temp = Path(t.name)
    try:
        with zipfile.ZipFile(temp, "w", zipfile.ZIP_DEFLATED) as z:
            for name, value in payload.items():
                z.writestr(name, json.dumps(value, ensure_ascii=False, indent=2))
        # No overwriting an existing handoff.
        with output.open("xb") as dst, temp.open("rb") as src:
            import shutil
            shutil.copyfileobj(src, dst)
    finally:
        temp.unlink(missing_ok=True)
    return manifest

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--prior", type=Path, required=True, help="Full Pilot07 results archive")
    parser.add_argument("--school", type=Path, default=default_school())
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    result = prepare(args.prior, args.school, args.output)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    print("School candidates require review. No adapter training or deployment occurred.")

if __name__ == "__main__":
    main()
