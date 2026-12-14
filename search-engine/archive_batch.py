"""V89: bounded batch builder; explicit reviewed WET inputs, separate index.
Never changes production database or approves school knowledge.
"""
import argparse
import hashlib
import json
from pathlib import Path
import tempfile
import zipfile
from common_crawl_import import stage
from index import build, search

def run_batch(archives, hosts, output, limit=1000, query=""):
    if not 1 <= len(archives) <= 2 or not 1 <= limit <= 1000:
        raise ValueError("1-2 WET files, at most 1000 staged records")
    output = Path(output)
    if output.exists():
        raise FileExistsError(output)
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        db = root/"seyveo-index.sqlite"
        total = 0
        counts = []
        for i, archive in enumerate(archives):
            if total == limit:
                break
            staged = root/f"stage-{i}.jsonl"
            n = stage(archive, staged, hosts, limit-total)
            counts.append({"file": Path(archive).name, "staged": n})
            total += n
            if n:
                build(str(db), staged)
        if not total:
            return {"status": "empty", "staged": 0, "archive_created": False}
        import sqlite3
        from contextlib import closing
        with closing(sqlite3.connect(db)) as conn:
            unique = conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
            check = conn.execute("PRAGMA integrity_check").fetchone()[0]
        if check != "ok" or not 0 < unique <= total:
            raise RuntimeError("index integrity failed")
        result = {"status": "candidate", "staged": total, "unique_pages": unique,
                  "integrity": check, "files": counts, "hosts": sorted(set(hosts)),
                  "sample_query": query, "sample_results": search(str(db),query,5) if query else [],
                  "db_sha256": hashlib.sha256(db.read_bytes()).hexdigest(),
                  "production_changed": False, "knowledge_approved": False}
        created = False
        try:
            with output.open("xb") as target:
                created = True
                with zipfile.ZipFile(target,"w",compression=zipfile.ZIP_DEFLATED) as z:
                    z.write(db,db.name)
                    z.writestr("report.json",json.dumps(result,ensure_ascii=False,indent=2))
        except Exception:
            if created:
                output.unlink(missing_ok=True)
            raise
        return {**result, "archive_created": True}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("archives",nargs="+")
    p.add_argument("--host",action="append",required=True)
    p.add_argument("--output",required=True)
    p.add_argument("--limit",type=int,default=1000)
    p.add_argument("--query",default="")
    p.add_argument("--rights-reviewed",action="store_true",required=True)
    a = p.parse_args()
    print(json.dumps(run_batch(a.archives,a.host,a.output,a.limit,a.query),ensure_ascii=False,indent=2))

if __name__ == "__main__":
    main()
