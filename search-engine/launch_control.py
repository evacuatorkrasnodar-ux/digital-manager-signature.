"""V118: interactive local launch control. No automatic crawling or publication."""
import json
import os
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from index_manager import run
from index_publish import NAME, publish
from index import search
from source_catalog import load_catalog

ENGINE = Path(__file__).resolve().parent

def work_dir():
    base = os.environ.get("LOCALAPPDATA")
    return (Path(base) if base else Path.home()/".local"/"share") / "SEYVEO"/"web-index"

def select(paths, ask=input, say=print):
    if not paths:
        say("Нет доступных баз.")
        return None
    for i, path in enumerate(paths,1):
        say(f"{i}. {path.name}")
    value = ask("Номер (Enter — отмена): ").strip()
    if not value.isascii() or not value.isdigit() or len(value)>6:
        return None
    i = int(value)
    return paths[i-1] if 1 <= i <= len(paths) else None

def snapshots(root):
    if not root.is_dir():
        return []
    return sorted((p for p in root.iterdir()
                   if p.is_dir() and not p.is_symlink()
                   and all((p/name).is_file() and not (p/name).is_symlink()
                           for name in ("pages.jsonl",NAME,"report.json"))),
                  key=lambda p:p.name,reverse=True)

def new_path(root):
    root.mkdir(parents=True,exist_ok=True)
    return root / (datetime.now().strftime("%Y%m%d-%H%M%S")+"-"+uuid4().hex[:8])

def show(value,say):
    say(json.dumps(value,ensure_ascii=False,indent=2))

def menu(engine=ENGINE, root=None, ask=input, say=print):
    root = Path(root) if root is not None else work_dir()
    engine = Path(engine)
    while True:
        say("\nSEYVEO · Launch Control")
        say("1. Создать тестовую базу\n2. Обновить тестовую базу\n3. Проверить поиск в тестовой базе\n4. Подключить базу к браузеру\n5. Восстановить предыдущую базу\n6. Каталог проверенных источников\n0. Выход")
        try:
            choice=ask("Выбор: ").strip()
            if choice in ("0",""):
                return
            if choice in ("1","2"):
                previous=None
                if choice=="2":
                    previous=select(snapshots(root),ask,say)
                    if previous is None:
                        continue
                seed=ask("HTTPS-адрес разрешённого источника (Enter — отмена): ").strip()
                if not seed:
                    continue
                if ask("Подтверждаешь право обхода и хранения текста? [yes]: ").strip()!="yes":
                    continue
                n=ask("Максимум страниц за запуск [10]: ").strip()
                limit=int(n) if n else 10
                age=0
                if previous is not None:
                    hours=ask("Не проверять свежие страницы, часов [24]: ").strip()
                    age=float(hours or "24")*3600
                dest=new_path(root)
                show(run(seed,dest,previous_dir=previous,max_pages=limit,delay=2,min_age=age),say)
                say("База сохранена: "+str(dest))
            elif choice=="3":
                source=select(snapshots(root),ask,say)
                if source is not None:
                    q=ask("Поисковый запрос: ").strip()[:400]
                    if q:
                        show(search(str(source/NAME),q),say)
            elif choice in ("4","5"):
                if choice=="4":
                    source=select(snapshots(root),ask,say)
                    if source is not None:
                        source=source/NAME
                else:
                    source=select(sorted(engine.glob("seyveo-index.previous-*.sqlite"),key=lambda p:p.stat().st_mtime,reverse=True),ask,say)
                if source is None:
                    continue
                say("ВНИМАНИЕ: заменяется рабочая база. Останови локальный сервер и все программы записи индекса.")
                say("Выбранная база: "+str(source))
                if ask("Сервер остановлен? Для подтверждения введи STOPPED: ").strip()!="STOPPED":
                    say("Отменено. Рабочая база не изменена.")
                    continue
                show(publish(source,engine,server_stopped=True),say)
                say("Теперь можно запустить локальный сервер.")
            elif choice=="6":
                show(load_catalog(),say)
                say("Каталог справочный; автоматическая загрузка не запускается.")
            else:
                say("Выбери номер из меню.")
        except (EOFError,KeyboardInterrupt):
            say("Выход.")
            return
        except Exception as exc:
            say("Операция не завершена: "+str(exc))

if __name__=="__main__":
    menu()
