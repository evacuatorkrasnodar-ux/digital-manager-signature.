@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo SEYVEO Natural Voice - 195 записей утвержденного голоса.
echo Перед полной генерацией останови локальный сервер, чтобы не загружать две модели.
py -3.11 "%~dp0build_voice_cache.py" %*
set "result=%errorlevel%"
echo Код завершения: %result%
pause
exit /b %result%
