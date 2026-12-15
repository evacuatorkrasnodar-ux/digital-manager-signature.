@echo off
setlocal
cd /d "%~dp0"
set "SEYVEO_DEEP_INDEX=231"
set "PYTHONIOENCODING=utf-8"
py -c "import sqlite3" >nul 2>nul
if errorlevel 1 (set "PYTHON=python") else (set "PYTHON=py")
"%PYTHON%" -c "import sys; sys.path.insert(0,'search-engine'); from search_intelligence_v231 import base_dir; from article_index_v231 import ready; sys.exit(0 if ready(base_dir()) else 1)"
if errorlevel 1 (echo V231 index not ready. Run START_SEARCH_V231.cmd first. & pause & exit /b 1)
echo V231 experimental browser search - 30000 archived articles
echo Stop the previous archive server before starting this optional mode.
call START_ARCHIVE_BROWSER.cmd
exit /b %ERRORLEVEL%
