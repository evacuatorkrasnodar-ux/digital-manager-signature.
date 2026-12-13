@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "ASR=%~dp0..\.venv-seyveo-asr\Scripts\python.exe"
if not exist "%ASR%" (
 echo Local Whisper environment not found. Use the existing note transcription installer first.
 pause
 exit /b 2
)
if defined SEYVEO_ASR_PYTHON set "ASR=%SEYVEO_ASR_PYTHON%"
"%ASR%" "%~dp0audit_pronunciation.py" %*
echo.
echo Read-only audit. No voice files changed. ASR matches still require listening.
pause
