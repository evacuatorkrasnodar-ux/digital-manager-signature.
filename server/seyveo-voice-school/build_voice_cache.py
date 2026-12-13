"""Pre-generate only fixed phrases with the approved private voice.
Run explicitly on the owner's PC, not in CI. Resumes after interruption.
Audio never enters the repository. Standard-library gzip is lossless.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import wave
from io import BytesIO
from pathlib import Path

from approved_voice import active_path, is_approved, APPROVED_SHA256

HERE = Path(__file__).resolve().parent
LIMIT = 15_000_000


def unit(n, forms):
    return forms[2 if 11 <= n % 100 <= 14 else 0 if n % 10 == 1 else 1 if 2 <= n % 10 <= 4 else 2]


def clock_phrase(h, m, hybrid):
    if m == 0:
        return hybrid["wholeHours"][h]
    return hybrid["hours"][h][:-1] + " " + hybrid["minutes"][m]


def catalog(mode='hybrid'):
    manifest = json.loads((HERE / "voice-cache-phrases.json").read_text(encoding="utf-8"))
    if manifest["approvedSha256"] != APPROVED_SHA256:
        raise ValueError("Версия библиотеки не совпадает с утверждённым голосом.")
    hybrid = manifest["hybrid"]
    if mode == "music-fix":
        phrases = [p for p in manifest["commands"] if re.fullmatch(r"Громкость \d+ процент(?:а|ов)?\.|В твоей медиатеке \d+ аудиофайл(?:а|ов)?\.", p)]
    elif mode == "demo":
        phrases = [p for h, m in hybrid["demoTimes"] for p in (hybrid["hours"][h], hybrid["minutes"][m])]
        phrases += [clock_phrase(h, m, hybrid) for h, m in hybrid["demoWhole"]]
    else:
        phrases = ([clock_phrase(h, m, hybrid) for h in range(24) for m in range(60)] if mode == "full"
                   else hybrid["hours"] + [p for p in hybrid["minutes"] if p] + hybrid["wholeHours"] + hybrid["special"])
        phrases += manifest["greetings"] + manifest["care"] + manifest["reactions"]
    return manifest["version"], list(dict.fromkeys(phrases))


def filename(folder, phrase, revisions=None):
    revision = (revisions or {}).get(phrase)
    key = phrase + "\n@revision:" + revision if revision else phrase
    return folder / (hashlib.sha256(key.encode("utf-8")).hexdigest() + ".wav.gz")


def valid_wav(data):
    if not 44 <= len(data) <= LIMIT or data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        return False
    if int.from_bytes(data[4:8], "little") + 8 != len(data):
        return False
    try:
        with wave.open(BytesIO(data), "rb") as wav:
            return wav.getnframes() > 0 and wav.getsampwidth() == 2
    except (wave.Error, EOFError):
        return False


def ready_file(path):
    try:
        with gzip.open(path, "rb") as f:
            return valid_wav(f.read(LIMIT + 1))
    except (OSError, EOFError):
        return False


def store(path, data):
    if not valid_wav(data):
        raise ValueError("Некорректный WAV.")
    fd, tmp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    os.close(fd)
    try:
        with gzip.open(tmp, "wb", compresslevel=6) as out:
            out.write(data)
        os.replace(tmp, path)
    finally:
        Path(tmp).unlink(missing_ok=True)


def receive(proc):
    while True:
        line = proc.stdout.readline()
        if not line:
            raise RuntimeError("Голосовой движок завершился.")
        try:
            item = json.loads(line)
        except json.JSONDecodeError:
            continue
        if isinstance(item, dict):
            return item


def main():
    parser = argparse.ArgumentParser(description="SEYVEO Voice Cache — approved voice only")
    parser.add_argument("--status", action="store_true", help="Проверить библиотеку без запуска модели")
    parser.add_argument("--limit", type=int, default=0, help="Сгенерировать не более N недостающих фраз; 0 — все")
    parser.add_argument("--mode", choices=["demo", "hybrid", "full", "music-fix"], default="hybrid")
    args = parser.parse_args()
    if args.limit < 0:
        parser.error("--limit must be >= 0")
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    version, phrases = catalog(args.mode)
    revisions = json.loads((HERE / "voice-cache-phrases.json").read_text(encoding="utf-8")).get("clipRevisions", {})
    reference = active_path()
    folder = reference.parent / "voice-cache" / (version + "-" + APPROVED_SHA256)
    if not is_approved(reference):
        print("Сначала активируй утверждённый голос Сэйви (activate-approved-voice.cmd).")
        return 1
    if args.mode == "music-fix":
        live = folder
        folder = reference.parent / "voice-cache-review" / (version + "-" + APPROVED_SHA256)
        pending = [p for p in phrases if not ready_file(filename(live, p, revisions)) and not ready_file(filename(folder, p, revisions))]
        print(f"Недостающих исправленных фраз: {len(pending)}. Кандидаты только для проверки: {folder}", flush=True)
    else:
        pending = [p for p in phrases if not ready_file(filename(folder, p, revisions))]
    print(f"Готово: {len(phrases)-len(pending)} / {len(phrases)}", flush=True)
    if args.status or not pending:
        return 0
    if args.limit:
        pending = pending[:args.limit]
    folder.mkdir(parents=True, exist_ok=True)
    # One persistent worker; use only the verified approved reference.
    env = dict(os.environ, SEYVEO_APPROVED_VOICE_ONLY="1", PYTHONUTF8="1", PYTHONIOENCODING="utf-8")
    proc = subprocess.Popen([sys.executable, "-u", str(HERE / "voice_worker.py")],
                            stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            text=True, encoding="utf-8", env=env)
    try:
        first = receive(proc)
        if first.get("type") != "ready" or first.get("voice") != "approved":
            raise RuntimeError(first.get("error", "Утверждённый голос не загружен."))
        with tempfile.TemporaryDirectory(prefix="seyveo-voice-cache-") as tmp:
            output = Path(tmp) / "phrase.wav"
            for i, phrase in enumerate(pending, 1):
                target = filename(folder, phrase, revisions)
                if ready_file(target) or (args.mode == "music-fix" and ready_file(filename(live, phrase, revisions))):
                    continue
                if not is_approved(reference):
                    raise RuntimeError("Утверждённый голос изменился. Генерация остановлена.")
                output.unlink(missing_ok=True)
                proc.stdin.write(json.dumps({"id": i, "text": phrase, "output": str(output)}, ensure_ascii=True) + "\n")
                proc.stdin.flush()
                result = receive(proc)
                if result.get("type") != "result" or result.get("id") != i:
                    raise RuntimeError(result.get("error", "Ошибка генерации."))
                if not is_approved(reference):
                    raise RuntimeError("Утверждённый голос изменился.")
                store(target, output.read_bytes())
                print(f"[{i}/{len(pending)}] {phrase}", flush=True)
        return 0
    except KeyboardInterrupt:
        print("Остановлено. Готовые записи сохранены; повторный запуск продолжит работу.")
        return 130
    except (OSError, ValueError, RuntimeError) as error:
        print("Ошибка:", error, flush=True)
        return 1
    finally:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()


if __name__ == "__main__":
    raise SystemExit(main())
