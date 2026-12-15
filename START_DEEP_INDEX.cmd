@echo off
setlocal
cd /d "%~dp0"
set "PYTHONIOENCODING=utf-8"
py -c "import json" >nul 2>nul
if errorlevel 1 (set "PYTHON=python") else (set "PYTHON=py")
echo SEYVEO V229 Deep Index - isolated Wikipedia text pilot
echo Existing browser and archive databases are not modified.
"%PYTHON%" search-engine\deep_index_v229.py
set "CODE=%ERRORLEVEL%"
echo Exit code: %CODE%
echo Report: SEYVEO_Search_V229_audit.json
pause
exit /b %CODE%
