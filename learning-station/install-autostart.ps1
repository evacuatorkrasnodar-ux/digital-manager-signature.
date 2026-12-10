$ErrorActionPreference = "Stop"
$TaskName = "SEYVEO Learning Station"
$Launcher = Join-Path $PSScriptRoot "start-learning-station.ps1"
$Action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Launcher`""
$Trigger = New-ScheduledTaskTrigger -AtLogOn
$Settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 2)
Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Settings $Settings -Description "Starts the local SEYVEO Learning Station at user logon." -Force | Out-Null
Write-Host "Autostart installed for next Windows logon. Review/remove with Unregister-ScheduledTask -TaskName '$TaskName'." -ForegroundColor Green
