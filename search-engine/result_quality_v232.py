"""V232: conservative cleanup of experimental archive results.
Never invent titles or URLs. A metadata address is not page content.
"""
import os
import re
from urllib.parse import urlsplit,unquote
from collections import Counter

def words(value):
    return re.findall(r"[^\W_]+",str(value).casefold().replace("ё","е"))

def cap_results(query,rows,*,navigation=False):
    if navigation or os.environ.get("SEYVEO_RESULT_CLEANUP")=="0":
        return rows
    counts=Counter()
    seen=set()
    kept=[]
    for row in rows:
        try:
            p=urlsplit(row["url"])
            host=(p.hostname or "").removeprefix("www.").lower()
            # Collapse HTTP/HTTPS copies of one address, without changing its URL.
            key=(host,p.port,p.path.rstrip("/"),p.query)
        except (ValueError,TypeError,KeyError):
            continue
        if key in seen:
            continue
        if row.get("archive_kind")=="metadata":
            if counts[host]>=2:
                continue
            counts[host]+=1
        seen.add(key)
        kept.append(row)
    return kept[:20]

def rank_paths(query,rows):
    # For compact model-like queries require specific evidence in the path,
    # not only a repeated site name. This is a ranking hint, not a content claim.
    terms=words(query)
    if os.environ.get("SEYVEO_RESULT_CLEANUP")=="0" or not 2<=len(terms)<=4 or not any(re.fullmatch(r"[a-z]+[0-9]+",t) for t in terms):
        return rows
    if any(r.get("corrected_query") for r in rows):
        return rows
    def key(r):
        try:
            p=urlsplit(r["url"])
            path=words(unquote(p.path[:8192]))
            specific=[t for t in terms if re.fullmatch(r"[a-z]+[0-9]+",t)]
            return (not r.get("partial"),all(t in path for t in specific),sum(t in path for t in terms))
        except (ValueError,TypeError,KeyError):
            return (False,False,0)
    return sorted(rows,key=key,reverse=True)

def prune_incidental(query,rows):
    # When metadata is available, omit weak multiword article hits that
    # match only an excerpt. Do not remove exact/strong title results.
    if os.environ.get("SEYVEO_RESULT_CLEANUP")=="0":
        return rows
    terms=[t for t in dict.fromkeys(words(query)) if t not in {"как","что","такое","в","на","и","для","по","о","об","с","из","где","когда","купить","цена","найди","покажи"}]
    if not 2<=len(terms)<=8 or not any(r.get("archive_kind")=="metadata" for r in rows):
        return rows
    def keep(r):
        if r.get("archive_kind")!="article" or r.get("corrected_query"):
            return True
        title=words(r.get("label",""))
        return any(len(t)>=4 and any(w==t or (len(t)>=5 and w.startswith(t)) for w in title) for t in terms)
    return [r for r in rows if keep(r)]

def selftest():
    from unittest.mock import patch
    def r(url,kind="metadata",**kw):
        return dict(url=url,archive_kind=kind,**kw)
    a=[r("https://tuning-bmw-x5.example/"+str(i)) for i in range(10)]
    b=r("https://other.example/bmw-x5")
    c=r("https://ru.wikipedia.org/wiki/Test","article",label="Акустическая система")
    d=r("https://ru.wikipedia.org/wiki/Other","article",label="Монитор")
    e=r("https://tuning-bmw-x5.example/bmw-x5")
    with patch.dict(os.environ,{"SEYVEO_RESULT_CLEANUP":"1"}):
        assert cap_results("BMW X5",a)==a[:2]
        assert cap_results("BMW X5",a+[b])==a[:2]+[b]
        assert cap_results("example.org",a,navigation=True)==a
        assert cap_results("test",[b,r("http://www.other.example/bmw-x5/")])==[b]
        assert cap_results("test",a+[c,d])==a[:2]+[c,d]
        assert rank_paths("BMW X5",a+[e])[0]==e
        assert rank_paths("музыка",a+[e])==a+[e]
        assert prune_incidental("акустическая система",[b,c,d])==[b,c]
        assert prune_incidental("акустическая система",[d])==[d]
    with patch.dict(os.environ,{"SEYVEO_RESULT_CLEANUP":"0"}):
        assert cap_results("BMW X5",a)==a
        assert rank_paths("BMW X5",a+[e])==a+[e]
        assert prune_incidental("акустическая система",[b,d])==[b,d]
    print("V232: 12 result-cleanup fixture checks passed")
if __name__=="__main__":
    selftest()
