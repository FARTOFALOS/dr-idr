# Кнопка «23.5 ⇄ TradingView»: маленькая кнопка поверх всех окон.
# Нажатие поднимает наверх ту группу окон, которая сейчас ниже (23.5 или TradingView),
# каждое окно остаётся на своём мониторе и в своём режиме (полный экран, развёрнуто).
# Ничего не закрывает и не перезапускает: мост 70/50 и порт 9222 не затрагиваются.
# Настройки: config.json рядом со скриптом. Позиция кнопки: state.json рядом со скриптом.

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes

Add-Type @"
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class W {
  public delegate bool EnumProc(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr p);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool f);
  [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  public static List<IntPtr> TopLevel() {
    var l = new List<IntPtr>();
    EnumWindows((h, p) => { if (IsWindowVisible(h) && GetWindow(h, 4) == IntPtr.Zero) l.Add(h); return true; }, IntPtr.Zero);
    return l; // порядок EnumWindows = порядок по глубине, сверху вниз
  }
  public static string Title(IntPtr h) { var s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }
  public static uint Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }
  // Поднять окно наверх, даже если Windows против «кражи фокуса».
  public static void Raise(IntPtr h, bool restore) {
    if (IsIconic(h)) { if (!restore) return; ShowWindow(h, 9); }
    IntPtr fg = GetForegroundWindow();
    uint t1 = GetCurrentThreadId(); uint dummy; uint t2 = GetWindowThreadProcessId(fg, out dummy);
    if (t1 != t2) AttachThreadInput(t1, t2, true);
    SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010 | 0x0040); // HWND_TOP, без сдвига/размера/активации
    BringWindowToTop(h);
    SetForegroundWindow(h);
    if (t1 != t2) AttachThreadInput(t1, t2, false);
  }
}
"@

$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$cfgPath = Join-Path $dir 'config.json'
$statePath = Join-Path $dir 'state.json'
$logPath = Join-Path $dir 'switch.log'

$cfg = [pscustomobject]@{
  # TradingView: окна процесса TradingView (настольное приложение).
  tvProcess    = 'TradingView'
  tvTitle      = ''           # доп. фильтр по заголовку (регулярка), пусто = любые
  # 23.5: окна браузера, у которых заголовок подходит под регулярку.
  b235Process  = 'chrome|msedge'
  b235Title    = '23\.5|DR Lab'
  b235Exclude  = 'voice|голос'  # скрытая голосовая страница: никогда не трогаем
  restoreMinimizedTV = $true    # свёрнутые окна TradingView разворачивать
  restoreMinimized235 = $false  # свёрнутые окна 23.5 разворачивать (у владельца в config.json = true)
  fullscreenLeft235 = $true     # окно 23.5 на левом мониторе всегда в полноэкранном режиме (F11)
  b235Url      = 'http://127.0.0.1:8735/23-5/'  # если в окне 23.5 нет вкладки 23.5, открыть этот адрес новой вкладкой
}
if (Test-Path $cfgPath) {
  $j = Get-Content $cfgPath -Raw -Encoding UTF8 | ConvertFrom-Json
  foreach ($p in $j.PSObject.Properties) { $cfg | Add-Member -Force -NotePropertyName $p.Name -NotePropertyValue $p.Value }
}

function Log($m) { try { Add-Content -Path $logPath -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $m) -Encoding UTF8 } catch {} }

$procName = @{}
function ProcOf($h) {
  $pid_ = [W]::Pid($h)
  if (-not $procName.ContainsKey($pid_)) {
    try { $procName[$pid_] = (Get-Process -Id $pid_).ProcessName } catch { $procName[$pid_] = '' }
  }
  $procName[$pid_]
}

# Окна браузера, которые кнопка уже считала окнами 23.5 (дескрипторы живут, пока окно открыто).
# Список хранится в known.json, чтобы перезапуск кнопки его не терял.
$knownPath = Join-Path $dir 'known.json'
$script:known = New-Object 'System.Collections.Generic.HashSet[long]'
if (Test-Path $knownPath) { try { $arr = ConvertFrom-Json (Get-Content $knownPath -Raw); foreach ($v in $arr) { [void]$script:known.Add([long]$v) } } catch {} }
function Save-Known { try { ConvertTo-Json -InputObject @($script:known) -Compress | Set-Content $knownPath -Encoding ASCII } catch {} }

function Groups {
  $changed = $script:known.RemoveWhere([Predicate[long]]{ param($v) -not [W]::IsWindow([IntPtr]$v) }) -gt 0
  $tv = New-Object System.Collections.Generic.List[IntPtr]
  $bi = New-Object System.Collections.Generic.List[object]    # (глубина, окно) окон 23.5
  $spare = New-Object System.Collections.Generic.List[object] # прочие окна браузера, не свёрнутые
  $firstTv = -1; $i = 0
  foreach ($h in [W]::TopLevel()) {
    $t = [W]::Title($h)
    if ($t -eq '') { $i++; continue }
    $p = ProcOf $h
    if ($p -match "^($($cfg.tvProcess))$" -and ($cfg.tvTitle -eq '' -or $t -match $cfg.tvTitle)) {
      $tv.Add($h); if ($firstTv -lt 0 -and -not [W]::IsIconic($h)) { $firstTv = $i }
    } elseif ($p -match "^($($cfg.b235Process))$" -and -not ($cfg.b235Exclude -and $t -match $cfg.b235Exclude)) {
      $ic = [W]::IsIconic($h)
      # Окно, хоть раз показавшее 23.5, остаётся окном 23.5 и после перехода в нём на другую страницу:
      # иначе кнопка его теряет и экран остаётся на TradingView (баг 17.12).
      if ($t -match $cfg.b235Title -or $script:known.Contains([long]$h)) {
        if ($script:known.Add([long]$h)) { $changed = $true }
        if ($cfg.restoreMinimized235 -or -not $ic) { $bi.Add(@($i, $h)) }
      } elseif (-not $ic) { $spare.Add(@($i, $h)) }
    }
    $i++
  }
  # Запасное правило: на мониторе, где есть TradingView, но нет окна 23.5, окном 23.5 считается
  # верхнее окно браузера этого монитора (кнопку запустили, когда 23.5 там уже был на другой странице).
  $have = @{}; foreach ($x in $bi) { $have[[System.Windows.Forms.Screen]::FromHandle($x[1]).DeviceName] = 1 }
  foreach ($h in $tv) {
    $dev = [System.Windows.Forms.Screen]::FromHandle($h).DeviceName
    if ($have.ContainsKey($dev)) { continue }
    foreach ($x in $spare) {
      if ([System.Windows.Forms.Screen]::FromHandle($x[1]).DeviceName -eq $dev) {
        $bi.Add($x); [void]$script:known.Add([long]$x[1]); $changed = $true; $have[$dev] = 1
        Log ("окно браузера на {0} принято за 23.5: '{1}'" -f $dev, [W]::Title($x[1])); break
      }
    }
  }
  if ($changed) { Save-Known }
  $b = New-Object System.Collections.Generic.List[IntPtr]; $firstB = -1
  foreach ($x in @($bi | Sort-Object { $_[0] })) {
    $b.Add($x[1]); if ($firstB -lt 0 -and -not [W]::IsIconic($x[1])) { $firstB = $x[0] }
  }
  [pscustomobject]@{ tv = $tv; b = $b; firstTv = $firstTv; firstB = $firstB }
}

function Show-Group($list, $restore) {
  # поднимаем в обратном порядке, чтобы взаимный порядок окон группы сохранился
  $arr = @($list); [array]::Reverse($arr)
  foreach ($h in $arr) { [W]::Raise($h, $restore) }
}

# Окно 23.5 на самом левом мониторе: если оно не во весь монитор, нажать ему F11.
function Ensure-LeftFullscreen($list) {
  if (-not $cfg.fullscreenLeft235) { return }
  $best = [IntPtr]::Zero; $bx = [int]::MaxValue
  foreach ($h in @($list)) {
    if ([W]::IsIconic($h)) { continue }
    $sc = [System.Windows.Forms.Screen]::FromHandle($h)
    if ($sc.Bounds.X -lt $bx) { $bx = $sc.Bounds.X; $best = $h }
  }
  if ($best -eq [IntPtr]::Zero) { return }
  # F11 только самому 23.5: если в левом окне сейчас другая страница, полный экран ей не навязываем.
  if ([W]::Title($best) -notmatch $cfg.b235Title) { Log "23.5 слева на другой странице: F11 не нажат"; return }
  $sc = [System.Windows.Forms.Screen]::FromHandle($best); $r = New-Object W+RECT
  [void][W]::GetWindowRect($best, [ref]$r)
  # полный экран = ровно границы монитора; развёрнутое окно Windows выходит на 8 px за край, поэтому сравниваем точно
  $full = ($r.L -eq $sc.Bounds.Left -and $r.T -eq $sc.Bounds.Top -and $r.R -eq $sc.Bounds.Right -and $r.B -eq $sc.Bounds.Bottom)
  if ($full) { return }
  [W]::Raise($best, $false); Start-Sleep -Milliseconds 150
  if ([W]::GetForegroundWindow() -eq $best) { [System.Windows.Forms.SendKeys]::SendWait('{F11}'); Log "23.5 слева: F11 (полный экран)" }
  else { Log "23.5 слева: не в фокусе, F11 не нажат" }
}

# Окно 23.5 показывает другую вкладку или страницу -> вернуть в нём сам 23.5 (оператор 17.12: кнопка «23.5»
# всегда ведёт на страницу DR Lab, а не на ту вкладку браузера, что открыта сейчас).
# Сначала ищем вкладку 23.5 в этом окне и выбираем её (UI Automation, без клавиш). Если такой вкладки нет —
# открываем 23.5 новой вкладкой этого окна (Ctrl+T, адрес b235Url, Enter), только если окно точно в фокусе.
function Select-235Tab($h) {
  try {
    $w = [Windows.Automation.AutomationElement]::FromHandle($h)
    $tc = New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::TabItem)
    foreach ($t in $w.FindAll([Windows.Automation.TreeScope]::Descendants, $tc)) {
      $n = $t.Current.Name
      if ($n -match $cfg.b235Title -and -not ($cfg.b235Exclude -and $n -match $cfg.b235Exclude)) {
        $t.GetCurrentPattern([Windows.Automation.SelectionItemPattern]::Pattern).Select()
        Log "вкладка 23.5 выбрана: '$n'"; return $true
      }
    }
  } catch { Log ("вкладка 23.5: " + $_.Exception.Message) }
  $false
}
function Open-235Tab($h) {
  if (-not $cfg.b235Url) { return }
  [W]::Raise($h, $true); Start-Sleep -Milliseconds 150
  if ([W]::GetForegroundWindow() -ne $h) { Log "нет вкладки 23.5, окно не в фокусе: новая не открыта"; return }
  [System.Windows.Forms.SendKeys]::SendWait('^t'); Start-Sleep -Milliseconds 250
  if ([W]::GetForegroundWindow() -ne $h) { Log "нет вкладки 23.5: фокус ушёл, адрес не введён"; return }
  # адрес вставляем в строку адреса через UI Automation: набор клавишами зависит от раскладки (русская его ломает)
  try {
    $f = [Windows.Automation.AutomationElement]::FocusedElement
    $f.GetCurrentPattern([Windows.Automation.ValuePattern]::Pattern).SetValue($cfg.b235Url)
    [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
    Log ("нет вкладки 23.5: открыта новая " + $cfg.b235Url)
  } catch { Log ("нет вкладки 23.5: адрес не вставлен: " + $_.Exception.Message) }
}
function Ensure-235Page($list) {
  foreach ($h in @($list)) {
    if ([W]::Title($h) -match $cfg.b235Title) { continue }
    if (-not (Select-235Tab $h)) { Open-235Tab $h }
  }
  Start-Sleep -Milliseconds 200  # заголовок окна успевает смениться до проверки F11
}

function Show-235($g) {
  Ensure-235Page $g.b
  Show-Group $g.b $cfg.restoreMinimized235
  Ensure-LeftFullscreen $g.b
}

function Toggle {
  try {
    $g = Groups
    # Какая группа сейчас сверху? Сравниваем глубину самого верхнего окна каждой группы.
    $tvOnTop = ($g.firstTv -ge 0) -and ($g.firstB -lt 0 -or $g.firstTv -lt $g.firstB)
    if ($tvOnTop) {
      if ($g.b.Count -eq 0) { Log "нет окон 23.5"; Flash 'нет 23.5'; return }
      Show-235 $g; Log ("-> 23.5 ({0} окон)" -f $g.b.Count); Set-Label '23.5'
    } else {
      if ($g.tv.Count -eq 0) { Log "нет окон TradingView"; Flash 'нет TV'; return }
      Show-Group $g.tv $cfg.restoreMinimizedTV; Log ("-> TV ({0} окон)" -f $g.tv.Count); Set-Label 'TV'
    }
    $form.TopMost = $false; $form.TopMost = $true  # кнопка остаётся поверх
  } catch { Log ("ошибка: " + $_.Exception.Message) }
}

# ---------- кнопка ----------
$form = New-Object System.Windows.Forms.Form
$form.FormBorderStyle = 'None'
$form.ShowInTaskbar = $false
$form.TopMost = $true
$form.StartPosition = 'Manual'
$form.Size = New-Object System.Drawing.Size(96, 30)
$form.BackColor = [System.Drawing.Color]::FromArgb(30, 34, 45)
$form.Opacity = 0.88
$form.Text = 'DR Switch 23.5-TV'

$x = 20; $y = 2
if (Test-Path $statePath) { try { $s = Get-Content $statePath -Raw | ConvertFrom-Json; $x = [int]$s.x; $y = [int]$s.y } catch {} }
# если сохранённое место за пределами экранов — вернуть в угол основного
$ok = $false
foreach ($sc in [System.Windows.Forms.Screen]::AllScreens) { if ($sc.WorkingArea.Contains($x + 10, $y + 10) -or $sc.Bounds.Contains($x + 10, $y + 10)) { $ok = $true } }
if (-not $ok) { $x = 20; $y = 2 }
$form.Location = New-Object System.Drawing.Point($x, $y)

$lbl = New-Object System.Windows.Forms.Label
$lbl.Dock = 'Fill'
$lbl.TextAlign = 'MiddleCenter'
$lbl.ForeColor = [System.Drawing.Color]::FromArgb(220, 225, 235)
$lbl.Font = New-Object System.Drawing.Font('Segoe UI', 10, [System.Drawing.FontStyle]::Bold)
$lbl.Text = '⇄'
$lbl.Cursor = [System.Windows.Forms.Cursors]::Hand
$form.Controls.Add($lbl)

# Надпись = куда переключит клик. На экране 23.5 (тёмный) -> белая кнопка «TV»;
# на экране TradingView (светлый) -> тёмная кнопка «23.5».
$script:shown = ''
function Set-Label($now) {
  if ($script:shown -eq $now) { return }
  $script:shown = $now
  if ($now -eq 'TV') {
    $lbl.Text = '23.5'
    $form.BackColor = [System.Drawing.Color]::FromArgb(20, 22, 28); $lbl.ForeColor = [System.Drawing.Color]::White
  } else {
    $lbl.Text = 'TV'
    $form.BackColor = [System.Drawing.Color]::White; $lbl.ForeColor = [System.Drawing.Color]::FromArgb(20, 22, 28)
  }
}
function Flash($t) { $old = $lbl.Text; $lbl.Text = $t; $tm = New-Object System.Windows.Forms.Timer; $tm.Interval = 1500; $l = $lbl; $tm.add_Tick({ $l.Text = $old; $this.Stop() }.GetNewClosure()); $tm.Start() }

# перетаскивание: зажать и тянуть; короткий клик = переключить; правый клик = меню
$script:down = $null; $script:moved = $false
$lbl.add_MouseDown({ param($s, $e) if ($e.Button -eq 'Left') { $script:down = [System.Windows.Forms.Control]::MousePosition; $script:start = $form.Location; $script:moved = $false } })
$lbl.add_MouseMove({ param($s, $e)
  if ($script:down) {
    $p = [System.Windows.Forms.Control]::MousePosition
    $dx = $p.X - $script:down.X; $dy = $p.Y - $script:down.Y
    if ([math]::Abs($dx) + [math]::Abs($dy) -gt 4) { $script:moved = $true }
    if ($script:moved) { $form.Location = New-Object System.Drawing.Point(($script:start.X + $dx), ($script:start.Y + $dy)) }
  } })
$lbl.add_MouseUp({ param($s, $e)
  if ($e.Button -ne 'Left') { return }
  $script:down = $null
  if ($script:moved) { @{ x = $form.Location.X; y = $form.Location.Y } | ConvertTo-Json | Set-Content $statePath -Encoding UTF8 }
  else { Toggle } })
$lbl.add_MouseEnter({ $form.Opacity = 1.0 })
$lbl.add_MouseLeave({ $form.Opacity = 0.88 })

$menu = New-Object System.Windows.Forms.ContextMenuStrip
[void]$menu.Items.Add('Показать 23.5', $null, { $g = Groups; Show-235 $g; Set-Label '23.5' })
[void]$menu.Items.Add('Показать TradingView', $null, { $g = Groups; Show-Group $g.tv $cfg.restoreMinimizedTV; Set-Label 'TV' })
[void]$menu.Items.Add('Закрыть кнопку', $null, { $form.Close() })
$lbl.ContextMenuStrip = $menu

# раз в 2 с подправляем надпись по факту и держим кнопку поверх (полноэкранные окна её не перекроют)
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 2000
$timer.add_Tick({
  try {
    $g = Groups
    if ($g.firstTv -ge 0 -and ($g.firstB -lt 0 -or $g.firstTv -lt $g.firstB)) { Set-Label 'TV' } else { Set-Label '23.5' }
    $form.TopMost = $true
  } catch {} })
$timer.Start()

# только один экземпляр
$mtx = New-Object System.Threading.Mutex($false, 'Global\DR_Switch_235_TV')
if (-not $mtx.WaitOne(0)) { exit }
Log "старт"
[System.Windows.Forms.Application]::Run($form)
$mtx.ReleaseMutex()
