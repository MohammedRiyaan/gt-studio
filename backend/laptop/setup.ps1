# Prepares this laptop for making the videos. Running it again is harmless: it only does what is missing.
# It never installs programs by itself. If one is missing, it says how to install it.

. "$PSScriptRoot\common.ps1"

function Stop-Setup($Text) {
    Show-Bad $Text
    Write-Host "`nFix this, then run the setup again."
    Close-Window 1
}

# Runs a program, and stops the setup if it fails
function Invoke-Step($Title, [scriptblock]$Step) {
    Write-Host "  ...      $Title"
    & $Step
    if ($LASTEXITCODE -ne 0) { Stop-Setup "That didn't work: $Title. The lines above say why." }
}

function Find-Program($Name) { Get-Command $Name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1 }

try {
    Write-Host "`nSchool Video Maker: setup of the render laptop`n"

    # ---------- 1. The programs ----------
    $missing = @()
    if (-not (Find-Program "node") -or [version]((node --version).TrimStart("v")) -lt [version]"22.19") {
        $missing += "Node.js 22.19 or newer:  winget install --id OpenJS.NodeJS.LTS --exact"
    }
    # Without Python, Windows has a "python" that only opens the Store. That one prints no version.
    $version = if (Find-Program "python") { python -c "import sys; print('%d.%d' % sys.version_info[:2])" }
    if (-not $version -or [version]$version -lt [version]"3.11") {
        $missing += "Python 3.11 or newer:    winget install --id Python.Python.3.13 --exact"
    }
    if (-not (Find-Program "ffmpeg") -or -not (Find-Program "ffprobe")) {
        $missing += "FFmpeg:                  winget install --id Gyan.FFmpeg --exact"
    }
    if ($missing) {
        $missing | ForEach-Object { Show-Bad "Missing: $_" }
        Write-Host "`nInstall what is missing with these commands. Then close this window and run the setup again."
        Close-Window 1
    }
    Show-Good "Node.js, Python and FFmpeg"

    # ---------- 2. The packages ----------
    Push-Location "$Backend\worker"
    if (-not (Test-Path $Python)) { Invoke-Step "Preparing Python" { python -m venv .venv } }
    Invoke-Step "Python packages (a few minutes the first time)" {
        & $Python -m pip install --quiet --disable-pip-version-check -r requirements.txt
    }
    Pop-Location

    Push-Location "$Backend\video"
    $wanted = (Get-Content package.json -Raw | ConvertFrom-Json).dependencies.hyperframes
    $package = "node_modules\hyperframes\package.json"
    $installed = if (Test-Path $package) { (Get-Content $package -Raw | ConvertFrom-Json).version }
    if ($installed -ne $wanted) { Invoke-Step "Video maker (a few minutes)" { npm.cmd ci --no-fund --no-audit } }
    # HyperFrames must not send usage data to its makers (CLAUDE.md, privacy rules)
    Invoke-Step "Switching off usage tracking" { npx.cmd --no-install hyperframes telemetry disable }
    Invoke-Step "Browser of the video maker (300 MB the first time)" { npx.cmd --no-install hyperframes browser ensure }
    Pop-Location
    Show-Good "All packages"

    # ---------- 3. The secret settings ----------
    if (-not (Test-Path "$Backend\.env")) {
        Copy-Item "$Backend\.env.example" "$Backend\.env"
        Stop-Setup "The settings are empty. Fill in $Backend\.env (docs\render-worker.md says where to find each value)."
    }
    Invoke-Step "Testing the settings and the connections" { & $Python "$Backend\worker\src\worker.py" --check }
    Show-Good "Settings, database and storage"
    $canBackup = Select-String -Path "$Backend\.env" -Pattern "^\s*SUPABASE_DB_URL\s*=\s*\S" -Quiet
    if (-not $canBackup) { Show-Note "SUPABASE_DB_URL in backend\.env is empty, so there is no backup (docs\backup.md)." }

    # ---------- 4. Windows runs it by itself ----------
    # As this person and only while they are logged in to Windows. So no password has to be saved anywhere.
    # "conhost --headless" is a window that nobody sees. The programs that the worker starts then use it too.
    function New-HiddenRun($Script, $Words = "") {
        New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" -WorkingDirectory "$Backend\worker" `
            -Argument "--headless `"$Python`" `"$Backend\worker\src\$Script`" $Words"
    }
    $always = @{ AllowStartIfOnBatteries = $true; DontStopIfGoingOnBatteries = $true; StartWhenAvailable = $true }

    # Every minute Windows starts the worker, but only if it isn't running yet. So it also comes back after a restart
    # and after a crash. 0 means: it may run for as long as it wants. Priority 5 is that of a normal program.
    $settings = New-ScheduledTaskSettingsSet @always -MultipleInstances IgnoreNew -ExecutionTimeLimit 0 -Priority 5
    $everyMinute = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 1)
    Register-ScheduledTask -Force -TaskPath $TaskFolder -TaskName $WorkerTask -Action (New-HiddenRun "worker.py") `
        -Trigger $everyMinute -Settings $settings -Description "Makes the videos of School Video Maker." | Out-Null

    # Every day, but backup.py only does something if this month has no backup yet.
    if ($canBackup) {
        $settings = New-ScheduledTaskSettingsSet @always -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
        Register-ScheduledTask -Force -TaskPath $TaskFolder -TaskName $BackupTask `
            -Action (New-HiddenRun "backup.py" "--monthly") -Trigger (New-ScheduledTaskTrigger -Daily -At "11:00") `
            -Settings $settings -Description "Saves the database of School Video Maker once a month." | Out-Null
    }
    Show-Good "Starts with Windows"

    # ---------- 5. The icons ----------
    $icons = Join-Path ([Environment]::GetFolderPath("Desktop")) "School Video Maker"
    New-Item -ItemType Directory -Force $icons | Out-Null
    $shell = New-Object -ComObject WScript.Shell
    foreach ($name in "Start", "Stop", "Status") {
        $icon = $shell.CreateShortcut("$icons\$name.lnk")
        $icon.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
        $icon.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$PSScriptRoot\$($name.ToLower()).ps1`""
        # Pictures that are already in Windows: a play arrow, a red power button and a blue "i"
        $picture = @{ Start = "shell32.dll,137"; Stop = "shell32.dll,27"; Status = "imageres.dll,76" }[$name]
        $icon.IconLocation = "$env:SystemRoot\System32\$picture"
        $icon.Save()
    }
    Show-Good "Icons for Start, Stop and Status, in the folder `"School Video Maker`" on the desktop"
}
catch {
    Stop-Setup $_
}

Write-Host "`nThe setup is finished."
& "$PSScriptRoot\start.ps1"
