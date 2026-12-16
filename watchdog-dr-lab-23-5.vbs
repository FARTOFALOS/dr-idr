' started by the task ?DR Lab 23.5 - watchdog? (watchdog-dr-lab-23-5.ps1 -Register); runs the check with no window
CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""C:\Users\Admin\Claude\dr-idr\watchdog-dr-lab-23-5.ps1""", 0, True
