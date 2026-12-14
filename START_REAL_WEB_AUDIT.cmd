@echo off
setlocal
cd /d "%~dp0"
set "PYTHONIOENCODING=utf-8"
if not defined SEYVEO_SEARCH_PYTHON (
 py -c "import sqlite3" >nul 2>nul
 if not errorlevel 1 set "SEYVEO_SEARCH_PYTHON=py"
)
if not defined SEYVEO_SEARCH_PYTHON set "SEYVEO_SEARCH_PYTHON=python"
"%SEYVEO_SEARCH_PYTHON%" search-engine\real_web_audit.py
set "CODE=%ERRORLEVEL%"
echo Exit code: %CODE%
echo Report: SEYVEO_Browser_V155_audit.json (if audit ran)
pause
exit /b %CODE%
