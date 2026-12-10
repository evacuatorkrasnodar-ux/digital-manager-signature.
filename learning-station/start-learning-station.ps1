$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$Python = if ($env:SEYVEO_SEARCH_PYTHON) { $env:SEYVEO_SEARCH_PYTHON } else { (Get-Command python -ErrorAction Stop).Source }
Write-Host "Starting SEYVEO Learning Station. Ctrl+C stops it safely."
& $Python "$PSScriptRoot\station.py" run --keep-awake
