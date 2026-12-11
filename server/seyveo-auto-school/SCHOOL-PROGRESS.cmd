@echo off
chcp 65001 >nul
node "%~dp0run.mjs" --progress
pause
