"""V179: bounded ten-million-row sessions using the proven V173 importer."""
import json
import os
from pathlib import Path
import parquet_bulk_v173 as bulk

if __name__=="__main__":
    report={"version":"V179","ok":False,"errors":[],"design_changed":False,"production_changed":False}
    try:
        report["offline"]=bulk.selftest()
        bulk.RUN_LIMIT=10_000_000
        bulk.MAX_FILES=24
        base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"
        report["archive"]=bulk.import_run(base)
        a=report["archive"]
        report["ok"]=not a["error"] and (a["added"]>0 or a["target_reached"])
        report["partial_progress"]=bool(a["error"] and a["added"]>0)
    except Exception as exc:
        report["errors"].append(type(exc).__name__+": "+str(exc))
        import traceback
        traceback.print_exc()
    try:
        if os.name=="nt":
            import ctypes
            from ctypes import wintypes
            class Counters(ctypes.Structure):
                _fields_=[("cb",wintypes.DWORD),("PageFaultCount",wintypes.DWORD)]+[(k,ctypes.c_size_t) for k in ("PeakWorkingSetSize","WorkingSetSize","QuotaPeakPagedPoolUsage","QuotaPagedPoolUsage","QuotaPeakNonPagedPoolUsage","QuotaNonPagedPoolUsage","PagefileUsage","PeakPagefileUsage")]
            counters=Counters()
            counters.cb=ctypes.sizeof(counters)
            kernel=ctypes.WinDLL("kernel32",use_last_error=True)
            kernel.GetCurrentProcess.restype=wintypes.HANDLE
            fn=ctypes.WinDLL("psapi",use_last_error=True).GetProcessMemoryInfo
            fn.argtypes=[wintypes.HANDLE,ctypes.POINTER(Counters),wintypes.DWORD]
            fn.restype=wintypes.BOOL
            if fn(kernel.GetCurrentProcess(),ctypes.byref(counters),counters.cb):
                report["peak_process_working_set_bytes"]=counters.PeakWorkingSetSize
        else:
            import resource,sys
            report["peak_process_working_set_bytes"]=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*(1 if sys.platform=="darwin" else 1024)
    except Exception as exc:
        report["memory_measurement_error"]=str(exc)
    path=Path("SEYVEO_Browser_V179_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
