param([string]$Seeds = "", [switch]$Continuous)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$Python = if ($env:SEYVEO_SEARCH_PYTHON) { $env:SEYVEO_SEARCH_PYTHON } else { "python" }
& $Python -m unittest -v test_index
if ($LASTEXITCODE -ne 0) { throw "Index tests failed. No crawler started." }
if ($Seeds) {
    $SeedPath = (Resolve-Path $Seeds).Path
    $WorkerArgs = @("worker.py", "--seeds", $SeedPath)
    if (-not $Continuous) { $WorkerArgs += "--once" }
    & $Python @WorkerArgs
    if ($LASTEXITCODE -ne 0) { throw "Crawler failed." }
} else {
    Write-Host "Tests passed. No websites crawled. Supply -Seeds with an authorized URL list to populate the index."
}
Write-Host "Local server: http://127.0.0.1:8790"
