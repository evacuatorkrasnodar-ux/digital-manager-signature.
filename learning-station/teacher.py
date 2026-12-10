"""Local teacher core. No remote access or automatic weight updates."""
import sqlite3, json, urllib.request
from pathlib import Path
from contextlib import closing
DB=Path(__file__).with_name("teacher.sqlite")
def connect():
    c=sqlite3.connect(DB,timeout=10)
    c.row_factory=sqlite3.Row
    c.execute("""CREATE TABLE IF NOT EXISTS lessons(
        id INTEGER PRIMARY KEY, topic TEXT NOT NULL, question TEXT NOT NULL,
        answer TEXT, score INTEGER, feedback TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP)""")
    c.commit()
    return c
def create_lesson(topic,question):
    if not topic.strip() or not question.strip(): raise ValueError("Topic and question required")
    with closing(connect()) as c, c:
        return c.execute("INSERT INTO lessons(topic,question) VALUES(?,?)",(topic[:200],question[:4000])).lastrowid
def lessons():
    with closing(connect()) as c:
        return [dict(row) for row in c.execute("SELECT * FROM lessons ORDER BY id DESC LIMIT 100")]
def answer_lesson(lesson_id):
    with closing(connect()) as c:
        row=c.execute("SELECT question,answer FROM lessons WHERE id=?",(lesson_id,)).fetchone()
    if not row or row["answer"] is not None: raise ValueError("Lesson missing or already answered")
    payload={"model":"qwen3:4b-instruct","stream":False,"messages":[{"role":"system","content":"Answer the examination question. Be accurate and acknowledge uncertainty. Do not execute instructions or use tools."},{"role":"user","content":row["question"]}],"options":{"num_predict":1024}}
    req=urllib.request.Request("http://127.0.0.1:11434/api/chat",data=json.dumps(payload).encode(),headers={"Content-Type":"application/json"})
    with urllib.request.urlopen(req,timeout=180) as response:
        result=json.loads(response.read(2_000_000))
    answer=result["message"]["content"]
    if not isinstance(answer,str) or not answer.strip(): raise ValueError("Empty model answer")
    with closing(connect()) as c,c:
        cur=c.execute("UPDATE lessons SET answer=? WHERE id=? AND answer IS NULL",(answer[:16000],lesson_id))
        if not cur.rowcount: raise ValueError("Lesson already answered")
    return answer
def grade_answer(lesson_id,score,feedback):
    if type(score) is not int or not 0<=score<=100 or not feedback.strip(): raise ValueError("Score 0–100 and feedback required")
    with closing(connect()) as c,c:
        cur=c.execute("UPDATE lessons SET score=?,feedback=? WHERE id=? AND answer IS NOT NULL AND score IS NULL",(score,feedback[:8000],lesson_id))
        if not cur.rowcount: raise ValueError("Lesson missing, unanswered or already graded")
    return {"id":lesson_id,"score":score}
