@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js is required.
 pause
 exit /b 1
)
if not defined SEYVEO_SEARCH_PYTHON (
 py -c "import sqlite3" >nul 2>nul
 if not errorlevel 1 set "SEYVEO_SEARCH_PYTHON=py"
)
node server\browser-performance-audit.mjs
set "CODE=%ERRORLEVEL%"
echo.
echo Exit code: %CODE%
echo Report: SEYVEO_Browser_V150_audit.json
pause
exit /b %CODE%
