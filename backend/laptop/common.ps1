# What the other scripts in this folder share. Only plain letters in these files: Windows PowerShell 5 needs that.

$ErrorActionPreference = "Stop"
$Backend = Split-Path $PSScriptRoot
$Python = "$Backend\worker\.venv\Scripts\python.exe"
$Log = "$Backend\logs\worker.log"
$StopFile = "$Backend\output\stop-worker"  # The same as in worker.py

# Both are in the Task Scheduler of Windows, in this folder
$TaskFolder = "\School Video Maker\"
$WorkerTask = "Worker"
$BackupTask = "Backup"

function Get-Task($Name) {
    Get-ScheduledTask -TaskPath $TaskFolder -TaskName $Name -ErrorAction SilentlyContinue
}

# The running worker, whether Windows started it or somebody typed the command. Nothing if it doesn't run.
function Get-Worker {
    Get-CimInstance Win32_Process -Filter "Name = 'python.exe'" |
        Where-Object { $_.CommandLine -like "*src\worker.py*" -and $_.CommandLine -notlike "*--check*" }
}

function Show-Good($Text) { Write-Host "  OK       $Text" -ForegroundColor Green }
function Show-Bad($Text) { Write-Host "  PROBLEM  $Text" -ForegroundColor Red }
function Show-Note($Text) { Write-Host "  NOTE     $Text" -ForegroundColor Yellow }

# Keeps the window open, so the text can be read. Tests set the variable, because nobody presses a key there.
function Close-Window($Code = 0) {
    if (-not $env:NO_WAITING) { Read-Host "`nPress Enter to close this window" | Out-Null }
    exit $Code
}
