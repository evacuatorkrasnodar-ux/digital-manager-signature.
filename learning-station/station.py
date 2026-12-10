"""SEYVEO Learning Station: persistent, resumable local job scheduler.
This orchestrates approved jobs; it does not silently fine-tune model weights.
"""
import argparse, ctypes, json, os, sqlite3, subprocess, sys, time
from urllib.parse import urlsplit
from pathlib import Path
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[1]
HOME = Path(__file__).resolve().parent
DB = HOME / "station.sqlite"
LOG = HOME / "station.log"
def now(): return datetime.now(timezone.utc).isoformat()
def log(message):
    line=f"{now()} {message}"
    print(line, flush=True)
    with LOG.open("a",encoding="utf-8") as f: f.write(line+"\n")
def connect():
    c=sqlite3.connect(DB,timeout=30)
    c.execute("PRAGMA journal_mode=WAL")
    c.execute("""CREATE TABLE IF NOT EXISTS jobs(
      id INTEGER PRIMARY KEY, kind TEXT NOT NULL, payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued', attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, last_error TEXT)""")
    c.execute("""CREATE TABLE IF NOT EXISTS state(key TEXT PRIMARY KEY,value TEXT NOT NULL)""")
    c.execute("""CREATE TABLE IF NOT EXISTS sites(seed TEXT PRIMARY KEY,max_pages INTEGER NOT NULL,interval_seconds INTEGER NOT NULL,next_run REAL NOT NULL,enabled INTEGER NOT NULL DEFAULT 1)""")
    c.commit(); return c
def add_site(seed,max_pages,interval_seconds):
    u=urlsplit(seed)
    if u.scheme!="https" or not u.hostname or u.username or u.password or u.query or u.fragment:
        raise ValueError("Provide a clean authorized HTTPS site URL")
    pages=max(1,min(int(max_pages),10))
    interval=max(3600,int(interval_seconds))
    c=connect()
    c.execute("INSERT OR REPLACE INTO sites(seed,max_pages,interval_seconds,next_run,enabled) VALUES(?,?,?,?,1)",
              (seed,pages,interval,time.time()))
    c.commit(); c.close()
    log(f"site scheduled: {seed}; pages={pages}; interval={interval}s")
def schedule_due(c):
    due=c.execute("SELECT seed,max_pages,interval_seconds FROM sites WHERE enabled=1 AND next_run<=?",(time.time(),)).fetchall()
    for seed,pages,interval in due:
        active=False
        for (payload,) in c.execute("SELECT payload FROM jobs WHERE kind IN ('refresh_index','research_site') AND status IN ('queued','retry','running')"):
            try:
                if json.loads(payload).get("seed")==seed: active=True; break
            except Exception: pass
        if not active:
            c.execute("INSERT INTO jobs(kind,payload,created_at,updated_at) VALUES(?,?,?,?)",
                      ("research_site",json.dumps({"seed":seed,"max_pages":pages}),now(),now()))
            log(f"scheduled refresh: {seed}")
        c.execute("UPDATE sites SET next_run=? WHERE seed=?",(time.time()+interval,seed))
    c.commit()
def set_site_state(seed,enabled,remove=False):
    c=connect()
    if remove:
        c.execute("DELETE FROM sites WHERE seed=?",(seed,))
        c.execute("UPDATE jobs SET status='cancelled',updated_at=? WHERE kind IN ('refresh_index','research_site') AND status IN ('queued','retry') AND json_extract(payload,'$.seed')=?",(now(),seed))
    else:
        c.execute("UPDATE sites SET enabled=?,next_run=? WHERE seed=?",(1 if enabled else 0,time.time() if enabled else 0,seed))
    changed=c.total_changes
    c.commit(); c.close()
    log(f"site {'removed' if remove else ('resumed' if enabled else 'paused')}: {seed}; changes={changed}")
def keep_awake(enable):
    if os.name!="nt": return
    flags=0x80000000 | (0x00000001 if enable else 0)
    ctypes.windll.kernel32.SetThreadExecutionState(flags)
def enqueue(kind,payload):
    if kind not in {"refresh_index","research_site","prepare_dataset"}: raise ValueError("Unsupported job kind")
    c=connect()
    cur=c.execute("INSERT INTO jobs(kind,payload,created_at,updated_at) VALUES(?,?,?,?)",
                  (kind,json.dumps(payload,ensure_ascii=False),now(),now()))
    c.commit(); log(f"queued job {cur.lastrowid}: {kind}")
def run_job(kind,payload):
    if kind=="refresh_index":
        seed=payload.get("seed","")
        if not isinstance(seed,str) or not seed.startswith("https://"): raise ValueError("Authorized HTTPS seed required")
        pages=max(1,min(int(payload.get("max_pages",5)),10))
        cmd=[sys.executable,str(ROOT/"search-engine"/"refresh.py"),seed,
             "--db",str(ROOT/"search-engine"/"seyveo-index.sqlite"),
             "--max-pages",str(pages),"--once"]
        subprocess.run(cmd,cwd=ROOT,check=True,timeout=1800)
    elif kind=="research_site":
        seed=payload.get("seed","")
        u=urlsplit(seed)
        if u.scheme!="https" or not u.hostname: raise ValueError("Authorized HTTPS seed required")
        cmd=[sys.executable,str(HOME/"research_pipeline.py"),seed,"--max-pages",str(max(1,min(int(payload.get("max_pages",5)),10))),"--delay","5"]
        subprocess.run(cmd,cwd=ROOT,check=True,timeout=1800)
    elif kind=="prepare_dataset":
        # Export only examples explicitly marked approved=true by a human.
        source=Path(payload.get("source",HOME/"approved_examples.jsonl"))
        if not source.is_absolute(): source=(ROOT/source).resolve()
        target=HOME/"approved-training.jsonl"
        count=0
        with source.open(encoding="utf-8") as inp, target.open("w",encoding="utf-8") as out:
            for line in inp:
                try: item=json.loads(line)
                except json.JSONDecodeError: continue
                if item.get("approved") is True and isinstance(item.get("prompt"),str) and isinstance(item.get("response"),str):
                    out.write(json.dumps({"prompt":item["prompt"][:4000],"response":item["response"][:8000]},ensure_ascii=False)+"\n")
                    count+=1
        log(f"prepared {count} human-approved examples; no model weights changed")
def worker(keep_awake_enabled=False, idle_seconds=60):
    c=connect()
    if keep_awake_enabled: keep_awake(True)
    log("station started")
    try:
        while True:
            schedule_due(c)
            row=c.execute("SELECT id,kind,payload,attempts FROM jobs WHERE status IN ('queued','retry') ORDER BY id LIMIT 1").fetchone()
            if not row:
                c.execute("INSERT OR REPLACE INTO state VALUES('heartbeat',?)",(now(),)); c.commit()
                time.sleep(max(10,idle_seconds)); continue
            jid,kind,raw,attempts=row
            c.execute("UPDATE jobs SET status='running',attempts=attempts+1,updated_at=? WHERE id=?",(now(),jid)); c.commit()
            try:
                run_job(kind,json.loads(raw))
                c.execute("UPDATE jobs SET status='done',updated_at=?,last_error=NULL WHERE id=?",(now(),jid))
                log(f"job {jid} completed")
            except Exception as e:
                status='retry' if attempts<2 else 'failed'
                c.execute("UPDATE jobs SET status=?,updated_at=?,last_error=? WHERE id=?",(status,now(),str(e)[:1000],jid))
                log(f"job {jid} {status}: {type(e).__name__}: {e}")
            c.execute("INSERT OR REPLACE INTO state VALUES('heartbeat',?)",(now(),)); c.commit()
            time.sleep(2)
    except KeyboardInterrupt:
        log("stop requested; current job completed or interrupted")
    finally:
        if keep_awake_enabled: keep_awake(False)
        c.close()
def status():
    c=connect()
    for row in c.execute("SELECT status,COUNT(*) FROM jobs GROUP BY status"): print(f"{row[0]}: {row[1]}")
    for seed,pages,interval,enabled in c.execute("SELECT seed,max_pages,interval_seconds,enabled FROM sites"): print(f"site: {seed} | pages={pages} | interval={interval}s | enabled={enabled}")
    row=c.execute("SELECT value FROM state WHERE key='heartbeat'").fetchone()
    print("last heartbeat:",row[0] if row else "not yet started")
    c.close()
def main():
    p=argparse.ArgumentParser(description=__doc__)
    sub=p.add_subparsers(dest="cmd",required=True)
    q=sub.add_parser("run"); q.add_argument("--keep-awake",action="store_true"); q.add_argument("--idle-seconds",type=int,default=60)
    q=sub.add_parser("status")
    q=sub.add_parser("enqueue-refresh"); q.add_argument("seed"); q.add_argument("--max-pages",type=int,default=5)
    q=sub.add_parser("add-site"); q.add_argument("seed"); q.add_argument("--max-pages",type=int,default=5); q.add_argument("--interval-hours",type=int,default=24)
    q=sub.add_parser("pause-site"); q.add_argument("seed")
    q=sub.add_parser("resume-site"); q.add_argument("seed")
    q=sub.add_parser("remove-site"); q.add_argument("seed")
    q=sub.add_parser("review-queue")
    q=sub.add_parser("approve-candidate"); q.add_argument("candidate_id",type=int)
    q=sub.add_parser("enqueue-dataset"); q.add_argument("--source",default=str(HOME/"approved_examples.jsonl"))
    a=p.parse_args()
    if a.cmd=="run": worker(a.keep_awake,a.idle_seconds)
    elif a.cmd=="status": status()
    elif a.cmd=="enqueue-refresh": enqueue("research_site",{"seed":a.seed,"max_pages":a.max_pages})
    elif a.cmd=="add-site": add_site(a.seed,a.max_pages,a.interval_hours*3600)
    elif a.cmd=="pause-site": set_site_state(a.seed,False)
    elif a.cmd=="resume-site": set_site_state(a.seed,True)
    elif a.cmd=="remove-site": set_site_state(a.seed,False,True)
    elif a.cmd=="review-queue":
        c=sqlite3.connect(HOME/"knowledge.sqlite")
        for row in c.execute("SELECT id,title,url,excerpt FROM candidates WHERE status='pending_review' ORDER BY id LIMIT 30"):
            print(json.dumps({"id":row[0],"title":row[1],"url":row[2],"excerpt":row[3]},ensure_ascii=False))
        c.close()
    elif a.cmd=="approve-candidate":
        c=sqlite3.connect(HOME/"knowledge.sqlite")
        cur=c.execute("UPDATE candidates SET status='approved' WHERE id=? AND status='pending_review'",(a.candidate_id,))
        c.commit(); print("approved" if cur.rowcount else "not found or already reviewed"); c.close()
    elif a.cmd=="enqueue-dataset": enqueue("prepare_dataset",{"source":a.source})
if __name__=="__main__": main()
