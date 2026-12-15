@echo off
setlocal
cd /d "%~dp0"
where dotnet >nul 2>nul
if errorlevel 1 goto missing_sdk
dotnet --list-sdks | findstr /b /c:"10." >nul
if errorlevel 1 goto missing_sdk
set "BUILD=%LOCALAPPDATA%\SEYVEO\NativeBrowserV178\build"
if not exist "%BUILD%" mkdir "%BUILD%"
copy /y "native-browser\SEYVEO.Browser.csproj" "%BUILD%\SEYVEO.Browser.csproj" >nul
if errorlevel 1 goto failed
copy /y "native-browser\Program.cs" "%BUILD%\Program.cs" >nul
if errorlevel 1 goto failed
copy /y "native-browser\SignatureHome.cs" "%BUILD%\SignatureHome.cs" >nul
if errorlevel 1 goto failed
copy /y "native-browser\PressedSignature.cs" "%BUILD%\PressedSignature.cs" >nul
if errorlevel 1 goto failed
echo Building SEYVEO Browser V240...
dotnet build "%BUILD%\SEYVEO.Browser.csproj" -c Release -o "%BUILD%\out" --source https://api.nuget.org/v3/index.json
if errorlevel 1 goto failed
copy /y "native-browser\CONSENT-O-MATIC-LICENSE.txt" "%BUILD%\out\CONSENT-O-MATIC-LICENSE.txt" >nul
if errorlevel 1 goto failed
copy /y "assets\seyveo-browser.css" "%BUILD%\out\seyveo-browser.css" >nul
if errorlevel 1 goto failed
copy /y "assets\seyveo-tab-sayvi-color.svg" "%BUILD%\out\seyveo-tab-sayvi-color.svg" >nul
if errorlevel 1 goto failed
dotnet "%BUILD%\out\SEYVEO.Browser.dll" --selftest
if errorlevel 1 goto failed
echo V240: 81 policy checks, legacy reference probes and Silver Mint SVG checks passed.
echo Opening standalone Windows browser...
dotnet "%BUILD%\out\SEYVEO.Browser.dll"
if errorlevel 1 goto failed
exit /b 0
:missing_sdk
echo .NET 10 SDK is required for this developer prototype.
echo https://dotnet.microsoft.com/download/dotnet/10.0
pause
exit /b 1
:failed
echo V240 failed. Please send a screenshot of this window.
pause
exit /b 1
