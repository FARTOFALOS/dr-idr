# Disable the former periodic jobs. The 23.5 desktop launch now starts both collectors.
$ErrorActionPreference = 'Stop'
foreach ($name in @('DR Lab - NinjaTrader minute archive', 'DR Lab - trade journal')) {
    $task = Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
    if ($task -and $task.State -ne 'Disabled') {
        Disable-ScheduledTask -InputObject $task | Out-Null
    }
}
Get-ScheduledTask | Where-Object TaskName -In @('DR Lab - NinjaTrader minute archive', 'DR Lab - trade journal') |
    Select-Object TaskName, State
