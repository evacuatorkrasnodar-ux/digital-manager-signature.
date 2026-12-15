"""V169: bounded expansion of the existing archive; no crawling or AI."""
import json
import os
from pathlib import Path
import fineweb_catalog as catalog
import wiki_text_catalog as wiki
import wiki_text_pilot as old_wiki

if __name__=="__main__":
    report={"version":"V169","ok":False,"errors":[],"design_changed":False,
            "production_changed":False}
    base=Path(os.environ.get("LOCALAPPDATA") or str(Path.home()/".local"/"share"))/"SEYVEO"/"CommonCrawlPilot"
    try:
        report["offline"]=catalog.selftest()
        report["offline"]["wiki_previous"]=old_wiki.selftest()
        report["offline"]["wiki_catalog"]=wiki.selftest()
        # Prioritize actual searchable text, then expand the address catalog.
        report["wiki_text"]=wiki.pilot(base)
        failed=any("error" in a for a in report["wiki_text"]["attempts"])
        if not failed:
            report["archive"]=catalog.pilot(base,target=100000,batch=100,
                max_requests=80,max_bytes=64*1024*1024,max_offset=200000)
            # V167 reads this same local metadata index; text staging is separate.
            report["archive"]["available_to_v167_local_archive"]=True
        else:
            report["archive"]={"deferred":True,"reason":"Text service request failed; avoid additional requests this run"}
        report["ok"]=report["wiki_text"]["added"]>0 or report["archive"].get("added",0)>0 or (
            report["wiki_text"]["target_reached"] and report["archive"].get("target_reached",False))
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
    path=Path("SEYVEO_Browser_V169_audit.json")
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Report: "+str(path.resolve()))
    raise SystemExit(0 if report["ok"] else 1)
