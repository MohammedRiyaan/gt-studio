# School Video Maker — Project Context

## What we're building
A web app that turns school event photos and video clips into branded reels and YouTube videos for
Golden Threshold High School, Warangal (English-medium school).

- Only the admin uses the app. There are no staff accounts for now; they could be added later.
- The admin logs in, creates an event, picks the video type (Reel or YouTube video), uploads photos and clips,
  reviews them and starts a render.
- A render worker on the school office laptop filters the media, renders the video, and uploads the result.
- The admin watches, approves and downloads the finished video.

The app is called GT Studio. Live since 27 Dec 2026: https://gt-studio-gths.vercel.app (guide: `docs/live-site.md`), repo
https://github.com/mohmmedabdulriyaan/gt-studio. Every push to `main` also updates the live site.

Constraints:
- Language: English only. Dates and times in Indian Standard Time (Asia/Kolkata).
- Free tools, free tiers and open-source only. No paid services or paid API keys.
- The GitHub repo is PUBLIC (portfolio). It must never contain secrets, student photos, videos or school data.
- Builder is a beginner developer: explain decisions briefly, keep code simple and well commented,
  and ask before installing anything outside the project folder.
- Render laptop: for now the builder's own laptop (decided 26 Dec 2026). The office only gets the link to the website.
  Where this file says "office laptop", it means the render laptop. If the real office laptop takes over one day: it has
  Windows, an Intel i5 and 8 GB RAM.

## How we work (day by day)
- The day plan, current day, daily log, known bugs and decisions are in `PROGRESS.md`.
- Don't build anything until the user says "Start Day N". Then:
  1. Read CLAUDE.md and PROGRESS.md first.
  2. Build only Day N's tasks, one at a time.
  3. After each task: run it, check it in the browser with Playwright, fix errors, tick it in PROGRESS.md.
  4. At the end of the day: check every "Done when" item, write the Daily Log entry, set Current Day to N+1,
     tell the user what to look at, and stop. Never start the next day on your own.
- If a day's work doesn't fit, move the rest to the next day and update the plan instead of rushing.
- Build only what the day's tasks say. No extra features.
- When unsure of an API, check the real docs or a skill instead of guessing. Say honestly when something isn't working.
- If anything needs payment, an account or an API key, stop and ask first.
- Commit locally at the end of each day. Push to GitHub only when the user says so.

## Prerequisites (on the dev laptop and the office laptop)
Git, Node.js 22.19+ (LTS), Python 3.11+, FFmpeg (available on PATH).
HyperFrames needs at least Node 22.19.

## Architecture
```
Browser (admin, mostly on a phone)
   |  Next.js web app on Vercel (login, events, uploads, review, downloads)
   |  -- uploads go DIRECTLY to Backblaze B2 via presigned URLs (not through Vercel) --
   v
Supabase (Auth, Postgres with Row Level Security, Realtime job status)
   ^
   |  render worker polls for jobs
Office laptop: Python worker -> filter photos / process clips -> HyperFrames render -> upload MP4 to B2
```

## Tech stack (final)

| Part | Technology | Notes |
|---|---|---|
| Web app | **Next.js (TypeScript) + Tailwind**, hosted on **Vercel Hobby** (free) | Pages: login, events, upload, review, render status, downloads. Mobile-first. |
| Auth, roles, database | **Supabase** (Auth + Postgres + Row Level Security) | Free tier pauses after ~1 week of inactivity (see upkeep). |
| Live job status | **Supabase Realtime** | "Queued / rendering / done / failed" updates. |
| Media storage | **Backblaze B2** through its S3-compatible API (first 10 GB free, no card to sign up) | PRIVATE bucket. Presigned URLs with short expiry. Free downloads are limited to about 3x the average stored. Endpoint, region, bucket and keys come from env settings, so it can move to Cloudflare R2 later (R2 needs a payment method on file). |
| Render worker | **Python 3.11+** on the office laptop | Polls Supabase for jobs; runs the pipeline; uploads results. |
| Blur detection | **OpenCV** | Like the variance of the Laplacian, but measured in every direction, so that camera shake is found too. The limits stand at the top of `filters.py`. |
| Duplicate detection | **imagehash** | Keep the sharpest photo per group of near-duplicates. |
| Image prep | **Pillow** + **pillow-heif** | Fix EXIF rotation; read iPhone HEIC photos; resize long edge to ~2160 px. |
| Video clip handling | **FFmpeg** + **PySceneDetect** | Compress, cut into scenes, pick short good segments. Must handle phone formats (H.265/HEVC, .mov). |
| Video templates + rendering | **HyperFrames** (HeyGen, Apache 2.0) on **Node.js 22.19+** | Pin the exact version in package.json; update deliberately. Template variables can't change the video's total length, so the worker generates the scenes for each video. |
| Animation | **CSS animations** first; **GSAP** only if needed | GSAP's license was checked on 22 Dec 2026: free as long as end users are never charged. HyperFrames supports both. |
| Template design | Designed here from the school logo | Follows `DESIGN.md`. Moving/changing parts are editable HTML; static images (logo) stay as files. |
| Fonts | **Source Serif 4** and **Inter** (OFL) | For the videos in `backend/assets/fonts/`, for the website in `frontend/src/app/fonts/`. |
| Music | Royalty-free tracks only | Source + license per track in `backend/assets/music/LICENSES.md`. The repo is public, so commit a track only if its license allows re-sharing the file (CC0, CC BY); keep other tracks out of Git. |
| Code quality | **ESLint + Prettier** (web), **Ruff** (Python), **pytest** for the filters | Keep it light; test the photo/clip filters on `backend/demo/`. |
| Version control | **Git + public GitHub repo** | See "Public repo rules". |

### Claude Code skills to install (inside the project folder)
```bash
npx skills add heygen-com/hyperframes
npx skills add supabase/agent-skills
npx skills add greensock/gsap-skills   # only if we use GSAP
```

## Access
- **Admin:** the only real user. Manages events, uploads, reviews and removes media, chooses the video type,
  starts renders, approves and downloads final videos.
- **Demo account** (for the portfolio): read-only, sees demo data only.
- No public sign-up and no public upload page.
- Check the login on the server for every page and action, not only by hiding buttons.
- Password reset uses Supabase's built-in email. It only reaches members of the Supabase project's own team
  (2 emails an hour), so the admin login must use the Supabase account's email address.

## Uploads
- Photos: JPG/PNG/HEIC, max ~15 MB each. Max ~200 photos for a YouTube video.
- Clips: max 60 seconds and ~300 MB each. 1 to 10 clips for a Reel (together max 60 seconds), max ~50 clips for a YouTube video.
  Expected input: 10-30 second Full HD 60 fps clips from a Galaxy S24.
- Upload directly from the browser to B2 with presigned URLs created by a Next.js server route.
  - B2 keys live only in Vercel server env vars (never `NEXT_PUBLIC_`).
  - Configure the B2 bucket's CORS to allow uploads from the site's domain only.
- Phone networks are unreliable: show progress per file, retry failed files automatically,
  and use multipart upload for large clips.
- The browser creates a small thumbnail (~400 px) for each photo at upload time; the review screen shows
  thumbnails, not full-size images.
- Do NOT use Next.js image optimization for B2 media (Vercel Hobby's monthly transformation limit is small).
- Raw uploads (photos and clips) stay in B2 for 30 days, then are deleted automatically. Approving a video does
  not delete them: B2's free downloads depend on the average stored, so early deletion shrinks that allowance.
- Only final videos are kept in B2 long-term. Warn the admin when storage nears 8 GB; never delete raw files early
  without the admin's decision (the page "Free up space", only for approved videos).

## Devices and UI quality
- The app must run smoothly on phones, tablets and computers: Chrome on Android, Safari on iPhone and iPad,
  Chrome and Edge on Windows.
- Check every screen at 360, 390, 768, 1024 and 1440 px wide. No sideways scrolling.
- Touch targets are at least 44x44 px. Nothing may work only on hover. Respect iPhone safe areas and "reduce motion".
- Keep pages light for slow phone networks: little JavaScript, thumbnails instead of full photos.
- Brand colours come from the logo: navy #031835, gold #DBAB59 and white.
- Skills for UI work: `frontend-design` and `impeccable` (look and polish), `ui-ux-pro-max` (UX rules),
  `web-design-guidelines` (review), `vercel-react-best-practices` (speed), `modern-web-guidance` (browser features).

## Video types and output formats
The admin picks one type for each video:
- **Reel:** made from 1 to 10 clips, giving 1 finished video. Vertical 1080x1920, about as long as the clips together (up to 60 seconds, plus about 6 for the intro and ending).
  Short logo intro -> title -> the clips without their blurry parts, in the order of the time in their names -> ending, with music.
- **YouTube video:** made from many clips and photos of one event. Landscape 1920x1080, 2-5 minutes.
  Logo intro -> title + date -> best parts -> ending, with music.
- Both: MP4, H.264, 30 fps. Fast 720p preview option.
- Several videos can wait in the queue; each one is rendered separately, one at a time.

## Render pipeline (worker)
1. Pick the next queued job from Supabase; mark it "rendering". One job at a time.
2. Download that video's media from B2 into a temporary local folder.
3. Photos: fix rotation, read HEIC, resize, remove blurry, remove near-duplicates.
4. Clips: compress. Reel: cut out blurry parts, keep the rest in order. YouTube: detect scenes, keep short sharp segments.
5. Write a manifest (video type, title, date, selected media, music) and generate the HyperFrames scenes from it.
6. Render; upload MP4 to B2; mark job "done" (or "failed" with a readable reason). Allow the admin to retry.
7. Show the admin a summary: media kept vs removed, and why.
8. Delete the temporary local copies of raw media after the job.

### Worker on the office laptop
- Is started by hand when videos are needed. The user doesn't want anything in the Windows startup, the Task Scheduler or on
  the desktop of their laptop (26 Dec 2026). `backend/laptop/setup.cmd` can set that up on another laptop: never run it
  without asking.
- Prevents the laptop from sleeping while a job is rendering.
- Sends a heartbeat to Supabase every minute; the website shows "Render laptop offline" if it stops.
- Writes simple log files (rotated) for debugging.
- Uses the Supabase secret key and B2 keys from its local `.env` only.

## Templates (build in this order)
1. Reel (1 to 10 clips, vertical).
2. YouTube video (many clips and photos, landscape).
3. Later: monthly parent update, achievement post, admission promo.

## Folder structure
```
school-video-maker/
  frontend/               # the website: Next.js app (Vercel). Settings: .env.example -> .env.local
    public/               # logo and icons
    scripts/              # small checks (colour contrast)
    src/app/              # pages
    src/components/       # parts of the pages, in folders: events/ videos/ uploads/ render/ login/, forms/ (shared by all
                          # forms), scene/ (the drawn skies), ui/ (the design system)
    src/lib/              # rules, database and storage, without anything to look at
  backend/                # everything the office laptop needs. Settings: .env.example -> .env
    worker/               # Python render worker
      src/                # worker.py (waits for renders), services.py (database and storage), pipeline.py (one video), filters.py,
                          # clips.py, choose.py, details.py, report.py, awake.py, log.py, backup.py, demo_event.py
      tests/
      requirements.txt
    laptop/               # optional automatic start: setup.cmd, Start, Stop and Status (guide: docs/render-laptop.md)
    video/                # makes videos with HyperFrames (Node.js)
      src/                # make-video.mjs, lib/, reel/, youtube/
      test/               # speed test
    assets/               # used in the videos: logo/ fonts/ music/LICENSES.md
    demo/                 # SAFE demo media only (stock/placeholder, no students)
    output/               # finished videos (never in Git)
  database/               # the Supabase database. Settings: .env.example -> .env. Guide: README.md
    migrations/           # tables and access rules, one numbered SQL file per step
    migrate.py            # runs the new migrations
    make_admin.py         # says which login is the admin
    make_demo.py          # says which login is the read-only demo account
    tests/                # who can read and change what
  full-test/              # one test of the whole way, from login to download: npm test --prefix full-test
                          # readme-pictures.mjs makes the pictures and the demo video for the README
                          # logs/: everything the last 10 runs printed (never in Git)
  docs/                   # guides. images/: pictures for the README
  .github/workflows/      # keep-alive (and other scheduled jobs)
  README.md               # for visitors of the repo
  CLAUDE.md
  PROGRESS.md             # day plan, daily log, bugs, decisions
  PRODUCT.md, DESIGN.md   # who the app is for; colours, type, components, videos
```
The frontend, the backend and the database folder never import each other's files. The frontend and the backend only
share data through Supabase and B2.

### Environment variables (names only — values never committed)
- Frontend (`frontend/.env.local` and Vercel): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`
- Backend (`backend/.env` on the laptop): `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL`,
  `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`
- Database (`database/.env`, only on the laptop that changes the tables): `SUPABASE_DB_URL`
- The `S3_` names hold the Backblaze B2 values. They are neutral so that a move to R2 only changes the values.
- GitHub Secrets (keep-alive): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`
- Supabase is retiring its old key names in early 2027. The "publishable key" replaces the anon key, and the
  "secret key" replaces the service-role key.

## Public repo rules (always follow)
- Never commit `.env` files, API keys, the Supabase secret key, B2 keys, database URLs or passwords.
  Secrets live only in Vercel environment variables, GitHub Secrets and the laptop's local `.env`.
- `.gitignore` must include: `.env*` (except `.env.example`), `media/`, `output/`, `events/`, `backups/`,
  `logs/`, `node_modules/`, `.next/`, `.playwright-mcp/`, Python caches, any local temp folders.
- No student photos, videos, names or school data in the repo, README, screenshots, demo or GitHub Actions artifacts.
- README screenshots and the demo use stock/placeholder images only.
- The Supabase secret key is used ONLY by the worker, never in browser code or GitHub Actions.
- Before every push, check that no secrets or student media are staged.

## Privacy rules (students are minors — always follow)
- Private B2 bucket; short-lived signed links only.
- Row Level Security on every Supabase table.
- No face recognition; no automatic naming or identifying of students.
- HyperFrames keeps copies of photos in a history in the Windows user folder. `make-video.mjs` sends that history to its
  working folder, which is deleted after every run. Never render school media in another way.
- HyperFrames runs on our own laptops only. Turn its usage tracking off (`npx hyperframes telemetry disable`) and
  never run its `share`, `publish`, `cloud`, `feedback` or `auth login` commands: they send data to outside servers.
- The admin reviews and approves every video before it can be downloaded. Only the admin can download it.
- The school decides parent-consent policy and what gets posted publicly.

## Portfolio demo
- Live site link opens the login page; real school events are private.
- Provide a "Demo" event (or demo account with read-only access) using stock/placeholder media,
  plus a short demo video in the README.

## Free-tier upkeep (build these in)
- **Supabase keep-alive:** a GitHub Actions scheduled workflow runs every day and does a few tiny
  reads from a `health` table (read-only; RLS allows SELECT only). Supabase looks for a few requests each day,
  so every 2–3 days may not be enough. Uses only the publishable key from GitHub Secrets. If the job fails,
  GitHub emails the owner. GitHub turns scheduled workflows off in a public repo after 60 days without repo
  activity, so the worker's heartbeat is the main keep-alive and this workflow is the backup.
- **Supabase backup:** free projects have no automatic backups. `backup.py` dumps the database
  into the local, gitignored `backend/backups/` folder. On the builder's laptop it is run by hand once a month; on another
  laptop `setup.cmd` can let the Windows Task Scheduler do it
  (optionally also a private `backups/` prefix in B2). Do NOT run backups in GitHub Actions: workflow
  artifacts on a public repo are not a safe place for school data.
- **Before each event:** open the site and log in to confirm the project isn't paused.
- **Hosting:** Vercel Hobby. Keep the app host-agnostic (direct-to-B2 uploads, no Vercel-only features),
  so it can move to Netlify or Cloudflare later if needed. Vercel's terms allow Hobby only for "personal or
  non-commercial use". The user chose Vercel as this is a resume project; check again if the school uses it regularly.

## Build phases
The day-by-day plan, with tasks and checks, is in `PROGRESS.md`. This is the overview.
1. Next.js app setup, layout, first page and design system. (Days 1-2)
2. Check prerequisites; Node + HyperFrames + skills; render a test video with `backend/demo/` images. (Day 3)
3. Reel template, then YouTube template, designed from the logo. (Days 4-5)
4. Python filters (photos, incl. HEIC), then clip processing; tests on `backend/demo/`; one-command pipeline. (Days 6-8)
5. Supabase schema + RLS + auth (one admin login, read-only demo account) + `health` table. (Days 9-10)
6. Events, video type choice, direct-to-B2 uploads (CORS, retries, thumbnails), review screen. (Days 11-14)
7. Worker: job polling -> render -> upload -> status updates; heartbeat; approval and downloads. (Days 15-17)
8. Auto-delete raw uploads after 30 days; storage warning; keep-alive workflow; laptop backup task. (Day 18)
9. Office laptop: auto-start, start/stop, logs. (Day 19)
10. Quality pass; test with a real past event; tune thresholds, timing, music; demo event + README. (Days 20-22)
11. Final checks: bugs, security, folders, design rating. (Day 23)
12. Deploy. (Day 24)
13. An app for the phone: the website can be installed (PWA). Nothing is stored for offline use, because the pages show
    students. (Day 25)
