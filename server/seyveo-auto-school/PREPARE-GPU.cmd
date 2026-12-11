@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo SEYVEO - подготовка учебного пакета для GPU
echo Перетащите полный ZIP-архив Pilot07 в окно и нажмите Enter.
set /p "prior=Архив: "
if not defined prior goto finish
set "prior=%prior:"=%"
if not exist "%prior%" (
 echo Архив не найден.
 goto finish
)
set "out=%LOCALAPPDATA%\SEYVEO\auto-school\gpu-handoff-%RANDOM%-%RANDOM%.zip"
python "%~dp0prepare_gpu_cycle.py" --prior "%prior%" --output "%out%"
if errorlevel 1 goto finish
echo Пакет: "%out%"
echo Новые примеры необходимо проверить перед дообучением.
explorer /select,"%out%"
:finish
pause
