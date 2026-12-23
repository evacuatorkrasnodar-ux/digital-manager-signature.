@echo off
chcp 65001 >nul
cd /d "%~dp0.."
node server/music-catalog/artist-demo.mjs --pilot
if errorlevel 1 pause
