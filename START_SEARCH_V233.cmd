@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
  python search-engine\search_quality_v233.py
) else (
  py -3 search-engine\search_quality_v233.py
)
 echo Exit code: %errorlevel%
pause
