@echo off
setlocal
cd /d "%~dp0"
if defined SEYVEO_SEARCH_PYTHON (
  "%SEYVEO_SEARCH_PYTHON%" studio.py
) else (
  where python >nul 2>&1
  if errorlevel 1 (
    echo Python not found. Set SEYVEO_SEARCH_PYTHON to your Python executable.
    pause
    exit /b 1
  )
  python studio.py
)
if errorlevel 1 pause
