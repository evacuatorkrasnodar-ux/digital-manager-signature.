"""Local desktop control panel for SEYVEO Learning Station."""
import tkinter as tk
from tkinter import ttk, messagebox
import subprocess, sys, sqlite3, json
from pathlib import Path
import station
from school_panel import SchoolPanel

HOME=Path(__file__).resolve().parent
class Studio:
    def __init__(self,root):
        self.root=root
        self.worker=None
        self.commands=[]
        root.title("SEYVEO Intelligence Studio")
        root.geometry("1000x760")
        root.minsize(890,680)
        root.configure(bg="white")
        style=ttk.Style()
        style.configure("TFrame",background="white")
        style.configure("TLabel",background="white",foreground="#216D68")
        frame=ttk.Frame(root,padding=24); frame.pack(fill="both",expand=True)
        ttk.Label(frame,text="SEYVEO  Intelligence Studio",font=("Segoe UI",24)).pack(anchor="w")
        self.state=tk.StringVar(value="Ожидание")
        ttk.Label(frame,textvariable=self.state).pack(anchor="w",pady=12)
        bar=ttk.Frame(frame); bar.pack(fill="x")
        ttk.Button(bar,text="Запустить станцию",command=self.start).pack(side="left")
        ttk.Button(bar,text="Открыть журнал",command=self.show_log).pack(side="left",padx=8)
        ttk.Button(bar,text="Экспорт для учителя",command=self.export).pack(side="left")
        row=ttk.Frame(frame); row.pack(fill="x",pady=16)
        self.seed=ttk.Entry(row); self.seed.pack(side="left",fill="x",expand=True)
        ttk.Button(row,text="Добавить разрешённый сайт",command=self.add).pack(side="left",padx=8)
        self.tabs=ttk.Notebook(frame); self.tabs.pack(fill="both",expand=True)
        self.views={}
        for name in ("Сайты и задания","Знания","Журнал"):
            tab=ttk.Frame(self.tabs); self.tabs.add(tab,text=name)
            view=tk.Text(tab,wrap="word",font=("Segoe UI",11),bg="white",relief="flat")
            view.pack(fill="both",expand=True); view.configure(state="disabled")
            self.views[name]=view
        school_tab=ttk.Frame(self.tabs,padding=10)
        self.tabs.add(school_tab,text="Школа Сэйви")
        self.school=SchoolPanel(school_tab,root)
        self.tabs.select(school_tab)
        root.protocol("WM_DELETE_WINDOW",self.close)
        self.refresh()
    def close(self):
        if self.school.running():
            messagebox.showinfo("SEYVEO","Сейчас выполняется учебная операция. Дождитесь её завершения, чтобы не оборвать сохранение.")
            return
        self.root.destroy()
    def write(self,name,value):
        v=self.views[name]; v.configure(state="normal"); v.delete("1.0","end"); v.insert("1.0",value); v.configure(state="disabled")
    def start(self):
        if self.worker and self.worker.poll() is None: return
        if not messagebox.askyesno("SEYVEO","Запустить фоновую станцию? Убедись, что другая копия не работает."): return
        self.worker=subprocess.Popen([sys.executable,str(HOME/"station.py"),"run","--keep-awake"],cwd=HOME,creationflags=getattr(subprocess,"CREATE_NEW_CONSOLE",0))
    def add(self):
        seed=self.seed.get().strip()
        if not messagebox.askyesno("Разрешение","Подтверждаешь право на автоматический обход этого сайта?"): return
        try: station.add_site(seed,5,86400)
        except Exception as e: messagebox.showerror("SEYVEO",str(e))
    def show_log(self): self.tabs.select(2)
    def candidates(self):
        path=HOME/"knowledge.sqlite"
        if not path.exists(): return []
        with sqlite3.connect(path) as c:
            return [dict(zip(("id","url","title","excerpt","status"),r)) for r in c.execute("SELECT id,url,title,excerpt,status FROM candidates ORDER BY id DESC LIMIT 50")]
    def export(self):
        try:
            from tkinter import filedialog
            path=filedialog.asksaveasfilename(defaultextension=".json",initialfile="seyveo-teacher-review.json")
            if path:
                Path(path).write_text(json.dumps({"type":"untrusted_web_evidence","candidates":self.candidates()},ensure_ascii=False,indent=2),encoding="utf-8")
                messagebox.showinfo("SEYVEO","Файл готов. Передай его учителю вручную.")
        except Exception as e: messagebox.showerror("SEYVEO",str(e))
    def refresh(self):
        try:
            c=station.connect()
            sites=c.execute("SELECT seed,enabled FROM sites").fetchall()
            jobs=c.execute("SELECT status,count(*) FROM jobs GROUP BY status").fetchall()
            beat=c.execute("SELECT value FROM state WHERE key='heartbeat'").fetchone()
            c.close()
            self.state.set("Последняя отметка станции: "+(beat[0] if beat else "нет"))
            self.write("Сайты и задания","\n".join([f"{s} | {'активен' if e else 'пауза'}" for s,e in sites]+[f"{s}: {n}" for s,n in jobs]))
            self.write("Знания","\n\n".join(f"[{x['id']}] {x['status']} — {x['title']}\n{x['url']}\n{x['excerpt']}" for x in self.candidates()))
            if station.LOG.exists():
                with station.LOG.open("rb") as f:
                    f.seek(max(0,station.LOG.stat().st_size-16000))
                    self.write("Журнал",f.read().decode("utf-8",errors="replace"))
        except Exception as e: self.state.set("Ошибка чтения: "+str(e))
        self.root.after(5000,self.refresh)
if __name__=="__main__":
    root=tk.Tk(); Studio(root); root.mainloop()
