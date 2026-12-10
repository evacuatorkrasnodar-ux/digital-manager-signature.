$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$Python = if ($env:SEYVEO_SEARCH_PYTHON) { $env:SEYVEO_SEARCH_PYTHON } else { (Get-Command python -ErrorAction Stop).Source }
& $Python -m tkinter --help
Write-Host "Close the Tk test window to continue."
& $Python -m py_compile studio.py station.py research_pipeline.py
if ($LASTEXITCODE -ne 0) { throw "Python syntax check failed" }
Write-Host "Studio source checks passed. Launch using Start Studio.cmd."
Write-Host "A standalone EXE is not built by this script; the existing Python runtime is required."
