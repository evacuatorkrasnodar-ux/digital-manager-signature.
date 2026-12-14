"""V117: explicit OFFLINE publication or rollback of a trusted local index.

Stop the local server and all index writers first. This tool cannot verify
that they are stopped. It never runs automatically or accepts network input.
"""
import argparse
import json
import os
import shutil
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

NAME = "seyveo-index.sqlite"

def standalone(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError("Expected a regular local database file")
    for suffix in ("-wal", "-shm", "-journal"):
        sidecar = Path(str(path) + suffix)
        if sidecar.exists() or sidecar.is_symlink():
            raise ValueError("SQLite sidecar present; stop all writers first")

def verify(path):
    standalone(path)
    with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as conn:
        schema = conn.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='pages'").fetchone()
        if not schema or "using fts5(" not in schema[0].lower():
            raise ValueError("Not a SEYVEO FTS5 index")
        if conn.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise ValueError("SQLite integrity check failed")
        count = conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
        if not count or conn.execute("SELECT COUNT(*) FROM page_meta").fetchone()[0] != count:
            raise ValueError("Empty index or metadata count mismatch")
        if conn.execute("SELECT COUNT(*) FROM pages p JOIN page_meta m ON p.url=m.url AND p.rowid=m.page_rowid").fetchone()[0] != count:
            raise ValueError("Index metadata mismatch")
        for (url,) in conn.execute("SELECT url FROM pages"):
            p = urlsplit(url)
            if p.scheme != "https" or not p.hostname or p.username or p.password:
                raise ValueError("Invalid source URL")
    return count

def durable_copy(source, dest):
    with source.open("rb") as src, dest.open("wb") as out:
        shutil.copyfileobj(src, out, length=1024*1024)
        out.flush()
        os.fsync(out.fileno())

def publish(source, folder, *, server_stopped=False):
    if server_stopped is not True:
        raise ValueError("Explicit confirmation required: stop server and all writers")
    source, folder = Path(source).absolute(), Path(folder).absolute()
    target = folder / NAME
    if not folder.is_dir() or source.resolve() == target.resolve():
        raise ValueError("Separate source and existing destination directory required")
    standalone(source)
    lock = folder / ".seyveo-index-publish.lock"
    # Serializes this utility only; not a lock against the browser or other writers.
    with lock.open("x", encoding="utf-8"):
        pass
    stage, backup = None, None
    try:
        if target.exists() or target.is_symlink():
            standalone(target)
        else:
            for suffix in ("-wal", "-shm", "-journal"):
                sidecar = Path(str(target) + suffix)
                if sidecar.exists() or sidecar.is_symlink():
                    raise ValueError("Orphan SQLite sidecar present")
        fd, name = tempfile.mkstemp(prefix=".seyveo-index-", suffix=".sqlite", dir=folder)
        os.close(fd)
        stage = Path(name)
        durable_copy(source, stage)
        count = verify(stage)
        # FTS-specific integrity check on the private staging copy only.
        with closing(sqlite3.connect(stage)) as conn, conn:
            conn.execute("INSERT INTO pages(pages) VALUES('integrity-check')")
        with stage.open("rb+") as stream:
            os.fsync(stream.fileno())
        standalone(stage)
        if target.exists():
            standalone(target)
            backup = folder / ("seyveo-index.previous-" + uuid4().hex + ".sqlite")
            with backup.open("xb"):
                pass
            try:
                durable_copy(target, backup)
            except BaseException:
                backup.unlink(missing_ok=True)
                raise
        os.replace(stage, target)
        return {"documents":count,"active":str(target),"backup":str(backup) if backup else None,
                "integrity":"ok","rollback":"publish the backup using the same offline command"}
    finally:
        if stage is not None:
            stage.unlink(missing_ok=True)
        lock.unlink(missing_ok=True)

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source",help="trusted local SQLite index or previous backup")
    p.add_argument("--target-dir",required=True,help="repository search-engine directory")
    p.add_argument("--server-stopped",action="store_true",help="confirm server and all index writers are stopped")
    args = p.parse_args()
    print(json.dumps(publish(args.source,args.target_dir,server_stopped=args.server_stopped),ensure_ascii=False,indent=2))
