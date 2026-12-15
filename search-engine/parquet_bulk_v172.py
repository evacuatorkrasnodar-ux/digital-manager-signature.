"""V172: continue the proven Parquet importer using the pinned train split.
Same catalog, separate source checkpoint, no changes to browser or text policy.
"""
import json
import os
from pathlib import Path
import parquet_bulk_v171 as bulk

if __name__=="__main__":
    report={"version":"V172","ok":False,"errors":[],"design_changed":False,"production_changed":False}
    try:
        # Keep the original test-shard checkpoint and the same verified import logic.
        report["offline"]=bulk.selftest()
        bulk.SOURCE=bulk.SOURCE.replace("/test/","/train/")
        base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"
        report["archive"]=bulk.pilot(base)
        report["ok"]=report["archive"]["added"]>0 or report["archive"]["target_reached"]
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    path=Path("SEYVEO_Browser_V172_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
