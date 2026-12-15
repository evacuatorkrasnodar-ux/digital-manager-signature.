@echo off
setlocal
cd /d "%~dp0"
set "SEYVEO_DEEP_INDEX=1"
echo V229 experimental search: uses the new index only if its ready marker matches.
echo Stop the previous archive server before starting this optional mode.
call START_ARCHIVE_BROWSER.cmd
exit /b %ERRORLEVEL%
