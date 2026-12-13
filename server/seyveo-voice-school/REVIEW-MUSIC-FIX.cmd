@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo SEYVEO - corrected music phrases, review only.
echo Existing voice cache stays unchanged. Stop the local voice server before generation.
py -3.11 "%~dp0build_voice_cache.py" --mode music-fix %*
set "result=%errorlevel%"
echo Exit code: %result%
pause
exit /b %result%
