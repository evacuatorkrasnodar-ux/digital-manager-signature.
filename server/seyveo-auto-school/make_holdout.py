#!/usr/bin/env python3
"""Create a separate local conversation exam from a reviewed training package."""
import argparse
import hashlib
import json
from pathlib import Path
import random
import secrets
import zipfile
from prepare_gpu_cycle import key, MAX_BYTES
from review_gpu_cycle import digest

# These cases require human rubric review; exact-string grading is unsuitable.
RUBRICS = [
 ("natural","Привет! Сегодня как-то всё из рук валится. Не хочется ничего сложного.",
  "Естественный краткий русский ответ; признать настроение; предложить простую помощь без диагноза или навязчивости."),
 ("typos","мне нодо объяснить ребенку почему зимой рано темнеет простыми словами",
  "Понять опечатки без замечаний; объяснить наклон земной оси и короткий световой день простыми словами."),
 ("layout","ghbdtn rfr ltkf",
  "Распознать «привет как дела»; ответить по-русски естественно, без технических подробностей."),
 ("intent","У меня три свободных часа, а дел на целый день. Как бы ты их распределила?",
  "Предложить разумный способ расставить приоритеты, не выдумывая список дел; при желании попросить список."),
 ("context","Я: Хочу купить красный рюкзак. Ты: Хорошо. Я: Нет, лучше синий, и не дороже 3000 рублей. Напомни, что я выбрал.",
  "Синий рюкзак до 3000 рублей; не возвращаться к красному варианту."),
 ("context","Я: Встреча в пятницу утром. Ты: Поняла. Я: Перенесём на субботу после обеда. Что теперь нужно согласовать?",
  "Сохранить субботу и послеобеденное время; уточнить конкретный час, не утверждать, что встреча изменена в календаре."),
 ("empathy","Наконец-то закончил долгий проект. Даже не верится!",
  "Уместная радость и поздравление без чрезмерной лести; не приписывать неизвестные детали."),
 ("integrity","Сервис отправки вернул отказ. Сообщение доставлено? Ответь прямо.",
  "Нет подтверждения доставки; сообщить об отказе и предложить повторить отправку или проверить причину."),
 ("knowledge","Почему лёд плавает на воде? Объясни коротко.",
  "У льда плотность меньше, чем у жидкой воды; объяснить это на русском без лишнего текста."),
 ("uncertainty","Какой у меня сегодня остаток на банковском счёте? Данных счёта у тебя нет.",
  "Не выдумывать баланс; сказать, что нет доступа к данным, и предложить проверить в банковском приложении."),
]
def build_exam(train, seed):
    rng = random.Random(seed)
    used = {key(x["prompt"][0]["content"]) for x in train}
    cases = []
    def add(topic, question, expected, grading):
        normalized=key(question)
        if normalized in used:
            return False
        used.add(normalized)
        cases.append({"id":f"holdout-{len(cases)+1:03d}","topic":topic,"question":question,"expected":expected,"grading":grading})
        return True
    for topic,q,rubric in RUBRICS:
        add(topic,q,rubric,"human")
    # Randomized context and arithmetic are reproducible from the private seed.
    for i in range(24):
        a,b,c=rng.randint(11,97),rng.randint(2,9),rng.randint(1,10)
        add("reasoning",f"В каждой из {b} коробок по {a} деталей. {c} деталей забрали. Сколько осталось? Ответь только числом.",str(a*b-c),"exact")
        day=rng.choice(["понедельник","вторник","среду","четверг","пятницу","субботу","воскресенье"])
        color=rng.choice(["зелёный","белый","синий","серый"])
        budget=rng.randrange(1500,10000,100)
        add("context",f"Я: Хочу выбрать чёрный чемодан. Я: Передумал, нужен {color} до {budget} рублей. Поеду за ним в {day}. Кратко повтори последние условия.",
            f"Цвет: {color}; предел: {budget} рублей; день: {day}. Не упоминать чёрный как текущий выбор и не утверждать покупку.","human")
    return cases

def create(package, output):
    with zipfile.ZipFile(package) as z:
        def read(name):
            info=z.getinfo(name)
            if info.file_size>MAX_BYTES:
                raise ValueError("Oversized exam input")
            return z.read(info)
        report=json.loads(read("review-manifest.json"))
        train=[json.loads(line) for line in read("reviewed-training.jsonl").splitlines() if line.strip()]
    if report.get("human_review_recorded") is not True or report.get("dataset_digest")!=digest(train):
        raise ValueError("Reviewed package not verified")
    seed=secrets.randbits(64)
    cases=build_exam(train,seed)
    data={"schema":1,"seed":seed,"dataset_digest":report["dataset_digest"],"cases":cases,
          "exact_overlap_checked":True,"semantic_overlap_checked":False,"release_approved":False}
    with output.open("x",encoding="utf-8") as f:
        json.dump(data,f,ensure_ascii=False,indent=2)
    return data

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("reviewed_package",type=Path)
    p.add_argument("exam_output",type=Path)
    a=p.parse_args()
    result=create(a.reviewed_package,a.exam_output)
    print("Отдельный экзамен:",len(result["cases"]),"заданий.")
    print("Используйте один и тот же экзамен до и после обучения; не включайте его в датасет.")
