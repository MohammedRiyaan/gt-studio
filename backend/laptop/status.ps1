# The Status icon: is the worker running, what is it doing, and is everything else fine?

. "$PSScriptRoot\common.ps1"

Write-Host "`nSchool Video Maker on this laptop`n"
$task = Get-Task $WorkerTask
$isOn = $task -and $task.State -ne "Disabled"
if (Get-Worker) {
    # worker.py has this folder only while it makes a video
    if (Test-Path "$Backend\output\worker\job") { Show-Good "Running, and making a video right now" }
    else { Show-Good "Running, and waiting for the next video" }
}
elseif ($isOn) { Show-Bad "Not running. Windows tries to start it every minute. The last lines below may say why." }
elseif ($task) { Show-Note "Switched off. Use the Start icon to switch it on." }
else { Show-Bad "This laptop isn't set up yet. Double-click $PSScriptRoot\setup.cmd" }
if ((Get-Worker) -and -not $isOn) { Show-Note "It will not start by itself after a restart. The Start icon changes that." }

if (Test-NetConnection "www.google.com" -Port 443 -InformationLevel Quiet -WarningAction SilentlyContinue) { Show-Good "Internet" }
else { Show-Bad "No internet. The video maker waits, and goes on by itself." }

$power = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1
if ($power -and $power.BatteryStatus -eq 1) { Show-Note "On battery. Plug in the charger, or Windows may sleep during a long video." }

$free = [math]::Floor((Get-Item $Backend).PSDrive.Free / 1GB)
if ($free -ge 10) { Show-Good "$free GB free on the disk" } else { Show-Bad "Only $free GB free on the disk. It needs 10 GB." }

$backup = Get-ChildItem "$Backend\backups\*.json" -ErrorAction SilentlyContinue | Sort-Object Name | Select-Object -Last 1
if (-not $backup) { Show-Note "There is no backup of the database yet." }
elseif ($backup.LastWriteTime -lt (Get-Date).AddDays(-35)) {
    Show-Bad "The last backup is from $($backup.LastWriteTime.ToString('d MMM yyyy')). backend\logs\backup.log may say why."
}
else { Show-Good "Last backup: $($backup.LastWriteTime.ToString('d MMM yyyy'))" }

if (Test-Path $Log) {
    Write-Host "`nThe last lines of its log:"
    Get-Content $Log -Tail 6 -Encoding UTF8 | ForEach-Object { Write-Host "  $_" }
}
Close-Window
