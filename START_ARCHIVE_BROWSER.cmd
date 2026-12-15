@echo off
setlocal
cd /d "%~dp0"
set "SEYVEO_ARCHIVE_SEARCH=1"
set "SEYVEO_FREE_AI_PILOT=0"
set "PYTHONIOENCODING=utf-8"
py -c "import sqlite3" >nul 2>nul
if errorlevel 1 (set "SEYVEO_SEARCH_PYTHON=python") else (set "SEYVEO_SEARCH_PYTHON=py")
%SEYVEO_SEARCH_PYTHON% search-engine\archive_browser_search.py --selftest
if errorlevel 1 (pause & exit /b 1)
echo SEYVEO Search V225: http://127.0.0.1:8791/
echo Keep this window open while testing archive search.
node server\free-browser.mjs
pause
