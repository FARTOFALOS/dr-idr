# Operator 04.12.2026: «как только я запуском компьютера всегда включался 23.5 автоматически … чтобы даже мне не нужно
# нажимать на рабочий стол на ярлык, чтобы это всегда все работало в фоне». Registers (or with -Remove deletes) the logon
# task «DR Lab 23.5 - autostart» of the current Windows user: 5 s after logon it runs start-dr-lab-23-5.ps1 -Autostart
# hidden (TradingView with the candle channel, server 8735 with live polling and voice, the daily NinjaTrader archive).
# The page itself is opened by the operator (bookmark or the desktop shortcut, which then only opens the browser).
# Log of the last run: lab/.runtime/autostart.log. Idempotent.
param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$name = 'DR Lab 23.5 - autostart'
if ($Remove) { Unregister-ScheduledTask -TaskName $name -Confirm:$false -ErrorAction SilentlyContinue; Write-Host "  [ok] removed: $name"; exit 0 }
$launcher = Join-Path $PSScriptRoot 'start-dr-lab-23-5.ps1'
$log = Join-Path $PSScriptRoot 'lab\.runtime\autostart.log'
$cmd = "& '$launcher' -Autostart *> '$log'"
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command `"$cmd`"" -WorkingDirectory $PSScriptRoot
$trigger = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
# operator 07.12: 45 s was too late — the browser restores the 23.5 tab ~30 s after logon, before the server existed
$trigger.Delay = 'PT5S'
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'DR Lab 23.5 at logon: TradingView candle channel, server 8735 with live polling and voice (start-dr-lab-23-5.ps1 -Autostart)' -Force | Out-Null
Write-Host "  [ok] $name — at every logon, 5 s after"
