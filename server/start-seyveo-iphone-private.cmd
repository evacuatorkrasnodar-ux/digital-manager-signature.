@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal
where node >nul 2>nul
if errorlevel 1 (echo Node.js is required.& pause & exit /b 1)
if not exist "%~dp0iphone-private-gateway.mjs" (echo Open the original SEYVEO server folder.& pause & exit /b 1)
echo SEYVEO private iPhone gateway. Tailscale Serve only, never Funnel.
set "SEYVEO_TAILNET_HOST="
set "SEYVEO_TAILNET_OWNER="
set /p "SEYVEO_TAILNET_HOST=Enter the PC DNS name ending in .ts.net (no https://): "
set /p "SEYVEO_TAILNET_OWNER=Enter your Tailscale account login: "
set "SEYVEO_IPHONE_GATEWAY_PORT=8791"
node "%~dp0iphone-private-gateway.mjs"
pause
