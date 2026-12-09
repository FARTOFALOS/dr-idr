# DR Lab 23.5 — the successor candidate of screen 24 (operator 19.10.2026: keep 24 as it works; put the new semantic
# contour on a copy, «не 24, а 23.5», on its own port). The desktop shortcut «DR Lab 23.5» points to start-dr-lab-23-5.cmd.
# Screen 24 on 127.0.0.1:8767 (main) is never touched. This branch's own server runs on 127.0.0.1:8735 (hidden, logs in
# this working copy's lab/.runtime) with the candidate trials (--integration). The history files are copied once from
# the main working copy's lab/.runtime (git-ignored, never published). The 23.5 shortcut may restart TradingView
# Desktop once if the candle channel is missing (operator 2026-11-10). -HistoryOnly never touches it. Idempotent.
# -Autostart (operator 04.12: «как только я запуском компьютера всегда включался 23.5 автоматически … в фоне»): the logon task
# «DR Lab 23.5 - autostart» runs this launcher hidden: TradingView with the candle channel, the server with live polling and
# voice, the daily NinjaTrader archive; no browser window and no prompt. Register it with autostart-dr-lab-23-5.ps1.
param([switch]$NoBrowser, [switch]$HistoryOnly, [switch]$Autostart, [string]$Page = '23-5/', [ValidateRange(1024,65535)][int]$Port = 8735)

$ErrorActionPreference = 'Stop'
if ($Autostart) { $NoBrowser = [switch]$true }
$root = $PSScriptRoot
$lab = Join-Path $root 'lab'
$runtime = Join-Path $lab '.runtime'
$base = "http://127.0.0.1:$port"

# Operator 09.12 («сервер часто перестаёт отвечать», nothing kept why): every line this launcher prints is also appended
# with the time to lab/.runtime/logs/launch.log (autostart, manual shortcut and the watchdog alike), rotated at 2 MB.
$launchLog = Join-Path $runtime 'logs\launch.log'
New-Item -ItemType Directory -Force -Path (Split-Path $launchLog) | Out-Null
if ((Test-Path -LiteralPath $launchLog) -and (Get-Item -LiteralPath $launchLog).Length -gt 2MB) { Move-Item -LiteralPath $launchLog -Destination "$launchLog.1" -Force }
$launchTag = "$(if ($Autostart) { 'autostart' } elseif ($env:DRLAB_WATCHDOG) { 'watchdog' } else { 'manual' }) pid $PID"
function Write-Host {
    param([Parameter(Position = 0)]$Object = '', $ForegroundColor)
    if ("$Object".Trim()) { try { Add-Content -LiteralPath $launchLog -Encoding utf8 -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [$launchTag] $("$Object".Trim())" } catch {} }
    if ($ForegroundColor) { Microsoft.PowerShell.Utility\Write-Host $Object -ForegroundColor $ForegroundColor } else { Microsoft.PowerShell.Utility\Write-Host $Object }
}
function Fail($msg) { Write-Host "  [!] $msg" -ForegroundColor Red; if (-not $NoBrowser) { Read-Host '  Enter — закрыть' }; exit 1 }

Write-Host ''
Write-Host '  DR Lab 23.5 · кандидат на смену экрана 24 (экран 24 не меняется)' -ForegroundColor Cyan
Write-Host ''

$python = Join-Path $env:LOCALAPPDATA 'Python\bin\python.exe'
if (-not (Test-Path -LiteralPath $python)) { Fail 'Не найден Python DR Lab' }
$env:PYTHONUTF8 = '1'
New-Item -ItemType Directory -Force -Path $runtime | Out-Null

# 1. The history base: a copy of the main working copy's files (built from the G3 tape; never published)
$common = & git -C $root rev-parse --git-common-dir
$commonPath = if ([IO.Path]::IsPathRooted($common)) { $common } else { Join-Path $root $common }
$sourceRoot = Split-Path ([IO.Path]::GetFullPath($commonPath)) -Parent
foreach ($inst in @('nq', 'es', 'ym')) {
    foreach ($file in @("boxes_$inst.npz", "boxes_$($inst)_meta.json", "market_$inst.npz", "market_$($inst)_meta.json")) {
        $target = Join-Path $runtime $file
        if (-not (Test-Path -LiteralPath $target)) {
            $source = Join-Path (Join-Path $sourceRoot 'lab\.runtime') $file
            if (-not (Test-Path -LiteralPath $source)) { Fail "Нет локальной истории: $file (сначала запустите DR Lab 24)" }
            Copy-Item -LiteralPath $source -Destination $target
        }
    }
}
# the walk-forward passport of «Сейчас» (lab/now24_validate.py): without it 23.5 said «проверка на истории не прогнана»
# where 24 says «путь не добавил к базе по времени»; kept current with the main working copy's
$validation = Join-Path (Join-Path $sourceRoot 'lab\.runtime') 'now24_validation.json'
if (Test-Path -LiteralPath $validation) {
    $targetValidation = Join-Path $runtime 'now24_validation.json'
    if ([IO.Path]::GetFullPath($validation) -ne [IO.Path]::GetFullPath($targetValidation)) { Copy-Item -LiteralPath $validation -Destination $targetValidation -Force }
}
else { Write-Host '  [!] Нет проверки «Сейчас» на истории (now24_validation.json): строка проверки будет «не прогнана»' -ForegroundColor Yellow }

# 2. TradingView Desktop with the candle channel (port 9222). Only the 23.5 launcher may restart the app.
$tvRoot = if ($env:TV_MCP_DIR) { $env:TV_MCP_DIR } else { Join-Path $env:USERPROFILE 'Claude\tradingview-mcp' }
$tvCli = Join-Path $tvRoot 'src\cli\index.js'

# Operator 09.12: the laptop started without internet; TradingView came up with no chart and nothing retried, so 23.5 kept
# old candles while the manual launch said «сервер уже работает». The launcher now waits for the network before it starts
# TradingView (autostart up to 10 min) and treats an open channel with no chart page as a missing channel.
function Wait-Network([int]$seconds) {
    for ($i = 0; $i -lt $seconds; $i += 5) {
        try {
            $c = [Net.Sockets.TcpClient]::new()
            $ok = $c.ConnectAsync('www.tradingview.com', 443).Wait(3000) -and $c.Connected
            $c.Dispose()
            if ($ok) { return $true }
        } catch {}
        if ($i -eq 0) { Write-Host '  [..] Нет интернета: жду сеть, потом TradingView' }
        Start-Sleep -Seconds 5
    }
    return $false
}
function Test-ChartPage {
    try {
        $pages = Invoke-RestMethod -Uri 'http://127.0.0.1:9222/json/list' -TimeoutSec 3
        return [bool]($pages | Where-Object { $_.type -eq 'page' -and $_.url -like '*tradingview.com/chart*' })
    } catch { return $false }
}

# 09.12: a chart page is not proof; the server is asked for candles (it starts before TradingView)
function Test-Candles {
    try { return (Invoke-RestMethod "$base/api/live/refresh?instrument=YM&session=RDR" -TimeoutSec 40).status -ne 'error' } catch { return $false }
}

function Start-CandleChannel {
    $cdp = $null
    try { $cdp = Invoke-RestMethod 'http://127.0.0.1:9222/json/version' -TimeoutSec 2 } catch {}
    if ($cdp) {
        if ($cdp.'User-Agent' -notmatch '\bTVDesktop/') {
            Write-Host '  [!] Канал 9222 занят другим приложением. Живые свечи TradingView пока недоступны.' -ForegroundColor Yellow
            return
        }
        # the chart may still be loading; an app that started offline shows no chart page at all
        $chart = $false
        for ($i = 0; $i -lt 20 -and -not ($chart = Test-ChartPage); $i++) { Start-Sleep -Seconds 1 }
        if ($chart -and (Test-Candles)) { Write-Host '  [ok] TradingView уже запущен с каналом для свечей'; return }
        if ($chart) { Write-Host '  [..] TradingView открыт с графиком, но свечи не отдаёт. Штатно перезапускаю приложение.' }
        else { Write-Host '  [..] TradingView открыт с каналом, но без графика (старт без сети). Штатно перезапускаю приложение.' }
    }
    if (-not (Test-Path -LiteralPath $tvCli)) {
        Write-Host "  [!] Не найден tradingview-mcp ($tvRoot): живое окно работать не будет, история работает" -ForegroundColor Yellow
        return
    }

    # Use the registered Store executable for both operations so the app keeps its signed-in profile.
    $tvPackage = Get-AppxPackage -Name TradingView.Desktop -ErrorAction SilentlyContinue | Select-Object -First 1
    $tvExe = if ($tvPackage) { Join-Path $tvPackage.InstallLocation 'TradingView.exe' }
    $running = @(Get-Process -Name TradingView -ErrorAction SilentlyContinue)
    if ($running.Count) {
        if (-not $tvExe -or @($running | Where-Object Path -ne $tvExe).Count) {
            Write-Host '  [!] Не удалось сопоставить открытый TradingView с установленным приложением. Живые свечи пока недоступны.' -ForegroundColor Yellow
            return
        }
        if (-not $cdp) { Write-Host '  [..] TradingView открыт без канала. Штатно перезапускаю приложение.' }
        # This is the installed app's own taskbar Exit command, routed to the existing instance.
        Start-Process -FilePath $tvExe -ArgumentList '--exit' -WindowStyle Hidden
        for ($i = 0; $i -lt 60; $i++) {
            if (-not (Get-Process -Name TradingView -ErrorAction SilentlyContinue)) { break }
            Start-Sleep -Milliseconds 250
        }
        if (Get-Process -Name TradingView -ErrorAction SilentlyContinue) {
            Write-Host '  [!] TradingView не завершил штатный выход. Живые свечи пока недоступны.' -ForegroundColor Yellow
            return
        }
    }

    Write-Host '  [..] Запускаю TradingView с каналом для свечей'
    if ($tvExe) {
        Start-Process -FilePath $tvExe -ArgumentList '--remote-debugging-port=9222'
    } else {
        & node $tvCli launch --no-kill | Out-Null
    }
    $ready = $false
    for ($i = 0; $i -lt 180; $i++) {
        Start-Sleep -Seconds 1
        if (Test-ChartPage) { $ready = $true; break }
    }
    if ($ready) { Write-Host '  [ok] TradingView запущен' } else { Write-Host '  [!] TradingView не открыл график за 3 минуты: живое окно покажет ошибку, история работает. Запустите 23.5 ещё раз.' -ForegroundColor Yellow }
}

# 3. This branch's server on its own port: an alive old process of this working copy is not the current build
# A busy server answers /api/health in 3+ s at times (09.12: 3.1–3.2 s while the page polls), so it gets three tries of
# 10 s. A process that still holds the port without answering is hung: it is restarted like an outdated one.
$health = $null
for ($i = 0; $i -lt 3 -and -not $health; $i++) {
    try { $health = Invoke-RestMethod "$base/api/health" -TimeoutSec 10 } catch {}
}
$hung = -not $health -and @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue).Count
if ($hung) { Write-Host "  [..] Порт $port занят, а сервер не отвечает: считаю его зависшим" }
if ($health -and (-not $health.workspace -or [IO.Path]::GetFullPath($health.workspace) -ne [IO.Path]::GetFullPath($root))) {
    Fail "Порт $port занят другой рабочей копией; ничего не изменено"
}
$expected = & $python -B (Join-Path $lab 'runtime_identity.py')
if ($hung -or ($health -and ($health.source_revision -ne $expected -or $health.data_revision -ne $health.current_data_revision -or -not $health.integration -or (-not $HistoryOnly -and -not $health.passive_live_refresh)))) {
    # the old server of this working copy (its /api/health named this folder) is restarted. Windows may report the owner
    # of the listening socket as PID 0 («System Idle Process»), so the server is found by its own command line
    # (server.py --port <port>, as started below); a real owner of the socket is added if it is python. Anything that is
    # not python is never stopped.
    $procs = @(Get-CimInstance Win32_Process -Filter "Name LIKE 'python%'" | Where-Object { $_.CommandLine -match 'server\.py' -and $_.CommandLine -match "--port\s+$port(\s|$)" })
    $owners = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique | Where-Object { $_ -gt 4 })
    foreach ($owner in $owners) {
        if (@($procs | ForEach-Object { $_.ProcessId }) -contains $owner) { continue }
        $p = Get-CimInstance Win32_Process -Filter "ProcessId = $owner"
        if (-not $p) { continue }
        if ($p.Name -notmatch '^python') { Fail "На порту $port чужой процесс (PID $owner, $($p.Name)); ничего не остановлено" }
        $procs += $p
    }
    if (-not $procs.Count) { Fail "Старый сервер 23.5 отвечает на $port, но его процесс не найден: закройте python в Диспетчере задач или перезагрузите компьютер" }
    Write-Host $(if ($hung) { '  [..] Перезапускаю зависший сервер 23.5' } else { '  [..] Останавливаю старый сервер 23.5 (код обновился)' })
    foreach ($p in $procs) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
    $gone = $false
    for ($i = 0; $i -lt 40 -and -not $gone; $i++) {
        Start-Sleep -Milliseconds 250
        try { Invoke-RestMethod "$base/api/health" -TimeoutSec 1 | Out-Null } catch { $gone = $true }
    }
    if (-not $gone) { Fail "Старый сервер 23.5 не остановился (PID $(@($procs | ForEach-Object { $_.ProcessId }) -join ', '))" }
    $health = $null
}
if ($health) {
    Write-Host '  [ok] Сервер 23.5 уже работает'
} else {
    for ($i = 0; $i -lt 30; $i++) {
        if (-not @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.OwningProcess -gt 4 }).Count) { break }
        Start-Sleep -Milliseconds 100
    }
    if (@(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.OwningProcess -gt 4 }).Count) { Fail "Порт $port занят, но сервер не ответил" }
    Write-Host '  [..] Запускаю сервер 23.5'
    # the stderr of the previous run is kept once (Start-Process truncates it); the server's own journal is logs\server-<port>.log
    $errLog = Join-Path $runtime "server$port.err.log"
    if ((Test-Path -LiteralPath $errLog) -and (Get-Item -LiteralPath $errLog).Length) { Move-Item -LiteralPath $errLog -Destination (Join-Path $runtime "server$port.err.prev.log") -Force -ErrorAction SilentlyContinue }
    $serverArgs = @('-u', '-B', 'server.py', '--port', "$port", '--integration')
    if (-not $HistoryOnly) { $serverArgs += '--passive-live-refresh' }
    Start-Process -FilePath $python -ArgumentList $serverArgs -WorkingDirectory $lab -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $runtime "server$port.out.log") -RedirectStandardError (Join-Path $runtime "server$port.err.log")
    for ($i = 0; $i -lt 120; $i++) {
        Start-Sleep -Milliseconds 500
        try { $health = Invoke-RestMethod "$base/api/health" -TimeoutSec 2; if ($health.integration) { break } } catch {}
    }
    if (-not $health -or -not $health.integration) { Fail "Сервер 23.5 не запустился; журнал $runtime\server$port.err.log" }
    Write-Host '  [ok] Сервер 23.5 запущен'
}
# 2 (after the server since 07.12). Operator 07.12: after the laptop was switched on 23.5 showed empty windows. Chrome
# restored the tab at 11:39:16, but the server waited for TradingView (up to 60 s) and came up at 11:40:20. The server needs
# no TradingView to answer (its live polling retries every 5 s), so it starts first and TradingView after it.
if ($HistoryOnly) {
    Write-Host '  [ok] Исторический запуск без изменения TradingView'
} else {
    # the network wait is outside the lock (09.12: two manual launches at 08:56 waited on the autostart's lock and did nothing)
    if (-not (Wait-Network $(if ($Autostart) { 600 } else { 60 }))) {
        Write-Host '  [!] Интернета нет: TradingView без сети не отдаст свечи. Запустите 23.5 ещё раз, когда сеть появится.' -ForegroundColor Yellow
    }
    $candleLaunch = [Threading.Mutex]::new($false, 'Local\DRLab235CandleLaunch')
    $ownsCandleLaunch = $false
    try {
        try { $ownsCandleLaunch = $candleLaunch.WaitOne([TimeSpan]::FromSeconds(85)) }
        catch [Threading.AbandonedMutexException] { $ownsCandleLaunch = $true }
        if ($ownsCandleLaunch) { Start-CandleChannel }
        else { Write-Host '  [!] Другой запуск 23.5 ещё ждёт TradingView.' -ForegroundColor Yellow }
    } catch {
        Write-Host "  [!] Канал свечей TradingView не запущен: $($_.Exception.Message)" -ForegroundColor Yellow
    } finally {
        if ($ownsCandleLaunch) { $candleLaunch.ReleaseMutex() }
        $candleLaunch.Dispose()
    }
}

# «Кластеры DR» solo (operator 04.12): a background watcher of TradingView's port 9222 — the eye of «Кластеры DR» on hides the
# other indicators of its pane, off brings them back (lab/tv_solo.mjs; one instance, it holds 127.0.0.1:8749)
if (-not $HistoryOnly) {
    try { Start-Process -FilePath 'node' -ArgumentList @('tv_solo.mjs') -WorkingDirectory $lab -WindowStyle Hidden }
    catch { Write-Host "  [!] Наблюдатель кластеров не запущен: $($_.Exception.Message)" -ForegroundColor Yellow }
    # the hidden voice page (operator 04.12: the blue 70 % / 50 % are said even with no 23.5 open; lab/voice_page.mjs,
    # one headless Edge on its own profile, one instance on 127.0.0.1:8748)
    try { Start-Process -FilePath 'node' -ArgumentList @('voice_page.mjs') -WorkingDirectory $lab -WindowStyle Hidden }
    catch { Write-Host "  [!] Скрытая страница голоса не запущена: $($_.Exception.Message)" -ForegroundColor Yellow }
    # the crosshair of TradingView in 23.5 (operator 09.12: «вожу мышкой по TradingView … то же самое … курсором на 23.5»);
    # tv-palette/tools/cursor-bridge.mjs only reads TradingView, one instance on 127.0.0.1:8747 (a second start exits)
    $tvCursor = Join-Path (Split-Path $PSScriptRoot -Parent) 'tv-palette\tools\cursor-bridge.mjs'
    if (Test-Path -LiteralPath $tvCursor) {
        try { Start-Process -FilePath 'node' -ArgumentList @('tools\cursor-bridge.mjs') -WorkingDirectory (Split-Path (Split-Path $tvCursor -Parent) -Parent) -WindowStyle Hidden }
        catch { Write-Host "  [!] Крестик из TradingView не запущен: $($_.Exception.Message)" -ForegroundColor Yellow }
    }
}
# 09.12: the end check is whether candles actually come, not whether processes exist
if (-not $HistoryOnly) {
    $live = $null
    try { $live = Invoke-RestMethod "$base/api/live/refresh?instrument=YM&session=RDR" -TimeoutSec 40 } catch {}
    if ($live -and $live.status -ne 'error') { Write-Host "  [ok] Свечи из TradingView идут (YM, $($live.fetched_at))" }
    else { Write-Host "  [!] Свечи из TradingView не пришли: $(if ($live) { $live.message } else { 'сервер не ответил' })" -ForegroundColor Yellow }
}
Write-Host "  [ok] $base/$Page"
if (-not $NoBrowser) { Start-Process ($base + '/' + $Page) }
if ((-not $NoBrowser -or $Autostart) -and -not $HistoryOnly -and $Page -match '^23-5/?(?:[?#]|$)') {
    try {
        $archivePython = Join-Path (Split-Path $python) 'pythonw.exe'
        if (-not (Test-Path -LiteralPath $archivePython)) { $archivePython = $python }
        Start-Process -FilePath $archivePython -ArgumentList @('-B', 'nt_market_archive.py', '--launch-daily') -WorkingDirectory $lab -WindowStyle Hidden
    } catch {
        Write-Warning "NinjaTrader archive: $($_.Exception.Message)"
    }
}
