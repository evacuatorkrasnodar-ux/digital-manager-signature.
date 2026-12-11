@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo SEYVEO - проверка новых уроков
echo Перетащите ZIP-пакет gpu-handoff в это окно и нажмите Enter.
set /p "package=Пакет: "
if not defined package goto finish
set "package=%package:"=%"
if not exist "%package%" goto finish
set "review=%package%.review.csv"
if exist "%review%" goto existing
python "%~dp0review_gpu_cycle.py" template "%package%" "%review%"
if errorlevel 1 goto finish
echo Заполните в таблице decision: approve или reject, и reason: причина.
start "" "%review%"
echo После сохранения таблицы запустите этот же файл повторно.
goto finish
:existing
echo Найдена таблица проверки. Для сборки пакета все строки должны быть проверены.
choice /C YN /M "Собрать проверенный пакет"
if errorlevel 2 goto finish
python "%~dp0review_gpu_cycle.py" finalize "%package%" "%review%" "%package%.reviewed.zip"
if errorlevel 1 goto finish
explorer /select,"%package%.reviewed.zip"
:finish
pause
