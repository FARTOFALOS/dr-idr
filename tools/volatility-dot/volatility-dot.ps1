# Кружок «V» рядом с кнопкой «23.5 ⇄ TV»: кнопка Volatility обычного 23.5 (сервер 127.0.0.1:8735). Оператор 23.12.2026.
#   бледно-зелёный — ждёт всплеск; бледно-красный — выключена, нет свечей или сервер не отвечает (словами — при наведении).
# Клик по красному: включить сразу по NQ, мерку берёт сервер (lab/volatility.py). Клик по зелёному: выключить.
# Квадратик справа виден, пока V зелёная: клик поднимает окна 23.5 с прямоугольником в руках; автоматика ждёт, пока он не обведёт свой рейндж.
# Кнопку «23.5 ⇄ TV» не меняет: только читает, где стоит её окно. TradingView не трогает. Автозапуск: install-autostart.ps1.

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, System.Net.Http
Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class V {
  public delegate bool EnumProc(IntPtr h, IntPtr p);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  public static IntPtr Find(string title, string cls, bool prefix) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((h, p) => {
      if (!IsWindowVisible(h)) return true;
      var s = new StringBuilder(256); GetWindowText(h, s, 256); string t = s.ToString();
      if (prefix ? !t.StartsWith(title) : t != title) return true;
      var c = new StringBuilder(256); GetClassName(h, c, 256);
      if (!c.ToString().StartsWith(cls)) return true;
      found = h; return false; }, IntPtr.Zero);
    return found;
  }
  public static List<IntPtr> All(string prefix, string cls) {
    var l = new List<IntPtr>();
    EnumWindows((h, p) => { if (!IsWindowVisible(h)) return true; var s = new StringBuilder(256); GetWindowText(h, s, 256); var c = new StringBuilder(256); GetClassName(h, c, 256);
      if (s.ToString().StartsWith(prefix) && c.ToString().StartsWith(cls)) l.Add(h); return true; }, IntPtr.Zero);
    return l;
  }
  public static int[] Rect(IntPtr h) { RECT r; if (h == IntPtr.Zero || !GetWindowRect(h, out r)) return null; return new[] { r.L, r.T, r.R, r.B }; }
  public static void Front(IntPtr h) { if (IsIconic(h)) ShowWindow(h, 9); SetForegroundWindow(h); }
}
"@

$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$log = Join-Path $dir '..\..\lab\.runtime\logs\volatility-dot.log'
function Log($m) { try { Add-Content $log ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $m) -Encoding UTF8 } catch {} }

$mtx = New-Object System.Threading.Mutex($false, 'Local\Volatility_V_Dot')
if (-not $mtx.WaitOne(0)) { exit }

$api = 'http://127.0.0.1:8735/api/volatility'
$http = New-Object System.Net.Http.HttpClient; $http.Timeout = [TimeSpan]::FromSeconds(5)
$green = [Drawing.Color]::FromArgb(150, 205, 170); $red = [Drawing.Color]::FromArgb(222, 160, 160); $amber = [Drawing.Color]::FromArgb(236, 205, 130)

$script:s = $null; $script:up = $false; $script:task = $null; $script:post = $null

$form = New-Object System.Windows.Forms.Form
$form.FormBorderStyle = 'None'; $form.ShowInTaskbar = $false; $form.TopMost = $true; $form.StartPosition = 'Manual'
$form.MinimumSize = New-Object Drawing.Size(1, 1); $form.Text = 'Volatility V'; $form.BackColor = $red; $form.Opacity = 0.88
$form.Cursor = [System.Windows.Forms.Cursors]::Hand
$form.Location = New-Object Drawing.Point(122, 2)
$form.add_Shown({
  $form.Size = New-Object Drawing.Size(30, 30)
  $g = New-Object Drawing.Drawing2D.GraphicsPath; $g.AddEllipse(0, 0, 29, 29); $form.Region = New-Object Drawing.Region($g); Follow })
$font = New-Object Drawing.Font('Segoe UI', 11, [Drawing.FontStyle]::Bold)
$ink = New-Object Drawing.SolidBrush([Drawing.Color]::FromArgb(35, 38, 45))
$fmt = New-Object Drawing.StringFormat; $fmt.Alignment = 'Center'; $fmt.LineAlignment = 'Center'
$form.add_Paint({ param($o, $e) $e.Graphics.TextRenderingHint = 'AntiAlias'; $e.Graphics.DrawString('V', $font, $ink, (New-Object Drawing.RectangleF(0, 1, 30, 29)), $fmt) })
$tip = New-Object System.Windows.Forms.ToolTip; $tip.AutoPopDelay = 15000

$sq = New-Object System.Windows.Forms.Form              # квадратик «обвести самому»
$sq.FormBorderStyle = 'None'; $sq.ShowInTaskbar = $false; $sq.TopMost = $true; $sq.StartPosition = 'Manual'; $sq.Text = 'Volatility box'
$sq.MinimumSize = New-Object Drawing.Size(1, 1); $sq.BackColor = [Drawing.Color]::FromArgb(40, 45, 56); $sq.Opacity = 0.88; $sq.Cursor = [System.Windows.Forms.Cursors]::Hand
$sq.add_Shown({ $sq.Size = New-Object Drawing.Size(24, 24) })
$sq.add_Paint({ param($o, $e) $c = if ((Get-Date) -lt $script:sqUntil) { $amber } elseif ($script:s -and $script:s.box) { $green } else { [Drawing.Color]::FromArgb(200, 205, 215) }
  $pen = New-Object Drawing.Pen($c, 2); $e.Graphics.DrawRectangle($pen, 6, 7, 12, 10); $pen.Dispose() })
$script:sqUntil = [DateTime]::MinValue; $script:sqId = $null; $script:sqKey = ''
$sq.add_MouseClick({ param($o, $e) if ($e.Button -eq 'Left') { try { $script:sqId = $script:s.id; $script:sqUntil = (Get-Date).AddMinutes(3); Draw-Self; Square } catch { Log ('ошибка: ' + $_.Exception.Message) } } })
function Square {                                       # серый — автоматика, жёлтый — прямоугольник в руках, зелёный — ждёт по обведённому
  $on = [bool]($script:up -and $script:s -and $script:s.on)
  if ($script:s -and $script:s.id -ne $script:sqId) { $script:sqUntil = [DateTime]::MinValue }
  if ($on) { $p = New-Object Drawing.Point(($form.Left + 36), ($form.Top + 3)); if ($sq.Location -ne $p) { $sq.Location = $p } }
  if ($sq.Visible -ne $on) { if ($on) { $sq.Show($form) } else { $sq.Hide() } }
  $k = "$((Get-Date) -lt $script:sqUntil) $($script:s.box)"
  if ($k -ne $script:sqKey) { $script:sqKey = $k; $sq.Invalidate(); $tip.SetToolTip($sq, $(if ($script:s.box) { 'Ждёт по вашему прямоугольнику. Нажмите, чтобы обвести другой рейндж.' } else { 'Меряет сама, по последним минутам. Нажмите, чтобы обвести свой рейндж.' })) }
}
function Follow {                                       # справа от кнопки «23.5 ⇄ TV»; у края экрана — слева от неё
  $r = [V]::Rect([V]::Find('DR Switch 23.5-TV', 'WindowsForms', $false))
  if (-not $r) { return }
  $b = [System.Windows.Forms.Screen]::FromPoint((New-Object Drawing.Point($r[0], $r[1]))).Bounds
  $x = $r[2] + 6; if ($x + 30 -gt $b.Right) { $x = $r[0] - 36 }
  $y = $r[1] + [int](($r[3] - $r[1] - 30) / 2)
  if ($form.Left -ne $x -or $form.Top -ne $y) { $form.Location = New-Object Drawing.Point($x, $y) }
}
function Paint-State {
  $on = $script:up -and $script:s -and $script:s.on -and -not $script:s.stale
  $c = if ($on) { $green } else { $red }
  if ($form.BackColor -ne $c) { $form.BackColor = $c }
  $t = if (-not $script:up) { 'Volatility: сервер 23.5 не отвечает.' }
       elseif ($script:s.on -and $script:s.stale) { 'Volatility включена, но свечи не идут.' }
       elseif ($script:s.on) { "Volatility ждёт · $($script:s.instrument). $($script:s.say) Нажмите, чтобы выключить." }
       elseif ($script:s.call) { "Volatility выключена. Последний звонок: $($script:s.call.text). Нажмите, чтобы ждать сильный ход на NQ." }
       else { 'Volatility выключена. Нажмите, чтобы ждать сильный ход на NQ.' }
  if ($tip.GetToolTip($form) -ne $t) { $tip.SetToolTip($form, $t) }
}
function Take($task) {                                  # ответ сервера -> состояние; нет ответа -> сервер 23.5 не работает
  try { $script:s = $task.Result.Content.ReadAsStringAsync().Result | ConvertFrom-Json; $script:up = $task.Result.IsSuccessStatusCode } catch { $script:up = $false }
  Paint-State
  if ($script:up -and $script:s.refused) { Log ('отказ: ' + $script:s.refused); $tip.Show('Volatility не включена. ' + $script:s.refused, $form, 0, 34, 7000) }
}
function Show-Page {                                    # поднять окна обычного 23.5 на их мониторах
  foreach ($h in [V]::All('DR Lab · 23.5', 'Chrome_WidgetWin')) { [V]::Front($h) }
}
function Send($json) { $script:post = $http.PostAsync($api, (New-Object System.Net.Http.StringContent($json, [Text.Encoding]::UTF8, 'application/json'))) }
function Auto-On {
  if ($script:post) { return }
  Send '{"cmd":"auto","instrument":"NQ"}'; Log 'включаю'
}
function Draw-Self {
  if (-not $script:up -or $script:post) { return }
  Send '{"cmd":"draw"}'; Log 'квадратик: прямоугольник в руки'; Show-Page
}
function Click-Dot {
  try {
    if (-not $script:up) { return }
    if ($script:s.on) {
      if (-not $script:post) {
        $body = New-Object System.Net.Http.StringContent('{"cmd":"off"}', [Text.Encoding]::UTF8, 'application/json')
        $script:post = $http.PostAsync($api, $body); Log 'выключаю ожидание'
      }
      return
    }
    Auto-On
  } catch { Log ('ошибка: ' + $_.Exception.Message) }
}
$form.add_MouseClick({ param($o, $e) if ($e.Button -eq 'Left') { Click-Dot } })
$menu = New-Object System.Windows.Forms.ContextMenuStrip
[void]$menu.Items.Add('Обвести рейндж самому', $null, { try { Draw-Self } catch { Log $_.Exception.Message } })
[void]$menu.Items.Add('Показать 23.5', $null, { try { if ($script:up) { Show-Page } } catch { Log $_.Exception.Message } })
[void]$menu.Items.Add('Закрыть кружок', $null, { $form.Close() })
$form.ContextMenuStrip = $menu

$script:n = 0
$timer = New-Object System.Windows.Forms.Timer; $timer.Interval = 400
$timer.add_Tick({
  try {
    $script:n++; Follow; Square
    if ($script:post -and $script:post.IsCompleted) { Take $script:post; $script:post = $null; $script:task = $null }
    if ($script:task -and $script:task.IsCompleted) { Take $script:task; $script:task = $null }
    if ($script:n % 5 -eq 0) { $form.TopMost = $true; if (-not $script:task -and -not $script:post) { $script:task = $http.GetAsync($api) } }
  } catch { Log ('ошибка: ' + $_.Exception.Message) }
})
$timer.Start(); $script:task = $http.GetAsync($api); Paint-State; Log 'старт'
[System.Windows.Forms.Application]::Run($form)
Log 'закрыт'; $mtx.ReleaseMutex()
