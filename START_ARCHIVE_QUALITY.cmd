@echo off
setlocal
cd /d "%~dp0"
set "PYTHONIOENCODING=utf-8"
py -c "import sqlite3" >nul 2>nul
if errorlevel 1 (set "PYTHON=python") else (set "PYTHON=py")
"%PYTHON%" search-engine\archive_quality_v170.py
set "CODE=%ERRORLEVEL%"
echo Exit code: %CODE%
echo Report: SEYVEO_Browser_V170_audit.json
pause
exit /b %CODE%
