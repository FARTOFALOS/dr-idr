# Ярлык кружка «V» в папке «Автозагрузка» Windows и запуск сейчас. Убрать: -Remove.
param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$lnk = Join-Path ([Environment]::GetFolderPath('Startup')) 'Volatility V.lnk'
if ($Remove) { if (Test-Path -LiteralPath $lnk) { Remove-Item -LiteralPath $lnk }; 'Автозапуск кружка V убран'; return }
$exe = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
$s.TargetPath = $exe; $s.WorkingDirectory = $PSScriptRoot; $s.WindowStyle = 7
$s.Arguments = "-NoProfile -STA -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSScriptRoot\volatility-dot.ps1`""
$s.Save()
Start-Process explorer.exe -ArgumentList "`"$lnk`""
"Готово: $lnk"
