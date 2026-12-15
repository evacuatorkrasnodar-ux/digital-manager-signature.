@echo off
setlocal
cd /d "%~dp0"
set "PYTHONIOENCODING=utf-8"
set "ENV=%LOCALAPPDATA%\SEYVEO\ParquetImportV171"
if not exist "%ENV%\Scripts\python.exe" (
  py -m venv "%ENV%"
  if errorlevel 1 (pause & exit /b 1)
)
"%ENV%\Scripts\python.exe" -c "import duckdb; assert duckdb.__version__ == '2.0.1'" >nul 2>nul
if errorlevel 1 (
  "%ENV%\Scripts\python.exe" -m pip install --only-binary=:all: duckdb==2.0.1
  if errorlevel 1 (pause & exit /b 1)
)
"%ENV%\Scripts\python.exe" search-engine\parquet_bulk_v172.py
set "CODE=%ERRORLEVEL%"
echo Exit code: %CODE%
echo Report: SEYVEO_Browser_V172_audit.json
pause
exit /b %CODE%
