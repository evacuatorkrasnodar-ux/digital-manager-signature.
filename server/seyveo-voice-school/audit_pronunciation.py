"""Read-only local speech audit. ASR proposes review candidates, never approves speech."""
import argparse
import gzip
import hashlib
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from difflib import SequenceMatcher
from datetime import datetime

from approved_voice import active_path, is_approved, APPROVED_SHA256

HERE = Path(__file__).resolve().parent
LIMIT = 15_000_000

def normalize(text):
    return " ".join(re.findall(r"[а-яa-z0-9]+", text.lower().replace("ё", "е")))

def catalog(manifest):
    h = manifest["hybrid"]
    return list(dict.fromkeys(h["hours"] + [p for p in h["minutes"] if p] +
        h["wholeHours"] + h["special"] + manifest["greetings"] + manifest["care"] +
        manifest["reactions"] + manifest.get("commands", [])))

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="small", choices=["tiny", "base", "small", "medium"])
    parser.add_argument("--limit", type=int, default=0, help="0 = all clips")
    args = parser.parse_args()
    if args.limit < 0:
        parser.error("--limit must be >= 0")
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    manifest = json.loads((HERE / "voice-cache-phrases.json").read_text(encoding="utf-8"))
    reference = active_path()
    if manifest["approvedSha256"] != APPROVED_SHA256 or not is_approved(reference):
        print("Approved reference unavailable. No clips modified.")
        return 2
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
    try:
        from faster_whisper import WhisperModel
        model = WhisperModel(args.model, device="cpu", compute_type="int8", local_files_only=True)
    except Exception as exc:
        print("Local Whisper unavailable. Install the existing SEYVEO transcription environment first.")
        print(str(exc)[:300])
        return 2
    folder = reference.parent / "voice-cache" / (manifest["version"] + "-" + APPROVED_SHA256)
    phrases = catalog(manifest)
    if args.limit:
        phrases = phrases[:args.limit]
    results = []
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    output = HERE / ("pronunciation-audit-" + stamp + ".json")
    def report(complete):
        data = {"schema": 1, "complete": complete, "checked": len(results),
            "total": len(phrases), "model": args.model,
            "limitations": ["ASR is a screening tool, not proof of correct stress, endings, voice quality or pronunciation.",
                "Digits and words can differ even when audio is correct; manually review flagged clips.",
                "No clips changed, no audio uploaded, no release approved."],
            "results": results}
        output.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    try:
        with tempfile.TemporaryDirectory(prefix="seyveo-speech-audit-") as tmp:
            wav = Path(tmp) / "clip.wav"
            for i, phrase in enumerate(phrases, 1):
                revision = manifest.get("clipRevisions", {}).get(phrase)
                key = phrase + "\n@revision:" + revision if revision else phrase
                filename = folder / (hashlib.sha256(key.encode("utf-8")).hexdigest() + ".wav.gz")
                row = {"expected": phrase, "file": filename.name}
                try:
                    with gzip.open(filename, "rb") as f:
                        data = f.read(LIMIT + 1)
                    if len(data) > LIMIT or data[:4] != b"RIFF" or data[8:12] != b"WAVE":
                        raise ValueError("Invalid WAV")
                    wav.write_bytes(data)
                    segments, _ = model.transcribe(str(wav), language="ru", beam_size=3,
                        condition_on_previous_text=False, vad_filter=False)
                    heard = " ".join(s.text.strip() for s in segments).strip()
                    a, b = normalize(phrase), normalize(heard)
                    row.update(transcript=heard,
                        similarity=round(SequenceMatcher(None, a, b).ratio(), 3),
                        status="asr-match" if a and a == b else "review")
                except Exception as exc:
                    row.update(status="unavailable", error=str(exc)[:200])
                results.append(row)
                print(f"[{i}/{len(phrases)}] {row['status']}: {phrase}", flush=True)
                if i % 10 == 0:
                    report(False)
    except KeyboardInterrupt:
        report(False)
        print("Interrupted. Partial report:", output)
        return 130
    report(True)
    print("ASR matching:", sum(r["status"] == "asr-match" for r in results))
    print("Review or unavailable:", sum(r["status"] != "asr-match" for r in results))
    print("Report:", output)
    return 0 if all(r["status"] == "asr-match" for r in results) else 1

if __name__ == "__main__":
    sys.exit(main())
