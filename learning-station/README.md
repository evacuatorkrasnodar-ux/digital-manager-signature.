# SEYVEO Learning Station

Local Windows job runner for approved, resumable learning tasks.

## What it does now
- Persistent SQLite job queue and heartbeat.
- Sequential jobs, bounded retries, logs and resumable queued work after restart.
- Optional Windows idle-sleep prevention while the worker is running.
- Authorized-site index refresh through the existing crawler.
- Export of examples explicitly marked `approved: true` into a training dataset.

## What it does not do
- It does not change Qwen model weights or perform fine-tuning yet.
- It does not invent or approve training examples.
- It does not guarantee operation during power loss, shutdown, Windows updates or hardware failure.
- It does not crawl sites unless a user explicitly enqueues an authorized HTTPS seed.

## Start
From the repository root in PowerShell:
```powershell
$env:SEYVEO_SEARCH_PYTHON = "$env:LOCALAPPDATA\Python\pythoncore-3.15-64\python.exe"
python learning-station/station.py status
powershell -ExecutionPolicy Bypass -File learning-station/start-learning-station.ps1
```
The launcher requests Windows to stay awake while the worker runs. Ctrl+C stops it. The display may still turn off.

## Queue a refresh
Only for a site you own or have permission to crawl:
```powershell
python learning-station/station.py enqueue-refresh https://your-authorized-site.example --max-pages 5
```

## Prepare a reviewed training dataset
Create `learning-station/approved_examples.jsonl`, one JSON object per line, for example:
```json
{"approved":true,"prompt":"Example question","response":"Reviewed answer"}
```
Then run:
```powershell
python learning-station/station.py enqueue-dataset
```
Only human-approved rows are exported. Dataset preparation is not model training.

## Optional Windows logon autostart
Review the scripts, then run `learning-station/install-autostart.ps1` once from your user account. This starts the station at logon; it does not run before a user logs in. Remove with:
```powershell
Unregister-ScheduledTask -TaskName "SEYVEO Learning Station" -Confirm:$false
```

For reliable 24/7 operation, configure BIOS power recovery after outage, adequate cooling, Windows updates/restart windows, and preferably a UPS. Never disable thermal or hardware protections.

## Autonomous research pipeline
Scheduled sites now run `research_pipeline.py`: it crawls only the authorized HTTPS origin, obeys the site's robots policy and delay, updates the local search index, and stores source-linked excerpts in `learning-station/knowledge.sqlite` as `pending_review` candidates. It does not silently treat excerpts as facts or train model weights.

After adding an authorized site and starting the station, inspect candidate evidence:
```powershell
python learning-station/station.py review-queue
```
Approve an individual evidence candidate only after checking its source:
```powershell
python learning-station/station.py approve-candidate 1
```
Approval marks an evidence excerpt as reviewed knowledge; it is not a Qwen training example. Training examples remain a separate, human-curated prompt/response dataset.


## Единое управление Neural Academy

Откройте прежний `Start Studio.cmd`. Вкладка «Школа Сэйви» теперь открывается первой. Она запускает локальные уроки через Node/Ollama, показывает фактический накопительный прогресс и открывает дневник. В той же вкладке можно выбрать отдельную папку цикла и исходный полный ZIP Pilot07, подготовить пакет, открыть таблицу ручной проверки, собрать проверенный набор, создать экзамен и проверить входные файлы. Реальное локальное CUDA-обучение требует отдельного подтверждения, совместимых библиотек и 100 одобренных новых примеров. Слепая оценка и итоговый отчёт доступны после успешного GPU-цикла. Все команды работают с указанными файлами; старые данные не заменяются. Папку и архив пока нужно выбрать заново после перезапуска Studio. Kaggle не запускается из панели автоматически; текущий адаптер не активируется. Панель не заменяет проверки учителя, модели или результатов.
