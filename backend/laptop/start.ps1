# The Start icon: switches the worker on. It then also starts by itself after every restart of the laptop.

. "$PSScriptRoot\common.ps1"

if (-not (Get-Task $WorkerTask)) {
    Show-Bad "This laptop isn't set up yet. Double-click $PSScriptRoot\setup.cmd first."
    Close-Window 1
}
Enable-ScheduledTask -TaskPath $TaskFolder -TaskName $WorkerTask | Out-Null
if (Get-Worker) {
    Show-Good "The video maker is already running."
    Close-Window
}

$started = Get-Date
Start-ScheduledTask -TaskPath $TaskFolder -TaskName $WorkerTask
Write-Host "Starting..."
for ($second = 0; $second -lt 30; $second++) {
    Start-Sleep 1
    # The log tells when it is really ready, and not only started
    $isNew = (Test-Path $Log) -and (Get-Item $Log).LastWriteTime -gt $started
    if ($isNew -and (Get-Content $Log -Tail 5 -Encoding UTF8) -match "Ready\.") {
        Show-Good "The video maker is running. You can close this window: it goes on without it."
        Close-Window
    }
}
Show-Bad "It isn't ready yet. Its last lines are:"
if (Test-Path $Log) { Get-Content $Log -Tail 5 -Encoding UTF8 }
Write-Host "Look again with the Status icon in a few minutes. Without internet it waits and goes on by itself."
Close-Window 1
