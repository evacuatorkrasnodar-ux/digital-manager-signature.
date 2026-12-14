@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js is required.
 pause
 exit /b 1
)
node server\browser-performance-audit.mjs
set "CODE=%ERRORLEVEL%"
echo.
echo Exit code: %CODE%
echo Report: SEYVEO_Browser_V146_audit.json
pause
exit /b %CODE%
