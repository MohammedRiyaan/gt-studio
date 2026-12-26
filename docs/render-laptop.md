# The render laptop

The website can be opened anywhere, but the videos are made by **one laptop**: the render laptop. When it is off or
asleep, new videos wait in the queue. They are made as soon as it is on again.

**On the builder's laptop, this automatic start is not in use** (decided on 26 Dec 2026). There, the worker is started by
hand when videos are needed ([render-worker.md](render-worker.md)), and so is the backup ([backup.md](backup.md)). This page
is for a laptop where `setup.cmd` was run.

## Every day

1. **Switch the laptop on, log in to Windows and plug in the charger.** The video maker starts by itself within a
   minute. It has no window. About a minute later, the website shows the laptop as online.
2. **Leave the lid open** while videos are being made. The screen may go dark.

You can use the laptop for other work in the meantime. It is only a little slower while it makes a video.

## The three icons

They are on the desktop, in the folder **School Video Maker**. Double-click one:

| Icon | What it does |
|---|---|
| **Status** | Shows if the video maker is running, what it did last, the internet, the free space and the last backup |
| **Stop** | Switches it off. It **stays off, also after a restart**, until somebody uses Start. An unfinished video goes back into the queue |
| **Start** | Switches it on again |

## When something is wrong

| What you see | What to do |
|---|---|
| The website says "Render laptop offline" | Is the laptop on, awake and logged in? Double-click **Status**. If it is switched off, double-click **Start** |
| Status says "No internet" | Connect the Wi-Fi. It goes on by itself |
| A video failed | Open it on the website: it shows the reason and a "Retry" button |
| It crashed, or the power went off | Nothing. It starts again by itself and makes the unfinished video again |
| Nothing helps | Restart the laptop. Then send a photo of the Status window to the person who looks after the app |

## Good to know

- **Sleep:** while a video is being made, the laptop doesn't go to sleep by itself. Closing the lid or choosing Sleep still
  works. **On battery**, Windows allows this for only a few minutes longer than usual. So use the charger for long videos.
  After a sleep, the video normally goes on where it was. If not, it is made again.
- **Backup:** once a month, the laptop saves the database by itself. It tries every day at 11:00 until this month has one.
  If the laptop is off at that time, it does it later. See [backup.md](backup.md).
- **Only one laptop at a time.** Use Stop on the old one before you set up a new one.

## Setting up a laptop

1. Copy the project to the laptop, for example with Git. Never send the file `backend/.env` by chat or email.
2. Open the folder `backend/laptop` and double-click **setup.cmd**. If a program is missing, it shows the command that
   installs it. Then run the setup again.
3. The first time, it stops at the empty settings. Fill in `backend/.env` ([render-worker.md](render-worker.md) says where
   to find each value) and run it once more.

At the end, it starts the video maker. Running the setup again is harmless, and it needs no administrator rights.

**What it changes on the laptop:** two tasks in the Task Scheduler of Windows, in the folder "School Video Maker" (the
worker, looked at every minute, and the backup), and the folder with the icons on the desktop. To remove everything:
use Stop, then delete the two tasks and the folder on the desktop.
