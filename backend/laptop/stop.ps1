# The Stop icon: switches the worker off until somebody uses Start, also after a restart of the laptop.
# A video that is being made goes back into the queue, and is made from the beginning after the next Start.

. "$PSScriptRoot\common.ps1"

# First, or Windows would start it again within a minute
if (Get-Task $WorkerTask) { Disable-ScheduledTask -TaskPath $TaskFolder -TaskName $WorkerTask | Out-Null }
if (-not (Get-Worker)) {
    Show-Good "The video maker is off."
    Close-Window
}

Write-Host "Stopping..."
New-Item -ItemType File -Force $StopFile | Out-Null
for ($second = 0; $second -lt 45 -and (Get-Worker); $second++) { Start-Sleep 1 }
if (Get-Worker) {
    # It doesn't react. The next start puts its video back into the queue.
    # "cmd" hides what taskkill says: PowerShell would take its first complaint for an error, and stop this script.
    Get-Worker | ForEach-Object { cmd /c "taskkill /F /T /PID $($_.ProcessId) >nul 2>&1" }
    Start-Sleep 2
}
Remove-Item $StopFile -ErrorAction SilentlyContinue
if (Get-Worker) {
    Show-Bad "It can't be stopped. Restart the laptop: the video maker then stays off."
    Close-Window 1
}
Show-Good "The video maker is off. The website shows the laptop as offline in about 3 minutes."
Close-Window
