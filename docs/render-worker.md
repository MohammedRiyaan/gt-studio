# The render worker

The website can't make videos itself. "Start render" only adds a line to a queue in the database. The render worker is
a program on a laptop that looks into this queue every 10 seconds and makes the videos, one after another:

1. It takes the render that has waited longest and marks it as "rendering".
2. It downloads the photos and clips of that video. Files that were removed on the website are left out.
3. It filters them, makes the video and uploads it to the folder `videos/` of the storage. A preview goes to `uploads/`,
   where it is deleted after 30 days.
4. It saves "done" or "failed" (with the reason), and what was kept and removed.
5. It deletes everything it downloaded, also after an error.

Every minute it also saves the time in the database. If that stops, the website shows "Render laptop offline" within
about 3 minutes.

The code is in `backend/worker/src/`: `worker.py` (these steps), `services.py` (the database and the storage),
`pipeline.py` (filtering and making the video) and `log.py` (the log files).

## First-time setup

**To let Windows do all this, run `backend/laptop/setup.cmd`** (optional, see [render-laptop.md](render-laptop.md)). It
does step 1 by itself, tests the settings of step 2, and lets Windows start the worker. These are the same steps by hand.
The laptop needs Python, Node.js and FFmpeg.

### 1. Packages

Inside `backend/worker/` (`py -m venv .venv` first, if there is no folder `.venv`):

```powershell
.venv\Scripts\python -m pip install -r requirements.txt
```

Inside `backend/video/`:

```powershell
npm ci
```

### 2. The settings in `backend/.env`

Copy `backend/.env.example` to `backend/.env` if it isn't there yet, and fill in:

| Name | Where to find it |
|---|---|
| `SUPABASE_URL` | The same value as `NEXT_PUBLIC_SUPABASE_URL` in `frontend/.env.local` |
| `SUPABASE_SECRET_KEY` | Supabase: **Project Settings > API Keys > Secret keys**. It starts with `sb_secret_` |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET` | The same values as in `frontend/.env.local` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | A new key from Backblaze, see below |

`SUPABASE_DB_URL` is only for the backup: see [backup.md](backup.md).

**The Backblaze key:** open **Application Keys > Add a New Application Key**. Name it `worker-test`, allow access **only to
the bucket**, and choose **Read and Write**. `S3_ACCESS_KEY_ID` is the **keyID**, and `S3_SECRET_ACCESS_KEY` is the
**applicationKey**. With a key of its own, the laptop can be shut out without changing the website.

The secret key skips all access rules of the database. It belongs only in this file: never in the website, a chat, an
email or a file that Git saves.

## Start and stop

Start it when you need videos, and leave the window open until they are finished. If `setup.cmd` was run on this laptop,
Windows starts it instead, and there are icons for Start and Stop. Inside `backend/worker/`:

```powershell
.venv\Scripts\python src\worker.py
```

It says "Ready" when it can reach the storage and waits for renders. Stop it with **Ctrl+C**. A video that isn't
finished then goes back into the queue, and is made again from the beginning at the next start.

- Only one worker can run on a laptop. A second one says so and stops.
- **Run it on one laptop at a time.** When it starts, it takes over every unfinished render, also one that another
  laptop is making right now.
- `src\worker.py --check` only tests the settings and the connections.
- Without internet it waits, and goes on by itself when the connection is back.
- While it works, everything is in `backend/output/worker/`. After a power cut, the next start deletes what is left there.

## When something goes wrong

- **Power cut, restart or closed window:** start the worker again. The unfinished video goes back into the queue and is
  made from the beginning. After 3 such cuts it fails, so that it can't block the videos behind it.
- **A video failed:** the website shows the reason, with a "Retry" button. The next video is made in the meantime.
- **A render that hangs** is stopped after 2 hours, and fails.
- **The log:** everything the worker says is also in `backend/logs/worker.log`. The older files are `worker.log.1` to
  `worker.log.5`. Together they never get larger than about 6 MB. Git ignores this folder.
