# GT Studio

A web app that turns the photos and clips of a school event into a finished, branded video. The admin uploads them from a
phone, a laptop at the school makes the video, and the admin watches, approves and downloads it.

Built for Golden Threshold High School, Warangal, India, with free tools and free plans only.

**Live site:** [gt-studio-gths.vercel.app](https://gt-studio-gths.vercel.app) (login only)

[![A short tour: log in, upload, render, approve, and the finished reel](docs/images/demo.webp)](docs/images/demo.mp4)

*[Watch the whole demo video](docs/images/demo.mp4) (about a minute, no sound). Everything in it is drawn placeholder
media. No real event, student or school data is in this repository.*

## What it does

- **Two kinds of videos.** A vertical reel from 1 to 10 clips, or a landscape YouTube video of 2 to 5 minutes from up to 200
  photos and 50 clips. Both get the school's logo, a title, music and an ending.
- **It picks the good parts.** Blurry photos and near-duplicates are left out, and blurry parts are cut out of clips. The
  admin sees what was left out, and why.
- **Made for a phone on a slow network.** Uploads go on after a lost connection, large clips are sent in parts, and iPhone
  photos (HEIC) work too.
- **Live status.** Waiting, rendering, ready or failed, with a reason that anybody can understand.
- **Nothing gets out unchecked.** A video can only be downloaded after the admin has watched and approved it.

| All events | Upload | Rendering | Approved |
|---|---|---|---|
| ![The list of events, with a frame of light for each video](docs/images/events.jpg) | ![Clips on their way, drawn as kites](docs/images/phone-upload.jpg) | ![The page while the laptop makes the video](docs/images/phone-rendering.jpg) | ![The approved video, with the students celebrating](docs/images/phone-approved.jpg) |

## How it works

```mermaid
flowchart LR
    phone["Phone or laptop<br/>(browser)"]
    web["Website<br/>Next.js on Vercel"]
    db[("Supabase<br/>login, database,<br/>live status")]
    store[("Backblaze B2<br/>private storage")]
    worker["Render laptop<br/>Python and HyperFrames"]

    phone -- "pages" --> web
    phone -- "photos and clips,<br/>with short-lived links" --> store
    web -- "events and renders" --> db
    worker -- "looks for renders" --> db
    store -- "photos and clips" --> worker
    worker -- "finished video" --> store
```

1. The website never touches the files. It gives the browser a signed link for each file, and the browser sends it straight
   to the storage.
2. "Start render" adds a line to a queue in the database. A Python program on a laptop looks into it every 10 seconds.
3. It downloads the files, removes what is blurry or double (OpenCV, imagehash), cuts the clips (FFmpeg, PySceneDetect),
   writes the video as a web page, and [HyperFrames](https://github.com/heygen-com/hyperframes) turns that page into an MP4.
4. The website shows each step live (Supabase Realtime).

**Why a laptop makes the videos:** rendering takes minutes of full computing power, which no free hosting plan offers. The
queue makes it robust: if the laptop is off, videos wait, and one that was cut off starts again.

| Part | Made with |
|---|---|
| Website | Next.js, TypeScript, Tailwind CSS |
| Login, database, live status | Supabase (Postgres with Row Level Security) |
| Files | Backblaze B2, through its S3-compatible API |
| Choosing and cutting | Python, OpenCV, imagehash, PySceneDetect, FFmpeg |
| Making the videos | HyperFrames (HTML and CSS become a video) |

## Safety

The students are minors, so privacy decided most of the design:

- The storage is private. Links work for one file and stop after at most an hour.
- Every table has Row Level Security. Tests check for each kind of visitor what they can read and change.
- Every page and every button also checks the login on the server.
- Uploads are deleted after 30 days. Only finished videos stay.
- No face recognition, and nobody is named or identified.
- The demo login sees one event with drawn pictures, and can't change anything.

## Try it without any account

You need Windows, [Git](https://git-scm.com), [Node.js](https://nodejs.org) 22.19 or newer,
[Python](https://www.python.org) 3.11 or newer, [FFmpeg](https://ffmpeg.org) and Google Chrome. Run each command on its own, in
the project's folder.

**Make a video** from the placeholder clip. The first command also gets HyperFrames.

```powershell
npm.cmd ci --prefix backend/video
```

```powershell
npm.cmd run demo:reel --prefix backend/video
```

After one to two minutes, the reel is in `backend/output/reel-upright.mp4`. The first time takes longer, because HyperFrames
downloads its own browser. `demo:youtube` makes the longer kind.

**See the whole app work.** This test logs in, uploads, renders, approves and downloads, with stand-ins for Supabase and the
storage on your own computer ([how it works](full-test/README.md)).

```powershell
npm.cmd ci --prefix frontend
```

```powershell
py -m venv backend/worker/.venv
```

```powershell
backend\worker\.venv\Scripts\python -m pip install -r backend/worker/requirements.txt
```

```powershell
npm.cmd ci --prefix full-test
```

```powershell
npm.cmd test --prefix full-test
```

## Set it up for real

You need free accounts at [Supabase](https://supabase.com) and [Backblaze B2](https://www.backblaze.com/cloud-storage).

1. **Database and logins:** [database/README.md](database/README.md)
2. **Storage:** [docs/storage.md](docs/storage.md)
3. **Website:** copy `frontend/.env.example` to `frontend/.env.local` and fill it in with the values from steps 1 and 2. Then
   start it, and open http://localhost:3000.

   ```powershell
   npm.cmd run dev --prefix frontend
   ```

4. **Render laptop:** [docs/render-worker.md](docs/render-worker.md)
5. **Demo event** (optional): [docs/demo-event.md](docs/demo-event.md)
6. **Put it online**, and what to do if something breaks: [docs/live-site.md](docs/live-site.md)

More guides: [backup](docs/backup.md), [keeping the database awake](docs/keep-alive.md), [starting the worker with
Windows](docs/render-laptop.md).

## Tests

| What | Command, inside the folder |
|---|---|
| The whole way, from login to download | `npm test` in `full-test/` |
| Who can read and change what | `.venv\Scripts\python -m pytest` in `database/` (needs the database) |
| Filters, clips and the worker | `.venv\Scripts\python -m pytest` in `backend/worker/` (needs the packages in `requirements-dev.txt`) |
| Website code | `npm run lint` and `npm run format:check` in `frontend/` |

## Folders

```
frontend/    the website
backend/     everything the render laptop needs: worker/, video/, laptop/, assets/, demo/
database/    tables, access rules and their tests
full-test/   one test of the whole way, and the script that makes the pictures above
docs/        guides
```

How the project was planned and built, day by day, is in [PROGRESS.md](PROGRESS.md). The design is explained in
[DESIGN.md](DESIGN.md).

## Credits

- Music: Fresh Lift by Shane Ivers (Silverman Sound Studios), and five tracks by Kevin MacLeod (incompetech.com), all CC BY
  4.0. Sources and licences: [LICENSES.md](backend/assets/music/LICENSES.md).
- Fonts: Source Serif 4 and Inter, both under the SIL Open Font License.
- The school's name and crest belong to Golden Threshold High School.
