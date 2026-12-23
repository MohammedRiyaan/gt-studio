# Test video on the office laptop

This measures how fast the office laptop makes videos. It takes about 30 minutes, mostly waiting, and needs internet
and about 2 GB of free space. No school photos or videos are used.

Open **PowerShell** from the Start menu. Run each command on its own and wait until it finishes.

## 1. Install the two tools

```powershell
winget install --id OpenJS.NodeJS.LTS --exact
```

```powershell
winget install --id Gyan.FFmpeg --exact
```

Close PowerShell and open it again. Then check both. Node must show v22.19 or higher.

```powershell
node --version
```

```powershell
ffmpeg -version
```

## 2. Copy the project

Copy the `school-video-maker` folder to the office laptop with a USB drive, as `C:\school-video-maker`.
To make it much smaller, leave out these folders: `templates\node_modules`, `web\node_modules`, `web\.next`, `output`.
Never copy `.env` files this way.

## 3. Prepare HyperFrames

```powershell
cd C:\school-video-maker\templates
```

```powershell
npm.cmd ci
```

```powershell
npx.cmd hyperframes telemetry disable
```

```powershell
npx.cmd hyperframes browser ensure
```

The last one downloads HyperFrames' own copy of Chrome (about 300 MB).

## 4. Make the two test videos

Plug in the charger and close other programs first.

```powershell
npm.cmd run test:reel
```

```powershell
npm.cmd run test:youtube
```

Each one ends with four lines: Laptop, Video, Render time and 5 minutes. **Send me a photo of those lines** for both.

## 5. Watch them

Open `C:\school-video-maker\output` and double-click `test.mp4` and `test-landscape.mp4`. They should play smoothly.

## If something goes wrong

Take a photo of the last lines on the screen and send it to me. Nothing here changes other programs on the laptop.
