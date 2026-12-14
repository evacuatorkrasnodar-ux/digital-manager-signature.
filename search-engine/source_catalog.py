"""V119: read the reviewed source catalog without starting network activity."""
import json
from pathlib import Path
from urllib.parse import urlsplit

CATALOG = Path(__file__).with_name("sources.json")

def load_catalog(path=CATALOG):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if data.get("schema") != 1 or not isinstance(data.get("sources"),list):
        raise ValueError("Invalid source catalog")
    seen=set()
    for source in data["sources"]:
        sid=source["id"]
        origin=urlsplit(source["origin"])
        if sid in seen or origin.scheme!="https" or not origin.hostname or origin.username or origin.password or origin.path or origin.query or origin.fragment:
            raise ValueError("Invalid or duplicate source")
        seen.add(sid)
        if source["mode"]!="exact-pages" or source["status"]!="pilot-only":
            raise ValueError("Unreviewed source mode")
        pages=source["pages"]
        if not isinstance(pages,list) or not 1<=len(pages)<=source["max_pages"]<=100 or len(set(pages))!=len(pages):
            raise ValueError("Invalid page budget")
        for page in pages:
            p=urlsplit(page)
            if not page.startswith("/") or page.startswith("//") or p.scheme or p.netloc or p.query or p.fragment or "\\" in page or "%" in page or any(part in (".","..") for part in p.path.split("/")):
                raise ValueError("Invalid exact page")
        if source["delay_seconds"]<2:
            raise ValueError("Invalid delay")
        for field in ("license_url","copyright_url"):
            p=urlsplit(source[field])
            if p.scheme!="https" or p.netloc!=origin.netloc or p.path not in pages or p.query or p.fragment:
                raise ValueError("Missing license or copyright capture")
        for field in ("license","attribution","language"):
            if not isinstance(source[field],str) or not source[field].strip():
                raise ValueError("Missing source metadata")
    return data

if __name__=="__main__":
    print(json.dumps(load_catalog(),ensure_ascii=False,indent=2))
