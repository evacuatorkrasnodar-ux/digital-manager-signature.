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
