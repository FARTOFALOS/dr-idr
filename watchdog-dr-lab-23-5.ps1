# Watchdog of DR Lab 23.5 (operator 09.12: 23.5 «не открывается», the server «часто перестаёт отвечать», and agents should do
# such system steps themselves). The task «DR Lab 23.5 - watchdog» runs this every 2 minutes, hidden (wscript, no console
# flash). It does nothing while the server on 8735 answers /api/health and runs the current code. It runs the launcher
# start-dr-lab-23-5.ps1 -NoBrowser (which restarts a hung or outdated server of this working copy and checks the candles)
# when: the server does not answer three tries of 10 s; or it answers but runs older lab/*.py than on disk (then
# /api/integration/time-sd refuses with «откройте DR Lab заново» until a restart) and the code has been still for 60 s, so a
# session in the middle of edits is not restarted under its hands. Every decision goes to lab/.runtime/logs/launch.log.
#   -Register  registers / updates the task          -Remove  deletes it          (no switch) one check now
param([switch]$Register, [switch]$Remove, [int]$Port = 8735)
$ErrorActionPreference = 'Stop'
$name = 'DR Lab 23.5 - watchdog'
$root = $PSScriptRoot
$lab = Join-Path $root 'lab'

if ($Remove) { Unregister-ScheduledTask -TaskName $name -Confirm:$false -ErrorAction SilentlyContinue; Write-Host "  [ok] removed: $name"; exit 0 }
if ($Register) {
    # wscript runs powershell with window style 0: a task every 2 min must not flash a console over the charts
    $vbs = Join-Path $root 'watchdog-dr-lab-23-5.vbs'
    $ps = Join-Path $root 'watchdog-dr-lab-23-5.ps1'
    Set-Content -LiteralPath $vbs -Encoding ASCII -Value @(
        "' started by the task «$name» (watchdog-dr-lab-23-5.ps1 -Register); runs the check with no window",
        "CreateObject(""WScript.Shell"").Run ""powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """"$ps"""""", 0, True")
    $action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$vbs`"" -WorkingDirectory $root
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 2)
    $logon = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
    $logon.Delay = 'PT3M'   # the autostart task starts everything 5 s after logon; the watchdog only follows up
    $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -MultipleInstances IgnoreNew
    $principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
    Register-ScheduledTask -TaskName $name -Action $action -Trigger @($trigger, $logon) -Settings $settings -Principal $principal -Description 'DR Lab 23.5: every 2 min restarts the server 8735 if it hangs or runs outdated code (watchdog-dr-lab-23-5.ps1); journal lab/.runtime/logs/launch.log' -Force | Out-Null
    Write-Host "  [ok] $name — every 2 min"
    exit 0
}

$log = Join-Path $lab '.runtime\logs\launch.log'
New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null
function Note($m) { Add-Content -LiteralPath $log -Encoding utf8 -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [watchdog pid $PID] $m" }

$mutex = [Threading.Mutex]::new($false, 'Local\DRLab235Watchdog')
try { if (-not $mutex.WaitOne(0)) { exit 0 } } catch [Threading.AbandonedMutexException] {}
try {
    # a manual or autostart launch in progress owns the candle lock: leave it alone
    $launch = [Threading.Mutex]::new($false, 'Local\DRLab235CandleLaunch')
    $busy = $false
    try { $busy = -not $launch.WaitOne(0); if (-not $busy) { $launch.ReleaseMutex() } } catch [Threading.AbandonedMutexException] { $launch.ReleaseMutex() }
    $launch.Dispose()
    if ($busy) { exit 0 }

    # operator 09.12 21:13 (TradingView hung, nothing kept why): a line on TradingView's pages every run, logs\tv-health.log
    try { & node (Join-Path $lab 'tv_health.mjs') 2>$null | Out-Null } catch {}

    $health = $null; $tries = 0
    for (; $tries -lt 3 -and -not $health; $tries++) {
        try { $health = Invoke-RestMethod "http://127.0.0.1:$Port/api/health" -TimeoutSec 10 } catch { $err = $_.Exception.Message }
    }
    $reason = $null
    if (-not $health) {
        $listen = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue).Count
        $reason = if ($listen) { "server holds $Port but did not answer /api/health in 3 x 10 s ($err)" } else { "no server on $Port" }
    } elseif ($health.workspace -and [IO.Path]::GetFullPath($health.workspace) -ne [IO.Path]::GetFullPath($root)) {
        exit 0   # another working copy owns the port; the launcher would refuse it too
    } elseif ($health.source_revision -ne $health.current_source_revision -or $health.data_revision -ne $health.current_data_revision) {
        $newest = Get-ChildItem -LiteralPath $lab -Filter *.py | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if ($newest -and ((Get-Date) - $newest.LastWriteTime).TotalSeconds -lt 60) { exit 0 }   # edits still going on
        $reason = "server runs outdated code or history (newest change: $($newest.Name) $($newest.LastWriteTime.ToString('HH:mm:ss')))"
    } elseif ($tries -gt 1) {
        Note "server answered only on try $tries (slow, not restarted)"
    }
    # operator 16.12: the voice and TradingView take their levels only from the hidden voice page — its keeper
    # (lab/voice_page.mjs, one instance holding 127.0.0.1:8748) is started again whenever it is gone
    if ($health -and -not @(Get-NetTCPConnection -LocalPort 8748 -State Listen -ErrorAction SilentlyContinue).Count) {
        try { Start-Process -FilePath 'node' -ArgumentList @('voice_page.mjs') -WorkingDirectory $lab -WindowStyle Hidden; Note 'voice page keeper started again' } catch { Note "voice page keeper: $($_.Exception.Message)" }
    }
    if (-not $reason) { exit 0 }

    Note "restart: $reason"
    $env:DRLAB_WATCHDOG = '1'
    $out = & (Join-Path $root 'start-dr-lab-23-5.ps1') -NoBrowser -Port $Port *>&1 | Out-String
    $after = $null
    try { $after = Invoke-RestMethod "http://127.0.0.1:$Port/api/health" -TimeoutSec 15 } catch {}
    Note $(if ($after -and $after.source_revision -eq $after.current_source_revision) { 'server answers with the current code' } else { "server still not right after the launcher; its output: $(($out -split "`r?`n" | Where-Object { $_.Trim() } | Select-Object -Last 4) -join ' | ')" })
} catch {
    Note "watchdog error: $($_.Exception.Message)"
} finally {
    $mutex.ReleaseMutex(); $mutex.Dispose()
}
