"""Integrated local school controls. No cloud submission or adapter activation."""
import os
from pathlib import Path
import queue
import shutil
import subprocess
import sys
import threading
import tkinter as tk
from tkinter import ttk, filedialog, messagebox

SCHOOL=Path(__file__).resolve().parents[1]/"server"/"seyveo-auto-school"

def cycle_paths(folder):
    folder=Path(folder)
    return {k:folder/name for k,name in {
        "handoff":"gpu-handoff.zip","review":"lesson-review.csv","reviewed":"reviewed.zip",
        "exam":"exam.json","run":"gpu-run","blind":"blind-review","assessment":"assessment.json"
    }.items()}

def build_command(action, folder=None, prior=None, python=sys.executable, node="node"):
    if action in ("progress","short","long"):
        args={"progress":["--progress"],"short":["--count=8"],"long":["--count=8","--batches=12"]}[action]
        return [node,str(SCHOOL/"run.mjs"),*args]
    if folder is None:
        raise ValueError("Выберите папку учебного цикла.")
    p=cycle_paths(folder)
    if action in ("prepare","check","train") and prior is None:
        raise ValueError("Выберите полный ZIP Pilot 07.")
    commands={
        "prepare":["prepare_gpu_cycle.py","--prior",prior,"--output",p["handoff"]],
        "template":["review_gpu_cycle.py","template",p["handoff"],p["review"]],
        "finalize":["review_gpu_cycle.py","finalize",p["handoff"],p["review"],p["reviewed"]],
        "exam":["make_holdout.py",p["reviewed"],p["exam"]],
        "check":["continue_gpu_cycle.py","--prior",prior,"--reviewed",p["reviewed"],"--exam",p["exam"]],
        "train":["continue_gpu_cycle.py","--prior",prior,"--reviewed",p["reviewed"],"--exam",p["exam"],"--train","--output",p["run"]],
        "blind":["assess_gpu_cycle.py","blind",p["run"],p["exam"],p["blind"]],
        "assess":["assess_gpu_cycle.py","finish",p["run"],p["exam"],p["blind"],p["assessment"]]
    }
    script,*args=commands[action]
    return [python,str(SCHOOL/script),*map(str,args)]

def local_data_dir():
    base=Path(os.environ.get("LOCALAPPDATA",str(Path.home()/"AppData"/"Local"))) if os.name=="nt" else Path.home()/".local"/"state"
    return base/"SEYVEO"/"auto-school"

class SchoolPanel:
    def __init__(self,parent,root):
        self.root=root
        self.folder=None
        self.prior=None
        self.worker=None
        self.messages=queue.Queue()
        self.buttons=[]
        self.state=tk.StringVar(value="Готова к работе. Веса модели не изменены.")
        self.location=tk.StringVar(value="Папка цикла и архив Pilot 07 не выбраны")
        ttk.Label(parent,text="Школа Сэйви",font=("Segoe UI",18)).pack(anchor="w",pady=(12,3))
        ttk.Label(parent,textvariable=self.state,wraplength=790).pack(anchor="w")
        row=ttk.Frame(parent);row.pack(fill="x",pady=8)
        self.button(row,"8 уроков",lambda:self.launch("short"))
        self.button(row,"До 96 попыток",lambda:self.launch("long"))
        self.button(row,"Прогресс",lambda:self.launch("progress"))
        self.button(row,"Дневник",lambda:self.open_path(local_data_dir()/"last-session.html"))
        ttk.Separator(parent).pack(fill="x",pady=6)
        row=ttk.Frame(parent);row.pack(fill="x")
        self.button(row,"Папка цикла",self.select_folder)
        self.button(row,"Архив Pilot 07",self.select_prior)
        ttk.Label(parent,textvariable=self.location,wraplength=790).pack(anchor="w",pady=4)
        row=ttk.Frame(parent);row.pack(fill="x",pady=3)
        self.button(row,"1 · Подготовить",lambda:self.launch("prepare"))
        self.button(row,"2 · Таблица проверки",self.review_sheet)
        self.button(row,"3 · Собрать пакет",lambda:self.launch("finalize"))
        self.button(row,"4 · Экзамен",lambda:self.launch("exam"))
        row=ttk.Frame(parent);row.pack(fill="x",pady=3)
        self.button(row,"5 · Проверка входа",lambda:self.launch("check"))
        self.button(row,"6 · Локальная GPU",self.train)
        self.button(row,"7 · Слепая оценка",self.blind)
        self.button(row,"8 · Результат",lambda:self.launch("assess"))
        ttk.Label(parent,text="GPU: требуется совместимая CUDA-среда. Kaggle пока запускается отдельно. Автовыпуска нет.",wraplength=790).pack(anchor="w",pady=(4,6))
        logframe=ttk.Frame(parent);logframe.pack(fill="both",expand=True)
        self.log=tk.Text(logframe,wrap="word",height=9,font=("Consolas",10),bg="white",relief="flat",state="disabled")
        scroll=ttk.Scrollbar(logframe,orient="vertical",command=self.log.yview)
        self.log.configure(yscrollcommand=scroll.set)
        scroll.pack(side="right",fill="y");self.log.pack(side="left",fill="both",expand=True)
        self.root.after(150,self.poll)
        self.launch("progress")
    def button(self,parent,text,command):
        b=ttk.Button(parent,text=text,command=command)
        b.pack(side="left",padx=(0,5),pady=2);self.buttons.append(b)
        return b
    def select_folder(self):
        value=filedialog.askdirectory(title="Папка для отдельного учебного цикла")
        if value:self.folder=Path(value);self.update_location()
    def select_prior(self):
        value=filedialog.askopenfilename(title="Полный архив Pilot 07",filetypes=[("ZIP","*.zip")])
        if value:self.prior=Path(value);self.update_location()
    def update_location(self):
        self.location.set("Цикл: "+str(self.folder or "не выбран")+"\nPilot 07: "+str(self.prior or "не выбран"))
    def open_path(self,path):
        if not path.exists():
            messagebox.showinfo("SEYVEO","Файл ещё не создан:\n"+str(path));return
        try:
            if os.name=="nt":os.startfile(str(path))
            elif sys.platform=="darwin":subprocess.Popen(["open",str(path)])
            else:subprocess.Popen(["xdg-open",str(path)])
        except OSError as e:messagebox.showerror("SEYVEO",str(e))
    def review_sheet(self):
        if self.folder and cycle_paths(self.folder)["review"].is_file():
            self.open_path(cycle_paths(self.folder)["review"])
        else:self.launch("template",open_after="review")
    def blind(self):
        if self.folder and cycle_paths(self.folder)["blind"].is_dir():
            self.open_path(cycle_paths(self.folder)["blind"]/"blind-review.json")
        else:self.launch("blind",open_after="blind")
    def train(self):
        if messagebox.askyesno("Дообучение","Запустить реальное обучение на локальной CUDA GPU? Возможна загрузка базовой модели. Требуются 100 проверенных новых примеров. Старый адаптер не изменится."):
            self.launch("train")
    def append(self,text):
        self.log.configure(state="normal");self.log.insert("end",text);self.log.see("end")
        # Keep the window responsive during long local runs.
        if int(self.log.index("end-1c").split(".")[0])>2500:self.log.delete("1.0","501.0")
        self.log.configure(state="disabled")
    def launch(self,action,open_after=None):
        if self.worker and self.worker.poll() is None:return
        try:
            if not SCHOOL.is_dir():raise ValueError("Модуль автошколы отсутствует. Обновите репозиторий.")
            node=shutil.which("node")
            if action in ("progress","short","long") and not node:raise ValueError("Не найден Node.js.")
            cmd=build_command(action,self.folder,self.prior,node=node or "node")
            if not Path(cmd[1]).is_file():raise ValueError("Модуль ещё не установлен: "+cmd[1])
            env=dict(os.environ,PYTHONUTF8="1",PYTHONUNBUFFERED="1",PYTHONIOENCODING="utf-8")
            self.worker=subprocess.Popen(cmd,cwd=SCHOOL,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,
                text=True,encoding="utf-8",errors="replace",env=env,
                creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
        except (OSError,ValueError) as e:
            self.state.set("Не удалось запустить: "+str(e));return
        self.state.set("Выполняется: "+action)
        for b in self.buttons:b.configure(state="disabled")
        self.append("\n── "+action+" ──\n")
        worker=self.worker
        def reader():
            try:
                for line in worker.stdout:self.messages.put(("line",line))
            finally:
                worker.stdout.close()
                code=worker.wait()
                self.messages.put(("done",(code,action,open_after)))
        threading.Thread(target=reader,daemon=True).start()
    def poll(self):
        for _ in range(150):
            try:kind,data=self.messages.get_nowait()
            except queue.Empty:break
            if kind=="line":self.append(data)
            else:
                code,action,open_after=data
                self.worker=None
                for b in self.buttons:b.configure(state="normal")
                self.state.set(("Завершено: " if code==0 else "Ошибка, код "+str(code)+": ")+action)
                if code==0 and open_after and self.folder:
                    target=cycle_paths(self.folder)[open_after]
                    self.open_path(target/"blind-review.json" if open_after=="blind" else target)
        self.root.after(150,self.poll)
    def running(self):
        return self.worker is not None
