@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title SEYVEO - Русский язык и общение
echo SEYVEO - 12 сессий по 8 экзаменов, до 96 попыток.
echo Это подготовка учебных примеров, а не изменение весов.
echo Все завершенные сессии сохраняются локально.
node "%~dp0run.mjs" --track=conversation --count=8 --batches=12
if errorlevel 1 goto finish
node "%~dp0run.mjs" --progress
:finish
pause
