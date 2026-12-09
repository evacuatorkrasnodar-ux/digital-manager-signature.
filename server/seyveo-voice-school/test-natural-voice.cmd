@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo SEYVEO Natural Voice - пробные записи (сохраняем удачные)
echo Перед запуском останови локальный сервер SEYVEO.
py -3.11 "%~dp0build_voice_cache.py" --mode demo
if errorlevel 1 goto failed
node "%~dp0..\voice-cache-preview.mjs"
if errorlevel 1 goto failed
start "" "%LOCALAPPDATA%\SEYVEO\voice-school\voice-cache\preview"
echo Готово. Прослушай шесть WAV-файлов.
pause
exit /b 0
:failed
echo Пробная генерация не завершена. Повторный запуск продолжит работу.
pause
exit /b 1
