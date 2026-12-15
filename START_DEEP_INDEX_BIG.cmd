@echo off
setlocal
cd /d "%~dp0"
set "PYTHONIOENCODING=utf-8"
py -c "import json,sqlite3" >nul 2>nul
if errorlevel 1 (set "PYTHON=python") else (set "PYTHON=py")
echo SEYVEO V230 - 30000 article target, resumable import
echo Keep the computer awake. Existing indexes remain unchanged.
"%PYTHON%" search-engine\deep_index_v230.py
set "CODE=%ERRORLEVEL%"
echo Exit code: %CODE%
echo Report: SEYVEO_Search_V230_audit.json
pause
exit /b %CODE%
