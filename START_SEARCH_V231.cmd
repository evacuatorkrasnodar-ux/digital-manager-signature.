@echo off
setlocal
cd /d "%~dp0"
set "PYTHONIOENCODING=utf-8"
py -c "import json,sqlite3" >nul 2>nul
if errorlevel 1 (set "PYTHON=python") else (set "PYTHON=py")
echo SEYVEO V231 Search Intelligence - offline preparation and audit
echo Existing databases are not modified. Keep the computer awake.
"%PYTHON%" search-engine\search_intelligence_v231.py
set "CODE=%ERRORLEVEL%"
echo Exit code: %CODE%
echo Report: SEYVEO_Search_V231_audit.json
pause
exit /b %CODE%
