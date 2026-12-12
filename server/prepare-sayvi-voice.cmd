@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo SEYVEO - approved voice library
echo Close the local SEYVEO server before generating new clips.
echo.
choice /C CG /N /M "C = Check library, G = Generate missing clips: "
if errorlevel 2 goto generate
node voice-cache-prepare.mjs --check
goto done
:generate
node voice-cache-prepare.mjs
:done
pause
