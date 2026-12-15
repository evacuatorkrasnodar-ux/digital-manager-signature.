@echo off
setlocal
cd /d "%~dp0"
if not exist "seyveo-3d-test.html" (echo SEYVEO Signature R162 source not found. & pause & exit /b 1)
start "" "%~dp0seyveo-3d-test.html"
exit /b 0
