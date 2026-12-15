@echo off
setlocal
cd /d "%~dp0"
set "PYTHONIOENCODING=utf-8"
py -c "import json" >nul 2>nul
if errorlevel 1 (set "PYTHON=python") else (set "PYTHON=py")
"%PYTHON%" search-engine\search_diagnostic_v218.py
set "CODE=%ERRORLEVEL%"
echo Exit code: %CODE%
echo Report: SEYVEO_Search_V218_diagnostic.json
pause
exit /b %CODE%
