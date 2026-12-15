"""V229: bounded article ranking for the experimental local index."""
import re
import unicodedata

def title_key(value):
    return " ".join(re.findall(r"[^\W_]+",unicodedata.normalize("NFC",str(value)).casefold().replace("ё","е")))

def ranked(query, rows):
    """No new database query; keep original row metadata and stable ties."""
    if any(r.get("corrected_query") for r in rows):
        return rows
    key=title_key(query)
    if not key:
        return rows
    return sorted(rows,key=lambda r:(bool(r.get("partial")),title_key(r.get("label",""))!=key))

def selftest():
    a={"url":"https://ru.wikipedia.org/wiki/A","label":"Гамзатов, Расул"}
    b={"url":"https://ru.wikipedia.org/wiki/B","label":"Гамзатов"}
    c={"url":"https://ru.wikipedia.org/wiki/C","label":"Гамзатов","partial":True}
    assert ranked("Гамзатов",[a,b])==[b,a]
    assert ranked("ГАМЗАТОВ",[a,b,c])==[b,a,c]
    assert ranked("Гамзатов",[c,a])==[a,c]
    assert ranked("другое",[a,b])==[a,b]
    assert ranked("Гамзатов",[a,dict(b,corrected_query="Гамзатов")])[0]==a
    assert ranked("",[a,b])==[a,b]
    assert ranked("Ёж",[{**a,"label":"Еж"},b])[0]["url"]==a["url"]
    assert ranked("тест",[])==[]
    print("V229: 8 article-ranking assertions passed")

if __name__=="__main__":
    selftest()
