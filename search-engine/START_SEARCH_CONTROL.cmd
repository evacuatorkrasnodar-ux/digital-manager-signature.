@echo off
setlocal
chcp 65001 >nul
set PYTHONUTF8=1
pushd "%~dp0"
where py.exe >nul 2>nul
if errorlevel 1 goto python
py -3 "launch_control.py"
goto done
:python
where python.exe >nul 2>nul
if errorlevel 1 goto missing
python "launch_control.py"
goto done
:missing
echo Python 3 is required. Install Python before running Launch Control.
:done
popd
pause
endlocal
