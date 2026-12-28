# School Video Maker: Progress

**Current Day: none. All 25 days are built, and the website is live and can be installed as an app (27 Dec 2026).** The code is on GitHub: https://github.com/mohmmedabdulriyaan/gt-studio. The website is live: https://gt-studio-gths.vercel.app. Still open from Day 23: trying the message about the daily download limit on a real phone, on a day when the limit is reached. Still open from Day 19: the storage hid its test files by itself on 27 Dec, but hasn't deleted them for good yet. I check that again from 30 Dec.

- The plan has 25 days. One "day" is one working session, not a calendar date.
- To begin a day, say `Start Day N`.
- If a day's work doesn't fit, the rest moves to the next day and this file is updated.

**Every day also ends with these checks:**
- The website still starts without errors (`npm run dev` inside `frontend/`).
- Every new or changed screen was checked in a real browser at phone, tablet and laptop size.
- No secrets and no student media are in the files saved to Git. Work is committed on this laptop only;
  nothing goes to GitHub until you say so.

---

## Day Plan

**Two kinds of video. The admin picks one each time:**

| | Reel | YouTube video |
|---|---|---|
| Made from | 1 to 10 clips | Many clips and photos of one event |
| Shape | Vertical 1080x1920 | Landscape 1920x1080 |
| Length | About as long as the clips together (up to 60 seconds) | 2-5 minutes |
| Contents | Short logo intro, title, the clips without their blurry parts, music, ending | Logo intro, title and date, best parts, music, ending |

| Part | Days | What you have at the end |
|---|---|---|
| Website base | 1-2 | A branded website that runs, with one consistent design |
| Video engine | 3-8 | One command makes a reel from a clip, or a YouTube video from a folder |
| Login and uploads | 9-14 | The admin logs in, uploads and reviews |
| Rendering from the website | 15-17 | Press a button on the phone, get a video, approve it, download it |
| Running it for real | 18-23 | Automatic cleanup, office laptop, quality checks, real event, README, final checks |
| Launch | 24 | The live website |

### Day 1: Project setup, layout and first page
**Goal:** The website runs on this laptop and opens on a branded login page that fits phones, tablets and laptops.

Tasks
- [x] Create the folders from CLAUDE.md, `.gitignore`, `.env.example` (names only) and a local Git repo
- [x] Create the Next.js app in `web/` (TypeScript, Tailwind, ESLint) and add Prettier
- [x] Make web versions of the logo: transparent background, small sizes, browser tab icon
- [x] Set the base look: colours from the logo, fonts stored inside the project
- [x] Build the layout: header with logo, and a menu that sits at the bottom on phones and at the side on bigger screens
- [x] Build the login page design and an empty Events page (logging in works from Day 10)

Done when
- [x] `http://localhost:3000` opens the login page with the school logo
- [x] The Events page opens, and the menu moves from the bottom to the side when you make the window wider
- [x] On your phone (same Wi-Fi) the page fits with no sideways scrolling
- [x] `npm run lint` and `npm run build` finish without errors

### Day 2: Design system
**Goal:** One polished set of colours, text styles, buttons, forms and messages that every later page reuses.

Tasks
- [x] Write the design rules in `PRODUCT.md` and `DESIGN.md`: colours with contrast checked, text sizes, spacing, movement
- [x] Choose the heading font: Inter, Poppins, or a serif like the lettering in the crest (you pick from a side-by-side view)
- [x] Build the basic parts: button, text field, select, card, status label, progress bar
- [x] Build the feedback parts: dialog, short message, loading placeholder, empty state, error state
- [x] Make a page at `/dev/ui` that shows every part in every state (hidden on the live site)
- [x] Apply them to the login page and the layout

Done when
- [x] `/dev/ui` looks right to you on a phone, a tablet and a laptop
- [x] Every button and field is easy to tap with a thumb
- [x] Pressing Tab on the laptop always shows which item is selected
- [x] With "reduce motion" switched on in the phone's settings, nothing slides around

### Day 3: First test video
**Goal:** Prove that HyperFrames can make a real MP4 here, and find out early how fast the office laptop is.

**Needed from you:** Your OK to install FFmpeg, and for HyperFrames to download its own copy of Chrome (a few hundred MB, stored outside the project folder). Access to the office laptop, if possible.

Tasks
- [x] Install FFmpeg and check that it works
- [x] Add HyperFrames (exact version pinned) and its skills to the project, and turn its usage tracking off
- [x] Make safe demo pictures in `demo/` (no students)
- [x] Render a 10-second vertical test video with the logo and three demo pictures
- [x] Render a short landscape sample too, and estimate how long a 5-minute YouTube video would take
- [x] Write a short step list for running the same tests on the office laptop

Done when
- [x] `output/test.mp4` plays when you double-click it: 1080x1920, sharp and smooth (you confirmed it)
- [x] One command makes it again
- [x] `npx hyperframes telemetry status` says it is disabled
- [x] The render time and the 5-minute estimate are in the Daily Log (the office laptop's time is added once you can run the test there)

### Day 4: Reel template
**Goal:** One clip becomes one finished vertical reel.

**Needed from you:** Pick two or three music tracks from the free sources I list.

Tasks
- [x] Design the look of both video types from the logo and the Day 2 rules
- [x] Define the manifest: one small file with video type, title, date, media and music
- [x] Build the short logo intro, the title and the ending
- [x] Place the clip in the vertical frame, including clips recorded sideways
- [x] Add music with a soft start and end, and record each track in `assets/music/LICENSES.md`
- [x] Write the script that turns a manifest into scenes and sets the total length

Done when
- [x] One command on a demo clip gives one vertical 1080x1920 reel with intro, title, clip, music and ending
- [x] A 10-second clip and a 30-second clip both work, and each reel is only a few seconds longer than its clip
- [x] Changing the title in the manifest changes the reel
- [x] No text is cut off, the clip isn't stretched, and the music has no clicks or sudden stops

### Day 5: YouTube template
**Goal:** Many clips and photos become one landscape video of 2-5 minutes.

Tasks
- [x] Build the landscape logo intro, the title card with the date, and the ending
- [x] Build three or four scene layouts for photos and clips, both upright and sideways ones
- [x] Set the total length from the media, and keep the music going for the whole video
- [x] Add the quick 720p preview for both video types
- [x] Polish timing and transitions, then measure render times

Done when
- [x] One command on demo media gives a landscape 1920x1080 video between 2 and 5 minutes long
- [x] It works with a small and a large set of media, and nothing is stretched or cut off
- [x] Reels and YouTube videos are MP4, H.264, 30 fps (I show you the check)
- [x] The preview is clearly faster to make than the full video

### Day 6: Photo filter
**Goal:** The program keeps the good photos and says why it removed the others.

Tasks
- [x] Set up Python in `backend/worker/` with pinned packages, Ruff and pytest
- [x] Fix photo rotation, read iPhone HEIC photos, resize to about 2160 px
- [x] Find blurry photos, with an adjustable limit
- [x] Group near-duplicates and keep the sharpest one
- [x] Write a report with the result and the reason for every photo
- [x] Write tests for sharp, blurry, sideways, duplicate, HEIC and damaged files

Done when
- [x] One command on `demo/` gives a folder of kept photos and a list of removed ones with reasons
- [x] A blurry photo of your own (kept in `media/`, which Git ignores) is removed as "blurry"
- [x] All tests pass

### Day 7: Clip processing
**Goal:** Long phone clips become short, clean pieces that are ready for the video.

**Needed from you:** One short clip from your phone, without students in it.

Tasks
- [x] Read each clip's length, size, rotation and format, and refuse unusable clips with a clear reason
- [x] Convert phone formats (HEVC, .mov, uneven frame rates) to standard H.264 at 30 fps
- [x] For a reel: cut the blurry parts out of the one clip and keep the rest in order
- [x] For a YouTube video: detect scenes and pick the sharpest short pieces from all clips
- [x] Add clips to the report from Day 6
- [x] Write tests with generated clips, including HEVC and .mov

Done when
- [x] One command on the demo clips gives a cleaned reel clip and short YouTube pieces, all the right way up
- [x] Your own phone clip works
- [x] A clip longer than 60 seconds is refused with a clear message
- [x] All tests pass

### Day 8: The whole pipeline in one command
**Goal:** One clip goes in and a reel comes out, or a folder goes in and a YouTube video comes out.

Tasks
- [x] Join the steps for both types: photo filter, clips, manifest, template, render
- [x] Choose how many items to use so that a YouTube video stays between 2 and 5 minutes
- [x] Give clear messages when a reel's clip is too blurry, there is too little good media for 2 minutes, FFmpeg is missing or a render fails
- [x] Delete temporary files after every run
- [x] Time a full run of each type and tune it for an 8 GB laptop

Done when
- [x] One command makes a reel from one demo clip, and the same command makes a YouTube video from a demo folder
- [x] Each run gives a summary of what was kept and removed
- [x] An empty folder gives a clear message, not a crash
- [x] No temporary files are left behind
- [x] The time for each type is in the Daily Log

### Day 9: Database and security rules
**Goal:** The database exists, and only the admin can reach the school's events and media.

**Needed from you:** A free Supabase account and a project in the Mumbai region. You paste the keys into the local `.env` files yourself, never into the chat.

Tasks
- [x] Add the Supabase skills to the project
- [x] Write the tables as saved SQL files: accounts (admin or read-only demo), events, media, videos (with their type, title and media), jobs, worker status, health
- [x] Switch on Row Level Security for every table and write the access rules
- [x] Connect the website to the database
- [x] Write tests with an admin, a read-only demo account and a signed-out visitor

Done when
- [x] In the Supabase dashboard, every table shows that Row Level Security is on (checked by a test; please look once yourself)
- [x] Supabase's Security Advisor shows no errors (checked with Supabase's own advisor script; please look once yourself)
- [x] Tests pass: only the admin can add or change anything, the demo account sees only demo data, and a signed-out visitor can only read `health`
- [x] `/api/health` on the website says that the database is connected

### Day 10: Admin login
**Goal:** One private admin login. Nobody else can get in.

**Needed from you:** Use the email address of your Supabase account for the admin login, because Supabase's built-in email only reaches the project's own team.

Tasks
- [x] Connect the login page, logging out and staying logged in
- [x] Switch off public sign-up
- [x] Check the login on the server for every page and action, not only by hiding buttons
- [x] Add "Forgot password" by email
- [x] Add clear messages for a wrong password, no internet and an expired login

Done when
- [x] You log in, close the browser, open it again and are still logged in
- [x] A signed-out visitor who types a page's address lands on the login page
- [x] The "Forgot password" email arrives, and the new password works
- [x] A wrong password shows a helpful message, and nobody can create an account

### Day 11: Events
**Goal:** The admin creates events and starts new videos in them.

Tasks
- [x] Events list with name, date, status and counts
- [x] Create, edit and delete an event (delete asks first)
- [x] Event page with places for Upload, Review and Videos
- [x] "Create video": choose Reel or YouTube video, and give it a title
- [x] Loading, empty and error states, with all dates in Indian time

Done when
- [x] You create an event on your phone, and its date shows like "22 Dec 2026"
- [x] You create one reel and one YouTube video, and each shows its type and title
- [x] With no events yet, the page shows a helpful message, not a blank page

### Day 12: Photo uploads
**Goal:** Many photos for a YouTube video upload from a phone, straight to private storage.

**Needed from you:** A free Backblaze B2 account. You paste its keys into the local `.env` files yourself.

Tasks
- [x] Check B2's exact free limits and rules, and keep the endpoint, region, bucket and keys in `.env` so a later move to R2 is easy
- [x] Set up a private test bucket: allowed website addresses, and a rule that deletes raw files after 30 days
- [x] Write the server route that checks login, event, file type, size and count, then gives a short-lived upload link
- [x] Build the upload screen: choose many photos, progress for each one, automatic retry
- [x] Make a small thumbnail on the phone for each photo, including HEIC
- [x] Confirm that each file really arrived before listing it

Done when
- [x] 20 photos from your phone upload with visible progress, then show as thumbnails
- [x] Switching Wi-Fi off for 10 seconds doesn't lose the upload
- [x] A PDF and a 20 MB photo are refused with a clear reason
- [x] A photo's private link stops working after it expires

### Day 13: Clip uploads
**Goal:** Large clips upload reliably on a weak phone connection.

Tasks
- [x] Check length (60 seconds) and size (200 MB) before the upload begins
- [x] Upload in small parts and repeat only the part that failed
- [x] Add a cancel button, and a warning before closing the page during an upload
- [x] Keep the phone's screen on while uploading (phones allow this only on the live https site; confirmed there on Day 24)
- [x] Show a still picture for each clip, and enforce the limits: exactly 1 clip for a reel, up to 200 photos and 50 clips for a YouTube video

Done when
- [x] A 100 MB clip uploads from your phone, and 20 seconds of airplane mode only repeats a small part
- [x] A Full HD 60 fps clip from your Galaxy S24 uploads and plays
- [x] A 90-second clip is refused before uploading
- [x] A second clip for a reel, and the 51st clip for a YouTube video, are refused with a clear reason

### Day 14: Review screen
**Goal:** The admin checks the uploads for a YouTube video quickly and removes what shouldn't be used. A reel only needs a look at its one clip.

Tasks
- [x] Thumbnail grid that stays smooth with 200 photos
- [x] Large view with swipe and arrow keys, where clips also play
- [x] Remove and restore, one at a time or several together
- [x] Filter by photos and clips

Done when
- [x] 200 demo photos scroll smoothly on your phone
- [x] You remove three, restore one, and the counts are right
- [x] A signed-out visitor can't open the review screen

### Day 15: Render jobs
**Goal:** Pressing "Start render" on the website makes the laptop produce the video.

Tasks
- [x] "Start render" with a choice of preview or final, and music (the video type sets the shape and length)
- [x] The worker takes one job at a time from the queue
- [x] The worker downloads the media, runs the Day 8 pipeline and uploads the video
- [x] Save the summary of kept and removed media with the job
- [x] Delete the worker's local copies after the job

Done when
- [x] You press "Start render" on your phone, and the worker starts within about 30 seconds
- [x] The finished video is in storage and the job says "done"
- [x] Three reels started together render one by one and give three separate videos
- [x] A YouTube video of 2-5 minutes also finishes
- [x] No event media is left on the laptop afterwards

### Day 16: Live status and failures
**Goal:** You always know what the render laptop is doing, and one failure never blocks the next job.

Tasks
- [x] Live status on the website: queued, rendering, done, failed
- [x] Worker heartbeat every minute, and "Render laptop offline" on the website
- [x] Failed jobs show a plain reason and a Retry button
- [x] A job that was cut off (power cut, restart) is picked up again
- [x] Log files that don't grow forever

Done when
- [x] The status on your phone changes without refreshing the page
- [x] Stopping the worker shows "offline" within about 3 minutes
- [x] Closing the worker in the middle of a render, then starting it again, still finishes the job
- [x] A job with only blurry photos fails with a reason you understand

### Day 17: Approve and download
**Goal:** The admin watches, approves and downloads the final video.

Tasks
- [x] Watch the finished video on the website
- [x] Show what was kept and removed, and why
- [x] Approve it, or ask for a new render after changes
- [x] Download with a clear file name
- [x] Short-lived private links for watching and downloading

Done when
- [ ] After approval, you download a reel and a YouTube video on your phone, and both play (the reel works; the YouTube video is checked on Day 21)
- [x] The reel plays in WhatsApp
- [x] A signed-out visitor can't open or download the video, even with its page address
- [x] A copied download link stops working after it expires

### Day 18: Cleanup, storage, backup and keep-alive
**Goal:** The app looks after itself and stays inside the free limits.

Tasks
- [x] Confirm that raw uploads are deleted automatically after 30 days, and update the website when they are gone
- [x] Delete an event's files when the event is deleted (all versions of a file, or Backblaze only hides it)
- [x] Storage meter for the admin, with a warning near 8 GB
- [x] `backup.py`: save the database to the local `backups/` folder, and test restoring from it
- [x] Keep-alive workflow file for GitHub (switched on at Day 24)

Done when
- [x] After you approve a test video, its raw files are still there
- [ ] With the time shortened for a test, the raw files are deleted by themselves and the final video stays (moved to Day 19)
- [x] With the limit lowered for a test, the storage warning appears
- [x] One command makes a dated backup, and Git ignores it
- [x] A test restore brings back a deleted test event

### Day 19: Render laptop setup
**Goal:** The render worker can run by itself on a laptop. The office only gets the link to the website (changed on 26 Dec 2026).

**Changed after it was built:** you don't want the automatic start on your laptop, so it was removed there. The scripts stay in the project as an option.

Tasks
- [x] Setup script that checks Node, Python and FFmpeg and prepares the worker
- [x] Start with Windows (Task Scheduler) and restart after a crash
- [x] Double-click shortcuts for Start, Stop and Status
- [x] Keep the laptop awake only while a job is rendering
- [x] Monthly backup task
- [x] One-page guide (`docs/render-laptop.md`)
- [ ] From Day 18: the 1-day rule for test files is on since 26 Dec 2026. Checked on 29 Dec at 2:00: all 11 test files are hidden since 27 Dec, 12:56, but not deleted for good yet. Check again from 30 Dec

Done when
- Dropped: after restarting the laptop, the website shows "online" (no automatic start on your laptop)
- [x] Stop and Start work with a double-click
- [x] The laptop doesn't sleep in the middle of a render (Windows confirms the request during a render; no real sleep was provoked)
- [x] A full demo event renders there, and a YouTube video from 50 clips finishes; both times are in the Daily Log

### Day 20: Quality pass
**Goal:** Every screen feels finished, fast and safe on phones, tablets and laptops.

Tasks
- [x] Make the website look premium and attractive: show you two or three design directions first, then apply the one you pick to every screen
- [x] Go through every screen at phone, tablet and laptop size and fix what looks or feels wrong
- [x] Accessibility: contrast, labels, keyboard, reduced motion
- [x] Speed on a slow phone connection
- [x] Security: access rules, private links, admin pages, no secrets in the website's files
- [x] One automatic test for the full path: log in, upload, render, approve, download

Done when
- [x] You like the new look on your phone and on a laptop
- [x] Lighthouse (mobile) gives at least 90 for performance and accessibility on the login, events and upload pages (the upload page got 86-88 on the laptop on Day 20, and 92 on the live site on Day 24)
- [x] You can do everything on a phone and on a tablet without sideways scrolling
- [x] The full-path test passes with one command
- [x] The security checklist in the Daily Log has no open items

### Day 21: Real event trial
**Goal:** One reel and one YouTube video from a real past event that you would be happy to post.

**Needed from you:** Photos and clips from one past event.

Tasks
- [x] You run the event yourself on your phone, from upload to download (the download was only seen on the laptop)
- [x] Tune the blur and duplicate limits (you were happy with both videos, so nothing was changed)
- [x] Tune scene timing and music volume (the same)
- [x] Fix the problems you run into
- [ ] Delete the trial media from storage and the laptops (you decided to keep it for now; moved to Day 23)

Done when
- [x] You would post both videos as they are
- [ ] You finished every step on your phone without my help (all but one: after a change of the Wi-Fi address, uploading needed a setup command. The live site won't have this problem)
- [ ] The trial media is gone, and none of it is in Git (none is in Git; deleting it moved to Day 23)
- [ ] A YouTube video is approved and downloaded on your phone, and plays (moved from Day 17; approved and downloaded on the laptop, the phone isn't confirmed; moved to Day 23)

### Day 22: Demo event and README
**Goal:** Anyone can understand the project without seeing school data.

Tasks
- [x] Demo event with stock or generated media
- [x] Demo account that can look but not change anything
- [x] README: what it does, how it works, setup steps, screenshots with demo media only
- [x] Short demo video for the README

Done when
- [x] The demo account can't upload, edit, approve or delete
- [x] The README has no student, staff or private school information
- [x] Following the README's setup steps works in a fresh folder

### Day 23: Final checks before deploying
**Goal:** Every bug we can find is fixed, the folders are tidy, and you have an honest rating of the design.

**Two parts, each in its own new session** (you decided this on 27 Dec): first `Start Day 23 part 1`, then `Start Day 23 part 2`. These checks began on 26 Dec 2026 and stopped halfway, so this list holds all that is left.
You asked for both parts at once on 27 Dec, so they were done in one session.
Your rules for this day: bugs are fixed right away. The design is only rated and listed: nothing in it changes before you say so.

Already done on 26 Dec 2026
- [x] Full test on the latest code: passed (100 s)
- [x] Search for leaked keys: the real values from the three `.env` files were compared with all project files, every version in Git and the website build. None was found. The only match is a made-up key in `full-test/`. There is no GitHub connection yet.
- [x] Read the website's code: pages, forms, uploads, login, API routes and database questions

#### Part 1: checks and fixing bugs

Suspected bugs, found by reading (each was confirmed first; all 8 were real. The log has 8 more that turned up)
- [x] When a small picture can't load (for example, the daily limit is reached), its tile stays blank. The lists show a symbol instead (`media-grid.tsx`, `SmallPicture`)
- [x] When a clip can't load, the website always blames the browser, also when the daily limit is reached or the link is too old (`media-viewer.tsx`, `clip-form.tsx`)
- [x] After deleting a video in the list, the keyboard may lose its place (`delete-video.tsx`)
- [x] The render page would say "This render downloads 0 MB" for a video without files (`download-check.ts`)
- [x] "Retry" and "Make final video" start a render without the check of today's downloads (`repeat-button.tsx`)
- [x] A YouTube video with too little material for 2 minutes can be started. It fails only after downloading everything
- [x] The black Next.js button covers "Back" on the phone (only during development, `next.config.ts`)
- [x] The full test failed once on 26 Dec after the render, and the reason wasn't saved. It passed every complete run since. Save the full output of each run

Tasks: checks
- [x] Read the rest of the code: `components/scene/`, `heic-worker.ts`, `dev/ui`, and what is left of the worker and the video maker
- [x] Look at every screen in a real browser with demo media: 360, 390, 768, 1024 and 1440 px, light and dark. Also the dialogs, the large view, selecting, uploading, all render states, empty pages, "not found" and error pages
- [x] Accessibility: axe on every screen, keyboard only, large text, "reduce motion", touch targets of at least 44 px
- [x] Security: login check on every page and API route, the database's access tests, headers, known problems in the installed packages
- [x] Speed: Lighthouse for the login, events and upload pages
- [ ] Try the new messages about the daily download limit on a real phone (only you can: open a video on the phone on a day when the limit is reached)
- [x] Search for leaked keys once more, also in the old `tmp/` folder (`tmp/quality/cookie.txt` wasn't checked)

Tasks: after the checks
- [x] Fix the bugs, each with a test where possible. Then run everything: pytest, Ruff, TypeScript, ESLint, Prettier, the database tests and the full test

Part 1 is done when
- [x] Every suspected bug is fixed, or shown not to be one
- [x] All tests pass on the final code
- [x] No key and no student media is in the project files that Git saves, or in its history

#### Part 2: folders, texts and the design rating

Left from Day 21
- [x] Ask whether the trial event can be deleted now. Show the list first, and let the admin save the videos to keep
- [x] A YouTube video downloads on your phone, and plays

Tasks
- [x] Tidy the folders: list what could move or go (`tmp/`, old demo videos in `backend/output/`, caches, the many files in `components/events/`), and ask before deleting anything. **Moved:** the 31 files of `components/events/` now stand in `events/`, `videos/`, `render/`, `forms/` and `ui/`. **Deleted on 27 Dec with your OK, except the design drafts.** The app uses none of it, and Git has none of it:
  - old demo videos in `backend/output/` (280 MB; not the folder `worker`, which the render program uses). They can be made again
  - the 200 numbered demo photos in `media/demo-200/` (44 MB): the pictures of `backend/demo/`, each with a number on it
  - **kept:** the design drafts of Day 20 in `tmp/design/`. These would be gone for good. `tmp/quality/` stays: it measures the speed and is needed on Day 24
  - the logs of the test browser in `.playwright-mcp/`, the caches of the test tools, and the empty folder `backend/media/`
- [x] Correct old texts: `CLAUDE.md` and `PROGRESS.md` must agree with the app
- [x] Rate the design: accessibility, speed, colours, screen sizes and code out of 20, usability out of 40, and look for signs of AI slop
- [x] Run all tests again if part 2 changed any code or moved any file

Part 2 is done when
- [x] The folders are tidy, and nothing was deleted without your OK
- [x] You have the ratings and a short list of design problems, and you chose what to change (all eleven; they are fixed)

**The ratings of 27 Dec, before the eleven changes below** (my judgement, helped by measurements)

| Out of 4 each | | Why not more |
|---|---|---|
| Accessibility | 4 | No problem found on 37 pages. Not tried with a real screen reader |
| Speed | 3 | Login, events and upload page (with 11 files) 100 of 100. The page of a finished video 89-90, because the video itself has to load |
| Colours | 4 | Every colour has a light and a dark value |
| Screen sizes | 3 | No sideways scrolling from 320 to 1440 px, but problems 1 and 3 below |
| Code | 3 | The design scanner finds nothing in it. Problem 2 below isn't part of the design |
| **Technical** | **17 of 20** | Good |
| **Usability** | **32 of 40** | Good. Best: consistent, everything is visible and has a name. Missing: how long a render takes, and a way to stop one |

**Signs of AI slop: few.** The horizon, the frames, the kites and the students belong to this school only. Typical for AI-made sites are the font Inter, and large thin serif titles above a plain font. Not found: purple gradients, glass cards, rows of equal cards with icons, emojis, invented numbers, advertising phrases.

**Design problems (you chose all eleven on 27 Dec, and all are fixed)**

| | Problem | Now |
|---|---|---|
| 1 | Many videos in one event: the frames covered the status or a long name (phones: from 4 YouTube videos, wide screens: from 3) | At most five frames, never more than fit, then a number ("+13") |
| 2 | An unknown address showed a bare "404" on black, without a way back | A page in our design with "Go to Events" |
| 3 | Login on a phone held sideways: the picture filled the screen, the form was below it | The form stands beside the picture, as on a laptop |
| 4 | Waiting and rendering: nothing said how long it takes | One sentence, for example "This usually takes 1 to 3 minutes." |
| 5 | "Start render": the warning about downloads had 7 lines on a phone, and the important part was in the middle | It begins with "This render will probably fail today." and is shorter |
| 6 | "Edit title" and "Edit event" began 4 px outside of a phone's screen, so their ground was cut when pressed | They begin at the edge |
| 7 | "About 1.9 GB of 1 GB used, 100%" sounded odd | "About 1.9 GB used, and only about 1 GB a day is free" |
| 8 | Login in dark mode on phones and tablets: a faint edge where the sky ends | The sky ends in the page's navy |
| 9 | List of videos on a laptop: many "–" and "under 0.1%" | They are left out |
| 10 | Single words alone on a last line, "72 photos, 27 clips and 15 / videos" | The lines break better, and sizes and counts stay together |
| 11 | The YouTube video's ending stood still for 4.7 seconds. The player showed nothing until the video had loaded | A light goes along the gold line and rests at its highest point. The player shows the video's small picture |

### Day 24: Deploy
**Goal:** The website is live and works with the render laptop.

**Needed from you:** Your Vercel account, and your OK to push the code to GitHub.

Tasks
- [x] Final check of all files and the Git history for secrets and student media
- [x] Before the first push: decide about your e-mail address in the commits. GitHub's no-reply address took its place in all of them
- [x] Push to the public GitHub repo and switch on the keep-alive workflow (`docs/keep-alive.md`)
- [x] Create the live storage bucket, which accepts uploads from the live site only
- [x] Put the website live, with its server in the Mumbai region (you enter the secret values): https://gt-studio-gths.vercel.app
- [x] Point the render laptop's worker at the live setup
- [x] In Supabase, change the Site URL and the Redirect URL to the live address, so the "Forgot password" link leads there
- [x] Remove test accounts and test data, and write a short "if something breaks" page (`docs/live-site.md`)

Done when
- [x] The site opens on your phone using mobile data
- [x] The live site tells browsers to always use https (the header HSTS, which Vercel adds)
- [x] Lighthouse for the upload page on the live site: at least 90 (from Day 20): 92 for speed, 100 for accessibility
- [x] You upload from your phone, and the render laptop renders a job started on the live site
- [x] An approved reel downloads and plays in WhatsApp
- [x] The keep-alive workflow shows a green tick on GitHub

### Day 25: An app for the phone
**Goal:** GT Studio can be installed on a phone (as a "PWA"): its own icon, and full screen without the browser's bars.

**Needed from you:** Your choice of the icon, your OK to push, and a test on your phone.

Tasks
- [x] Make the app icon from the crest (you chose the gold GT over the full crest)
- [x] Add the manifest, the file that a phone reads to install the app (`frontend/src/app/manifest.ts`)
- [x] Let phones read the manifest without a login; every page stays protected
- [x] Add the check to the full test, and write down how to install it (`docs/live-site.md`)

Done when
- [x] Chrome on this laptop says that the website can be installed
- [x] The full test passes
- [x] The app is installed on your phone from the live site and opens full screen
- [x] In the installed app: log in, upload a clip, play a video, and download one

### Later (not in this plan)
- "Your video is ready" messages on the phone. This needs changes in the website, the database and the worker.
- Templates for the monthly parent update, achievement posts and admission promos.

### Skills and tools

| What | Used for | Days | Status |
|---|---|---|---|
| `frontend-design`, `impeccable` | The look: colours, type, layout, motion, final polish | 1, 2, 4, 5, 20 and every new screen | Installed |
| `ui-ux-pro-max`, `web-design-guidelines` | Touch, forms and accessibility rules, screen reviews | Every day with a screen | Installed |
| `vercel-react-best-practices` | Fast pages on phones | 1, 11-17, 20 | Installed |
| `modern-web-guidance` | Current browser features: uploads, video, dialogs | 2, 12-14 | Installed |
| `systematic-debugging` | Finding the real cause of a bug | When needed | Installed |
| Playwright | Checking every task in a real browser | Every day | Installed and tested |
| HyperFrames skills | Video templates and rendering | 3-5 | I add them to the project on Day 3 |
| Supabase skills | Database, login and access rules | 9-10 | Added to the project |
| FFmpeg | Rendering and clip processing | From Day 3 | Installed (9.1) on this laptop |

---

## Daily Log

### 29 Dec 2026: the storage deletes by itself, first half checked
- **Hiding works:** the rule for test files is on since 26 Dec. On 27 Dec at 12:56, Backblaze hid all 11 test files (10.5 MB) by itself. The website can't open them any more.
- **Still open: deleting them for good.** On 29 Dec at 2:00 they were still there as hidden copies. Backblaze does this once a day, one day after hiding at the earliest. Check again from 30 Dec.
- The final video that was in the test bucket on 26 Dec is gone because you deleted its event on 27 Dec, not because of the rule. The rules only cover `uploads/`.
- The live storage is complete: all 44 files that the website knows are there.

### 27 Dec 2026: Day 25, finished: an app for the phone
- Built: phones can install the website as an app. It has the gold GT as its icon and opens on Events without the browser's bars. It is the same website, so it updates itself with every push.
- The icon on iPhones changed from the full crest to the gold GT too. The icon in the browser tab is unchanged.
- The login check sent the manifest to the login page, so no phone could have read it. That one file is now open to everybody. It holds only the app's name, description, colours and icons.
- Nothing is stored on the phone for use without internet, because the pages show students.
- Checked: Chrome's own install check has no complaints, no sideways scrolling on the login page at all five widths, and the full test passes (30 steps, one of them new).
- Pushed with your OK, and live. You installed it on your phone and tested it: everything works.

### 27 Dec 2026: after Day 24, a picture for shared links
- You asked for it: a shared link now shows the crest over the students, "GT Studio" and one line of text, instead of only the address. The picture is `frontend/public/cover.jpg` (1200 x 630, under 100 KB), made from the login page. The middle also works as a small square.
- The first version showed only small in WhatsApp. A website whose picture shows large differed in three things, so all three were changed: a smaller file with full colours, a simple address for it, and the page's main address (`og:url`). It stayed small. Then you sent the other website's link yourself, and it was small too, although it was large in a message from somebody else. So the website isn't the reason. Probably the sending device decides (phone or computer); that isn't confirmed.
- Every page shows the same picture and title, so a shared link says nothing about an event.
- If the website's address changes, change it in `frontend/src/app/layout.tsx` (`metadataBase`) too.
- Full test: 29 steps, all fine. One of them is new: WhatsApp gets the picture without a login.

### 27 Dec 2026: Day 24, finished: the website is live
- **Checked before the push:** every version of every file in Git, for the real values of all `.env` files and for anything that looks like a key, and every picture and film by eye. No key, and only drawn pictures and the logo.
- **Your e-mail address** is replaced by GitHub's no-reply address in all commits. A copy of the old history is in `tmp/history-with-old-email.bundle`, on this laptop only.
- **Pushed** to the public repo, with your OK.
- **The full test failed once, and the website was right:** for a moment, a late part of the page is there twice, once hidden. The test counted both. It now counts only what is visible.
- The demo event is no longer in the database, so it is made again on the live site.
- New: `frontend/vercel.json` (Mumbai region), `docs/live-site.md` (going live, and what to do if something breaks).
- Tests: the full test (115 s) and 79 for the database pass.
- **New name:** you wanted the address to match the app's name. The website is now `gt-studio-gths` on Vercel, and the repo is `gt-studio` on GitHub (gt-studio.vercel.app belongs to somebody else). The old addresses forward to the new ones. The folder on this laptop keeps its name.
- **The website is live** at https://gt-studio-gths.vercel.app, in Mumbai. It reaches the database, sends visitors without a login to the login page, and always uses https. Lighthouse for the login page: 100 for speed and 100 for accessibility.
- **The whole way works on the live site:** you uploaded from your phone, the laptop made the reel in 3 minutes, you approved and downloaded it, and it plays in WhatsApp.
- The site opened on the phone over mobile data, and the upload began there. It was slow and the percentage went backwards, so you switched to Wi-Fi and finished it there. The phone's screen stayed on. Real events will be uploaded over Wi-Fi.
- Two bugs in slow uploads, found because of that and fixed:
  1. When a piece of a clip has to be sent again, the percentage fell back (34% to 0% in my test). Now it waits until the piece has caught up.
  2. A piece was given up after 30 seconds of silence. On a slow line the browser says "all sent" long before everything has arrived, so good pieces were thrown away and sent again. Now it waits up to 3 minutes for the storage's answer. On a line of 10 KB a second, the old code gave up after 37 s, the new code arrived after 41 s.
- I can't see which of the two happened on your phone. Both were reproduced on the computer only; the new code hasn't been tried on real mobile data.
- The full test now also uploads over a slow line and lets the storage refuse a piece. Full test: 28 steps, all fine. One step of the test itself loaded a page again too early when the computer was busy; it waits now.
- The demo event is made again on the live site, and you approved both videos. The demo login exists. In the database it sees only this event, and five kinds of changes with it changed nothing.
- Lighthouse on the live site, measured once each by you: Events page 98 for speed, upload page (the video of "Phone test", with 2 clips and the finished reel) 92. Both 100 for accessibility. SEO is 63 on purpose: search engines are told not to list the site.
- The seven commits of the day were checked for secrets and pushed. Vercel runs the version with the upload fix.
- You deleted the event "Phone test". Checked: the database holds only the demo event, and the live storage only its 36 files (44 MB). The only logins are yours and the demo account.
- You tested three more things yourself, and all of them work: the "Forgot password" e-mail on the live site, logging in with the demo account, and Safari on a real iPhone.
- The live bucket exists, and the render laptop can write, read and delete there. The keep-alive got its first green tick on GitHub.

### 27 Dec 2026: Day 23, finished
- **Fixed: "Downloads today" appeared a second or two late.** It waited for Backblaze to say if the daily limit is reached (0.5 to 1.7 s), although the amount comes from the database (0.1 s). Now the amount shows first, and the words only change if the limit is reached. The full test checks it.
- You did the last two points yourself: the trial event, and a YouTube video on your phone.
- Deleted with your OK, about 325 MB: the demo videos and results in `backend/output/` (not the folder `worker`), `media/demo-200/`, the logs in `.playwright-mcp/`, the caches of the test tools and the empty folders `media/` and `backend/media/`. Every photo and video was looked at first: only drawn demo pictures. The design drafts in `tmp/design/` are still there.
- To make the README's pictures again, first run `npm run demo:youtube` inside `backend/video/`: its video was among the deleted ones.

### 27 Dec 2026: Day 23, the eleven design problems
- You chose all eleven, so all are fixed. What is different now stands in the table of Day 23, and the rules behind it in `DESIGN.md`.
- **The usual times** ("1 to 3 minutes" for a reel, "5 to 20 minutes" for a YouTube video) come from the renders on this laptop. If a slower laptop makes the videos one day, change the words in `frontend/src/lib/render-rules.ts` (`USUAL_TIME`).
- The light in the ending is in every YouTube video that is made from now on. Finished videos don't change.
- The README's pictures and film were made again, with drawn pictures only, because two scenes looked different.
- The empty folder `frontend/src/app/login/` is gone. It was left over from moving the login pages on 25 Dec, and Git never had it. Nothing else was deleted: the old files listed in Day 23 still wait for your answer.
- Tests: the full test (118 s), 133 tests for the worker, 79 for the database, TypeScript, ESLint, Prettier and the colour check. All pass. Every screen was checked again at 360 to 1440 px in both modes, with large text, by keyboard and without internet; the frames at 13 widths with up to 15 videos; the login on phones held sideways in 8 sizes. One YouTube video was made in full quality, to look at its ending.
- The full test failed once in between, and the website was right: it said "about 400 MB" of the free downloads are left, and the test only accepted 300 to 399. The test is corrected.
- **Not tested:** Safari and a real iPhone. There, look at the login with the phone held sideways, and at the picture in the player.

### 27 Dec 2026: Day 23, final checks before deploying
- You asked for both parts at once: test everything, fix the bugs, tidy the folders, rate the design. Everything ran on this laptop with drawn pictures and the stand-ins for Supabase and the storage. Only the tests of the access rules use the real database, and they save nothing. Your real data wasn't touched.
- **All 8 suspected bugs were real and are fixed:**
  - Photos and clips that can't load now say why (the daily limit, no connection, or a clip this browser can't play), and come back by themselves with the internet. Before, a tile stayed blank or the browser was blamed.
  - A YouTube video with too little for 2 minutes can't be started. The page says how much is still missing.
  - No more "downloads 0 MB".
  - "Retry" and "Make final video" ask first if today's free downloads are probably not enough.
  - The keyboard keeps its place after deleting a video.
  - The black Next.js button is switched off, and the full test saves everything it prints in `full-test/logs/`.
- One more suspicion was no bug: the worker does say when the daily limit is reached while downloading. A new test guards it.
- **8 more bugs turned up and are fixed:**
  - Without internet, the end of an upload replaced the whole website with the browser's error page, and the list of failed files was gone.
  - After a render that broke off while downloading, the website counted its downloads as 0.
  - The keyboard also lost its place after removing or restoring all pictures of a view, and its ring could hide behind the phone's menu.
  - "Removed" was unreadable in light mode, in the large view.
  - With large text, the bin covered the words in the list of videos.
  - With "reduce motion", the picture of an upload stood still, so it showed no progress.
  - `backend/laptop/stop.ps1` stopped halfway if Windows printed an error.
- **Folders:** `components/events/` had 31 files. They now stand in `events/`, `videos/`, `render/`, `forms/` and `ui/`. No unused code was found. `CLAUDE.md` had four old facts (fonts, blur check, backup, folder list).
- **Security:** nobody and the demo login get no private data and change nothing (14 pages, all API routes, 17 actions). No key and no student media in the 302 files of Git or its whole history. No known weakness in the website's packages.
- **Ratings: 17 of 20 and 32 of 40**, with 11 design problems. They are in Day 23, and nothing of the design was changed.
- Tests on the final code: the full test with two new steps and more checks in the old ones (115 s), 133 tests for the worker, 79 for the database, TypeScript, ESLint, Prettier, Ruff and the colour check. All pass. Every screen was also checked at 360 to 1440 px in both modes, with large text, by keyboard, with "reduce motion" and without internet.
- **Not tested:** a real iPhone and Safari, a real screen reader, and the new messages on a real phone.

### 27 Dec 2026: after Day 22, uploads from the phone stayed at 0%
- **Cause:** the storage only takes files from the addresses on its list. Your Wi-Fi gave the laptop a new address (192.168.0.7 became 192.168.0.6), and the new one wasn't on the list. To the browser that looks like a broken connection, so the page kept trying without a word.
- **You decided to skip this until deploying:** step 2 of `docs/storage.md` (`npm run setup:storage`) with a temporary key. Until then, uploading works on the laptop only. The step now puts every address of your Wi-Fi on the list, so a new address there no longer matters. In another Wi-Fi, repeat it.
- The upload page now says at once that the storage doesn't accept the address, and where the steps are. An ordinary broken connection still just tries again.
- Tests: the full test passes with two new steps (a refused address, and a connection that breaks for a moment). The question to the real storage gives the right answer for three addresses. **Not tested:** the longer list in the real storage, because only your temporary key can set it.

### 27 Dec 2026: Day 22, demo event and README
- **The last screen of the videos** now says "Thank you for watching" instead of the name of the music, as you asked. The licence of the music (CC BY 4.0) still asks for the credit, so **put the credit line below every post**. The website shows it next to an approved video. Older videos keep the old ending until they are rendered again.
- **"Downloads today" is fixed.** It only counted renders, but watching and downloading a video also uses the daily limit. Now watching a video, listening to a clip, looking at a large photo and downloading count too. It is an estimate, and it starts from today: what you watched before can't be known.
- **Demo login:** looks at the demo event only. The database refuses every change by it, also a new password, because everybody who tries the demo shares that login. You make the login yourself in Supabase, then `database/make_demo.py` gives it the demo role (guide: `database/README.md`).
- **Demo event:** "Demo: Annual Day" is in the real database and storage, with a reel (50 s) and a YouTube video (257 s of work), made from drawn pictures only. You approved both on 27 Dec. Its files are never deleted after 30 days. Guide: `docs/demo-event.md`.
- **README:** what it does, how it works, setup steps, pictures and a demo video of about a minute. `npm run pictures --prefix full-test` makes the pictures and the video again, with drawn media and the stand-ins only.
- Database: `0015_downloads.sql` (a new table) and `0016_demo_login_is_fixed.sql` (one rule for the demo login) were run. **My mistake:** I wanted to only try out 0016 first, but that try already saved it. I checked it afterwards: it is complete, it only acts on the demo role, and your admin login is unchanged.
- Tests: 79 for the database, 132 for the worker, and the full test (102 s), all pass. The full test now also logs in as the demo account and sends 28 requests of the admin again, the uploads and 7 kinds of changes (create an event and a video, edit a clip and a title, start a render, approve, delete): nothing changes. The README's steps "Try it without any account" were followed in a fresh folder without any keys, and the full test passed there too.
- **Not tested:** the demo login with the real Supabase (it doesn't exist yet), changing the admin's password since 0016, the new counting with your real videos, and the first download of HyperFrames' browser on a new laptop (this laptop already had it).
- **Restart the render program** if it is still open, so it knows the new ending.

### 26 Dec 2026: Day 21, real event trial (closed on 27 Dec)
- You made a reel (21 s, 136 s of work) and a YouTube video (136 s, 189 MB, 13 minutes of work) from a real event on your phone.
- **The finished YouTube video couldn't be loaded:** Backblaze's free plan has a daily download limit (about 1 GB), and it was used up. Every render downloads all photos and clips again: 61 + 236 + 664 MB for the three renders of this evening. It starts again at 5:30 in the morning.
- Fixed: the website and the worker now say that the limit is reached. Before, they blamed the internet or the keys. The full test has a new step for it. Not checked on a real phone yet.
- Built, as you asked: the page "Start render" says how much the render downloads, and whether today's free downloads are probably enough. It only informs. The full test covers it. Not checked on a real phone yet.
- Built on 27 Dec, as you asked: "Downloads today" beside the storage on the Events page (below it on a phone). It shows what today's renders need of about 1 GB, or that the limit is reached. The full test covers it, 360 to 1440 px in both modes. Not checked on a real phone or with your real data yet.
- You asked for a check of the whole website, a search for leaked keys and tidier folders. The key search is done and most of the code is read. Nothing was fixed or moved yet. You moved the rest to the new **Day 23**, so deploying is now Day 24.
- 27 Dec: you watched the YouTube video and approved it. You are happy with both videos, so no limit, timing or volume was changed.
- You closed the day and keep the trial media for now. Deleting it, and playing a YouTube video on the phone, are now on Day 23.
- Still open: how to download less (see Decisions).

### 26 Dec 2026: after Day 20, reels from several clips
- You decided: a reel is no longer made from exactly one clip. Now it takes 1 to 10 clips, together up to 60 seconds.
- Each next clip rises through the gold doorway, like the first one. Upright and sideways clips can be mixed.
- The clips play in the order of the time in their names, as in a YouTube video. They can't be moved by hand.
- The page shows the length of all clips together. If it is more than 60 seconds, it says so, and the render isn't started. The render laptop checks it again.
- If one clip is too blurry, the reel is made from the others, and the report says why.
- **Restart the render program once**, so it knows the new rules. The database didn't change.
- Tests: the full test now makes a reel from two clips. The worker has 2 new tests. **Not tested:** real clips from the S24.

### 26 Dec 2026: after Day 20, choosing several files at once
- You could choose only one photo or clip at a time. For a YouTube video the website already allowed several, but nothing said how. Now a short tip under the button does, with other words on a phone than on a computer.
- A reel still took exactly one clip then (changed later that day).
- The full test now presses the real button and chooses three photos and a clip together. It passes. **Not tested:** the photo window of a real phone.

### 26 Dec 2026: after Day 20, details right after uploading
- Built, as you asked: before the first render, a reel in the list shows the length, resolution and size of its uploaded clip ("Clip length", "Clip size"). After the render, the finished video's details take their place. A YouTube video shows how many photos and clips it uses.
- The resolution is read from the clip's file while uploading, also for upright clips, MOV and HEVC. Clips from before today show no resolution.
- Database: `0014_clip_resolution.sql` was run. It only adds two columns.
- Tests: the full test (with a new step) and the 74 for the database pass. 320 to 1440 px, both modes, no accessibility problems. **Not tested:** a clip straight from the S24.

### 26 Dec 2026: after Day 20, video details, editing, longer reels, music and speed
- Built, as you asked:
  - The videos of an event show a small picture, the length, resolution and size, and a status: Not rendered yet, Waiting, Rendering, Failed, Ready to check or Approved.
  - "Edit clip": cut the start and the end, or turn the clip's own sound off. "Edit title" on the video's page. The next render uses both. The uploaded file never changes.
  - Reels from clips of up to 60 seconds. The limit of 200 MB was too small for that (a 60-second test clip has 209 MB), so it is now 300 MB.
  - Five more tracks by Kevin MacLeod (CC BY 4.0), 25 seconds of each to listen to before a render, and the credit line next to an approved video.
  - Round buttons that react at the moment of pressing, and a spinner on links to slow pages.
- The delays, measured: each page asked for the login first and only then for its data; the sizes were counted anew on each visit (0.2 to 1.7 s); and connections to the database were closed after 4 seconds. Now both questions go out together, the sizes are remembered for a minute, and connections stay open for a minute. A deleted video disappears at once.
- Speed of a reel from a 60-second clip on this laptop: 2 min 44 s for a video of 1 min 6 s.
- Database: `0013_video_details_and_clip_edits.sql` was run. It only adds columns.
- Tests: 74 for the database, 127 for the worker, and the full test, which now also cuts a clip, changes a title and looks at the list. No accessibility problems on the new screens, 320 to 1440 px, and no sideways scrolling.
- Videos that were made before today show no length, resolution or size until they are rendered again.
- **Not tested:** the new pages with your real login, a real phone, and how the tracks sound to a person (only measured: even loudness, no gaps, repeats exactly on the beat).
- For Day 24: choose the Vercel region next to the Supabase project, because every question to the database travels that way.

### 26 Dec 2026: after Day 20, deleting one video
- Built, as you asked: a bin next to the MB of each reel and YouTube video on the event page. It asks first, then deletes the video, its photos and clips and its finished versions, also from the storage. The event and its other videos stay. The demo account doesn't see the bin.
- Built, as you asked: "Delete video" also on the video's own page, under the title. It leads back to the event. Files that are still uploading to this video are stopped first.
- If the storage doesn't answer, the video stays in the list, and pressing "Delete video" again finishes the rest.
- Tests: the full test now also deletes its reel (from the list) and its YouTube video (from its page), and checks that nothing else is gone. 67 for the database (1 is new). All pass. **Not tested:** deleting a video in the real storage.

### 26 Dec 2026: Day 20, the quality checks
- Built: `npm test --prefix full-test` tests the whole way of a video in 72 s: log in, create an event, upload photos (also from an iPhone) and a clip, render, watch, approve, download. The website, the worker and the browser are real; Supabase and Backblaze are stand-ins, so it can't touch real data. Guide: `full-test/README.md`.
- Screens: every screen at 320, 360, 390, 768, 1024 and 1440 px, and with the phone held sideways. No sideways scrolling, no small buttons.
- Fixed: with text enlarged to 200%, three pages scrolled sideways and the counters on the login page were cut off.
- Accessibility (axe, 20 screens and states, both modes, phone and laptop): three kinds of problems found and fixed: the names of clips for voice control, reaching the large view with the keyboard in Safari, and a main heading on error pages. Now 0 problems. Approving a video works with the keyboard alone.
- Speed (Lighthouse, mobile, performance / accessibility): login 100 / 100, events 94-100 / 100, event 100 / 100, upload page with 60 photos 86-88 / 100. With a really slowed-down phone and connection instead of Lighthouse's estimate, the upload page gets 98 and shows its content after 1.7 s.
- Tests: 66 for the database, 120 for the worker, and the full test: all pass.
- **Not tested:** a real phone, Safari, and an upload with the new website to the real storage.

**Security checklist** (no open items)

| Checked | Result |
|---|---|
| Visitors, and a login with a forged cookie | Every page leads to the login page, and all 9 requests for uploads, renders and downloads are refused |
| Demo account | Can only look. The admin's pages send it away, and only the list of a render that it may see answers |
| A video that isn't approved | Can't be downloaded, not even by the admin |
| Real database without a login | All tables refuse, except the one `health` row. The access rules pass their 66 tests |
| Real storage without a signed link | Refused |
| Sign-up | Closed; only email logins exist |
| Secrets | Not in the browser's files, not in the project's files, not in the Git history |
| Photos and videos in Git | Only the logo and the demo media |
| Known weak spots in the packages of the website and the video maker (`npm audit`) | None |
| New: rules for the browser (`next.config.ts`) | Pages only load from and send to our own website, the database and the storage. Other websites can't show ours inside themselves |

### 26 Dec 2026: Day 20 (first task only), the new design
- Built: First Light on every screen, in light and dark mode, with the new name GT Studio. The switch is in the menu and on the login page.
- Built: the login page with the sunrise, the students and two counters. The numbers are real: a new function in the database (`0012_count_made_videos.sql`) gives visitors only the two totals, and nothing else. A counter at zero isn't shown.
- Built: the Events list as skies that get lighter: New, In progress, Ready to check, Approved. Tall and wide frames stand for the videos, and are gold when approved.
- Built: the upload scene. Students let the photos fly like kites, each as high as it has been sent, and the sun rises with the whole upload. Files can also be dropped onto the page on a computer.
- Built: the approval moment. A light runs around the video, students celebrate, and kites go up. It happens once; the golden edge stays.
- Tested in Chrome with stand-ins for Supabase and B2: the main screens from 360 to 1920 px in both modes (no sideways scrolling, no errors), keyboard on the login page, reduced motion, demo account, cancelled and refused uploads, internet lost during an upload, a slow or failing database. Smooth on a processor slowed down four times.
- Tests: 66 for the database (1 is new), all pass. `npm run check:colors` now checks both modes.
- **Not tested:** a real phone, Safari on iPhone and iPad, and the new website with the real Supabase and B2.

### 26 Dec 2026: Day 19, the render laptop runs by itself
- Changed plan: your laptop is the render laptop. The office only gets the link to the website, because the project can't be installed there. When this laptop is off or asleep, new videos wait in the queue.
- Built: `backend/laptop/setup.cmd`. It checks Node, Python and FFmpeg, prepares the rest, tests the settings and the connections, and needs no administrator rights. In a fresh copy, in a folder with a space in its name, the first part took 50 s.
- Built: Windows looks every minute if the worker runs, and starts it if not, without a window. So it comes back after a login and after a crash. Somebody has to be logged in to Windows.
- Built: icons for Start, Stop and Status, in a folder on the desktop. Stop puts an unfinished video back into the queue, and the worker then stays off until Start.
- Built: the laptop stays awake while a video is made. Closing the lid still means sleep. On battery, Windows allows it for only about 5 minutes longer than usual, so long videos need the charger.
- Built: the backup runs by itself once a month. It tries daily at 11:00 until the month has one, and writes `backend/logs/backup.log`.
- Guide: `docs/render-laptop.md`.
- Tested with stand-ins for Supabase and B2: a crash while idle (back after 25 s), Stop in the middle of a video (5 s, back in the queue), a crash in the middle of a video (made again by itself), and the backup task run twice (only one backup).
- Times on this laptop: a full demo event with 13 photos and 3 clips became a 2-minute video in 3 min 22 s. 50 clips (10-30 s, Full HD, 60 fps, HEVC, made from the demo clips) became a 5-minute video in about 14 minutes, while other tests ran for a part of that time.
- Tests: 120 for the worker (3 are new), all pass.
- The setup ran on this laptop for real: two tasks are in the Task Scheduler, in the folder "School Video Maker", and the worker is on.
- **Removed again, as you asked:** both tasks and the desktop folder are gone from this laptop, and Windows starts nothing of this project. You start the worker by hand, and make the backup by hand once a month. Staying awake during a render is part of the worker itself, so it still works.
- **Still open:** from 28 or 29 Dec, I check that the storage has deleted the test files.

### 26 Dec 2026: Day 18, cleanup, storage, backup and keep-alive
- Built: 30 days after the upload, the website no longer shows, counts or uses photos and clips. It says how many were deleted, and that finished videos stay. Backblaze does the deleting. It doesn't tell the website, so the website looks at the age of each file, and stops half a day early. The render laptop follows the same rule.
- Built: previews now go into the folder that is emptied after 30 days, so only final videos are kept. Previews from before today stay until their event is deleted.
- Built: deleting an event also deletes its photos, clips and videos in the storage, with hidden versions. If that breaks off, the event stays, and "Delete event" can be pressed again. The question now says that finished videos are lost too.
- Built: a storage meter on the Events page, only for the admin. From 8 GB on, a warning stands at the top of the page. If the storage doesn't answer, only the meter is missing.
- Built, after your answer to question 6: the warning has a button, such as "Free up 2.1 GB". It lists the approved videos and asks first, then deletes their uploaded photos and clips. The finished videos stay. Left out are videos that aren't approved, and ones with a newer render or newer files. Later you asked to see the button all the time: below 8 GB it is in the Storage card. For this, the database has a small new migration (`0011`), and its 65 tests pass.
- Changed, after you tried it: "Free up space" now opens its own page. It shows the approved videos with their files, small pictures and sizes, and you choose which videos to clean. Below, it lists the videos whose files are still needed, and why. The event page shows the admin what each video takes up, in MB and as a share of the 10 GB, and the event's total.
- Built: `backup.py` saves the database into `backend/backups/`, and puts back what is missing after asking (`docs/backup.md`). It has no logins or passwords.
- Built: `.github/workflows/keep-alive.yml` asks the database three small questions, twice a day (`docs/keep-alive.md`). Nothing is on GitHub yet, so it doesn't run before Day 24.
- On the real services: the bucket has the 30-day rule. Your approved reel is there, and so is its raw clip. The bucket holds about 400 MB, 4% of the free 10 GB. Deleting 900 tiny test files took 1.7 s, and measuring takes 0.5 to 2 s. `npm run check:storage` has five new checks. The script of the keep-alive got its answers, and failed as it should with a wrong key.
- Restore, on the real database: I added a test event with a video, saved, deleted it and got both back. Then I removed them again. Your own data has the same numbers as before.
- **Not finished: the test with a shortened time.** Backblaze needs at least 1 day to hide a file and 1 more to delete it. The rule for the small test files is written, but only you can switch it on, because it needs a temporary key (step 2 in `docs/storage.md`). You did that later on 26 Dec, so the two days are running. The check moved to Day 19.
- With stand-ins for Supabase and B2, in development mode and as a finished build: files that are partly or all too old, the warning at 8.2 GB and none at 7.9 GB, no storage, a deletion that fails halfway, and a file that arrives during the deletion. The demo account and a signed-out visitor could not delete anything, and don't see the meter. A real preview render went into the right folder.
- Checked at 360 to 1440 px: no sideways scrolling, everything to tap is at least 44 px, no browser errors.
- Tests: 117 for the worker (8 are new), all pass. Three of the new ones need `SUPABASE_DB_URL` in `backend/.env`, and are left out without it.
- Added inside `backend/worker/`: the Python packages `psycopg` and `tzdata`, for the backup.
- Built, after your answer to question 7: approving a final video deletes the older final versions of the same video. The question before it says so. If the storage doesn't answer, the approval still counts, and the next approval deletes the rest.
- Good to know: a final video that is never approved stays until a newer one is approved or its event is deleted.
- **You tested the backup** with your own `backend/.env`: it saved 1 event, 226 photos and clips, 7 videos and 6 renders.
- Not tested: Safari (iPhone and iPad). Your own tests of the storage meter, of approving a newer version and of deleting an event are still open.

### 26 Dec 2026: Day 17, approve and download
- **You tested it on your phone** with the real storage and database, and confirmed that it works, also in WhatsApp. I checked: the final video of a reel (15 s, 17.6 MB) was done 72 seconds after the worker took it, and it is approved.
- **Not tested: the same with a YouTube video.** You decided to go on without it, because both types are downloaded in the same way. The real event on Day 21 will show it. The database has no finished one yet. A final video from the 200 demo photos in `media/demo-200/` failed: they are copies of a few pictures, so 187 were left out as nearly the same, and the rest fills only 114 seconds. The demo clips in `backend/demo/` have to be added.
- Built: a finished video plays at the top of its page. Below it is what was used, and what was not, with small pictures and the reasons.
- Built: "Approve video" asks first whether you watched it to the end. Only a final video can be approved, not a preview; the database refuses anything else. Every new render has to be approved again.
- Built: under a preview, "Make final video" starts the full quality with the same music, in one tap.
- Built: "Download video" saves the file with a clear name, such as "Sports Day - Reel - 20 Dec 2026.mp4".
- A new render never hides an older video: while it waits, runs or has failed, the last finished one stays on the page. An approved one can still be downloaded, also after a newer preview.
- Private links: 15 minutes for a download, 30 to 60 minutes for watching. If a link ends while a video plays, the page gets a new one and goes on at the same place. Until it ends, a copied link works for everybody who has it (`docs/storage.md`).
- Tested with the real render worker, but with stand-ins for Supabase and B2 on this laptop: preview of a reel (33 s), final video (47 s), watched to the end, approved and downloaded. The downloaded file plays from start to end.
- Also tried: no internet, a storage or database that doesn't answer, an expired login, a missing file, a title with quotes and an emoji, and a list of 250 files.
- On the real services: the database has the new migration, and its 65 tests pass. `npm run check:storage` has a new check for the download's name, and all 13 are fine. There, a download link still worked 14 minutes after it was made, and was refused after 16 (tested with links dated back).
- Signed out, the page, the video's state, the download, the list and the file in the storage were all refused, although the exact addresses of a real video were used. The demo account can watch videos of demo events, but can't approve or download.
- **Fixed while testing:** (1) If the storage failed while the page was still loading, no message appeared. (2) After getting a new link, the video stood still instead of going on. (3) On tablets, the text beside a reel was squeezed and stuck out of its card.
- The format fits WhatsApp: H.264 (High), AAC sound, 30 frames a second, and 4 to 18 MB for a reel of 15 seconds.
- Checked at 360 to 1440 px, in development mode and as a finished build: no sideways scrolling, everything to tap is at least 44 px, no browser errors.
- For Day 18: every render keeps its video in the storage, also previews and videos that were replaced. The plan has no task yet that deletes them.
- Not tested: Safari (iPhone and iPad), and downloading a large YouTube video over a slow phone network.

### 26 Dec 2026: Day 16, live status and failures
- **You tested it on your phone** with the real storage and database, and confirmed that it works. The worker's log shows the preview of a reel, done 41 seconds after the worker took it. A YouTube video from only one file failed with a clear reason: too little media for 2 minutes.
- Built: the video's page changes by itself between waiting, rendering, done and failed. Supabase tells the page about each change. The page also asks every 30 seconds, in case a network blocks that connection, and as soon as you come back to it.
- Built: the worker gives a sign every minute. Without one, the page shows "Render laptop offline", when it was last seen, and what happens to the video.
- Built: a failed render shows its reason, with "Retry" (same quality and music) and "Change quality or music".
- Built: a render that was cut off goes back into the queue when the worker starts again. After 3 cuts it fails, so a video that always stops the laptop can't block the others. A render that hangs is stopped after 2 hours.
- Built: log files in `backend/logs/`, at most about 6 MB together.
- Tested with real renders, but with stand-ins for Supabase and B2 on this laptop:

| Test | Result |
|---|---|
| A change of the status shows on the page | after about 0.1 s |
| The page's live connection breaks and the status changes meanwhile | shown about 1 s later |
| No more signs from the worker | "offline" after 177 s, and gone 30 s after the next sign |
| Worker ended by force in the middle of a render, twice | finished after the next start, no programs or files left over |
| Ctrl+C in the middle of a render | back in the queue, and it doesn't count as a cut |
| Only a blurry photo, with a reel waiting behind it | fails with "Too blurry", then the reel is made |

- On the real services: the database has the new migration, and its 61 tests pass. Supabase's own check gives news about a render only to the admin, not to the demo account or a stranger. The real worker's sign arrived in the database.
- **Found while testing:** Supabase's library could connect before it had read the login. The page then never got any news, without an error. It now reads the login first.
- Checked at 360 to 1440 px, in development mode and as a finished build: no sideways scrolling, everything to tap is at least 44 px, no browser errors. The live part adds 63 KB, only while a render waits or runs.
- Run the worker on one laptop at a time: at its start it takes over every unfinished render.
- You also tested it on iOS, and confirmed that it works.
- Not tested: a real power cut, and the 2-hour limit in real time (tested with 3 seconds).

### 25 Dec 2026: Day 15, render jobs
- **You tested it on your phone** with the real storage and database. The worker started 5 seconds after you pressed "Start render", and the preview of a reel (17 s, 4 MB) was done 84 seconds later. I checked: the job says "done", the video is in the storage, and no media is left on the laptop.
- The render laptop has its own keys in `backend/.env`; the steps are in `docs/render-worker.md`.
- Built: "Start render" on each video's page leads to a form with the quality (preview or final) and the music. The page then shows the newest render: waiting, rendering, done or failed. It changes after reloading the page; live status comes on Day 16.
- Built: the render worker (`backend/worker/src/worker.py`). It looks into the queue every 10 seconds and makes one video after another. Start it inside `backend/worker/` with `.venv\Scripts\python src\worker.py`, and stop it with Ctrl+C.
- Music: there is only one track, so the choice is Fresh Lift or no music. Without music, only the clips' own sound is heard, for example for a speech. A video with photos only is then silent.
- The same video can't wait or render twice, even after a double tap. An empty video, and one whose files are still uploading, are refused with a reason.
- With each render, the database keeps what was kept and removed, with the names from the phone and the reasons. Day 17 shows it.
- Tested with real renders, started on the website, but with stand-ins for Supabase and B2 on this laptop:

| Video | From taking the job to "done" |
|---|---|
| Three reel previews from a 10 s clip, started together | about 35 s each, one after another |
| YouTube video from the demo folder (2:01), full quality | 4 min 30 s |

- Also tried: no internet at the start, during the upload and while saving (it waits and goes on), Ctrl+C in the middle of a render (the video goes back into the queue and is finished after the next start), a second worker (it stops with a message), and an event that is deleted during its render (its video is deleted too). After each of them, no photos, clips or videos were left on the laptop.
- On the real services: the database has the new column and rule, and its 60 tests pass. The worker's storage code sent, read and deleted a 12 MB test file in the real bucket.
- Requests past the screen, signed out and as the demo account, were refused, and so were made-up values.
- **Found while testing:** Backblaze only hides a file when it is deleted in the usual way, and it still takes up space. The worker now really deletes it. Day 18 needs the same for deleted events.
- Checked at 360 to 1440 px, in development mode and as a finished build: no sideways scrolling, everything to tap is at least 44 px, no browser errors.
- Added three Python packages inside `backend/worker/`: `requests`, `boto3` (storage) and `python-dotenv` (settings).
- Known gap: after a power cut or a closed window, a render stays on "rendering" and can't be started again. Day 16 has the task for it. Ctrl+C is fine.
- Not tested: Safari (iPhone and iPad), and a YouTube video or several renders in a row with the real storage and database.

### 25 Dec 2026: Day 14, review screen
- **You tested it on your phone** with the real storage and database, and confirmed that it works. The website's log shows three photos removed, one restored, then three removed and restored together, and no errors. The 200 numbered demo photos for it are in `media/demo-200/` on this laptop. Git ignores that folder.
- Built: reviewing happens on the video's own page, where the photos and clips already are. Buttons with counts show all, photos, clips or removed ones.
- Tapping a picture opens it on the whole screen. Swipe, arrow keys or the two round buttons go to the next one. Clips play there too. The small picture shows at once; the full photo loads only when you stop at it, which saves mobile data.
- Remove and restore one in the large view, or several with "Select" and "Select all". Nothing is deleted: removed files stay in the storage until the 30 days are over, and wait under "Removed".
- A wrong clip in a reel can now be replaced: "Remove clip", then choose another. This closes the known gap from Day 13.
- The limits count only what is used. Restoring is refused if the video would get more than 200 photos, 50 clips, or a second clip in a reel. A removed file that is chosen again is not uploaded twice; a message says to restore it.
- **Fixed while testing:** if the connection broke in the middle of the server's answer, a photo could look removed although it wasn't. The screen now remembers each change itself, and takes it back if it failed. Several files are changed in one request, so either all change or none.
- Tested with stand-ins for B2 and Supabase on this laptop, in development mode and as a finished build: 200 photos and 10 clips, no internet, a database that doesn't answer, an expired login, removing during an upload, quick removals one after another, leaving and coming back, and working by keyboard only.
- Speed: with the laptop's processor slowed down 6 times, no step of scrolling took longer than 35 ms. The page is 53 KB for 210 files, plus the small pictures.
- A signed-out visitor lands on the login page. Copied requests sent signed out and as the demo account were refused, and so were damaged ones. The demo account can look, but has no buttons to change anything.
- Checked at 360 to 1440 px: no sideways scrolling, everything to tap is at least 44 px, no browser errors.
- Good to know: the numbers on the events pages count everything that was uploaded, also removed files, because those are still stored.
- Known gap: only Safari can show a HEIC photo in full. Other browsers show the small picture, with a note.
- Not tested: Safari (iPhone and iPad).

### 25 Dec 2026: Day 13, clip uploads
- **You tested it on your phone** with the real storage and database, and confirmed that both checks work: the large clip with airplane mode, and playing a clip from the S24. The website's log shows one clip upload in that test (18 requests for parts, so at most 90 MB) and no errors.
- Built: a reel's page takes one clip, and a YouTube video's page takes photos and clips together, with one button. Tapping a clip plays it.
- How a clip is sent: in parts of 5 MB, three at a time, straight to the storage. Only a part that failed is sent again. The server then puts the parts together, checks the file, and only then adds it to the video. After a longer problem, "Try again" sends only what is missing.
- Refused before uploading, with a reason: clips over 60 seconds, under 3 seconds or over 200 MB, damaged files, and other file types. The 3 seconds are the render laptop's rule from Day 7. The length is read from the file itself, so it also works in browsers that can't open HEVC.
- Limits: exactly 1 clip for a reel, 50 clips and 200 photos for a YouTube video. The server checks them again at the end, for example when two phones upload to the same reel.
- "Cancel upload" asks first. What has already arrived stays, and the parts of the unfinished clip are deleted.
- Closing or reloading the page during an upload gives a warning, and so does "Log out". iPhones don't show the first one: Safari has no such warning.
- The screen stays on during an upload. Checked on this laptop; phones allow it only on the live https site (Day 24).
- Tested with stand-ins for B2 and Supabase on this laptop: 105 MB with 20 seconds without internet (nothing sent twice), connections cut in the middle of the parts (4.6 MB of 127 MB sent again), and a failure of more than a minute (it went on at 30%).
- Tested on the real storage with `npm run check:storage` (now 12 checks): parts become one file, a missing part is noticed, and a cancelled upload is gone. The bucket already allows uploads in parts, so its setup doesn't have to be repeated.
- Wrong requests past the screen, and requests as the demo account and signed out, were all refused.
- **Fixed while testing:** (1) If the connection broke in the middle of an answer from our server, a file could count as sent although it wasn't. The last check noticed it, so nothing wrong was saved, but the upload failed. Day 12's photo uploads had the same mistake. (2) The first clip after opening the page got a white picture.
- Checked at 360 to 1440 px, in development mode and as a finished build: no sideways scrolling, everything to tap is at least 44 px, no browser errors.
- The folder `components/photos` is now `components/uploads`.
- Known gap: a wrong clip in a reel can't be replaced yet. Removing comes on Day 14; until then, create another reel.
- Not tested: Safari (iPhone and iPad), and a browser that can't play HEVC (it should show the clip's name instead of a picture).

### 25 Dec 2026: Day 12, photo uploads
- The private test bucket on Backblaze B2 exists, with its rules. The steps are in `docs/storage.md`. `npm run check:storage` inside `frontend/` passes all nine checks on it: for example, a link stops working after its time, and other websites may not upload.
- **You tested it on your phone** with the real storage and database: 20 photos arrived and show as small pictures, also with the Wi-Fi switched off for 10 seconds. The website's log shows 20 saved photos and no errors.
- Built: each video has its own page. On a YouTube video's page you choose photos, see the progress of each one, and then see them as small pictures.
- How an upload works: the server checks the login, the video, the type, the size and the number of photos, then gives a link for exactly one file, valid for 10 minutes. The phone sends the photo straight to the storage. The server then looks in the storage whether the photo is really there, and only then adds it to the video.
- After a problem, a photo is tried again by itself for about a minute. Without internet it waits as long as needed. Uploading goes on while you look at other pages of the website, but not after closing or reloading it (Day 13 adds a warning).
- Refused, with a reason: other file types (also a PDF that is named .jpg), photos over 15 MB, more than 200 photos, and a photo that was already chosen for this video.
- HEIC: iPhones read it themselves. For other browsers a reader (2 MB) is loaded, only when it is needed. If a small picture can't be made, the photo is uploaded anyway and shown with its name.
- B2's rules, checked in its own documentation: 10 GB of storage is free, downloads up to 3 times the average stored amount each month, and requests are free. "Deleted after 30 days" means hidden after 30 days and deleted one day later.
- Before that, tested with small stand-ins for B2 and Supabase on this laptop, in development mode and as a finished build: 20 photos of 12 megapixels with 10 seconds without internet (all arrived, none twice), a busy storage, an expired login, a database that doesn't answer, an event deleted during the upload, HEIC without internet, and the limit of 200.
- I also sent wrong requests past the screen: a wrong type or size, a photo that never arrived, a file that isn't a photo, and requests as the demo account and signed out. All were refused. Both kinds of links stopped working after their time.
- Checked at 360 to 1440 px: no sideways scrolling, and everything to tap is at least 44 px.
- The event page no longer has the empty places "Upload" and "Review" from Day 11, because both belong to a video. Each video in the list now opens its page.
- Added three small packages: `aws4fetch` (signs the links), `libheif-js` (reads HEIC) and `server-only` (for the check script).
- Known gap: a photo that you want in two videos has to be uploaded twice. The database could share it, but the plan has no task for it.
- If the laptop gets another address in the Wi-Fi, uploading from the phone stops until the setup step in `docs/storage.md` is repeated.
- Not tested: Safari (iPhone and iPad), and a HEIC photo from a Samsung phone.

### 25 Dec 2026: Day 11, events
- Built: the events list, forms to create and edit an event, deleting (it asks first), the event page with places for Videos, Upload and Review, and "Create video" with the type and a title.
- An event's status is worked out from what is in it: "New" while it is empty, then "In progress". Queued, rendering and done are added with the render jobs (Days 15 and 16).
- Dates are written like "22 Dec 2026". A new event starts with today's date in India.
- A video's title starts with the event's name and can be changed. It follows the same limits as the video maker: 60 characters, and at most 18 letters in one word.
- The rules are in `frontend/src/lib/event-rules.ts`. The form uses them for quick messages, and the server checks them again. Reading events is in `events.ts`, changing them in `event-actions.ts`.
- Every change checks on the server that the admin is logged in. The demo account sees demo events without any buttons to change them. I also copied the admin's requests and sent them as the demo account and signed out: all were refused.
- Tested in development mode and as a finished build, with a small stand-in for Supabase on this laptop, because I must not type your password: the back button, double taps, no internet, a database that doesn't answer, an expired login, and an event that was deleted meanwhile. What you typed stays in the form after a problem.
- The real database was only asked whether it understands the new requests for reading events (it does). You then tried it on your phone with the real database, and it works.
- Checked at 360 to 1440 px: no sideways scrolling, and everything to tap is at least 44 px. The database tests (59) still pass.
- Fixed while testing: text typed before the page had fully loaded was lost, and the rule in `.gitignore` for private `events/` folders hid new website code (as on Day 1).
- The three login forms now share their logic with the new forms. I tested them again.
- Known gap: a video can't be renamed or deleted yet. The plan has no task for it.
- Not tested: Safari (iPhone and iPad).

### 25 Dec 2026: Day 10, admin login
- Built: real login and log out, "Forgot password?" by email, a page to choose a new password, and clear messages for everything that can go wrong.
- You are the only admin. Public sign-up is off: a try from outside was answered with "Signups not allowed".
- How the login is checked: `frontend/src/proxy.ts` runs before every page, renews the login and sends signed-out visitors to the login page. New pages are closed by default. Each page also checks again itself with `requireAccount()` (in `frontend/src/lib/account.ts`), and the database rules from Day 9 are the last lock.
- A login without a row in the table `accounts` gets no access. `database/make_admin.py` says who the admin is; the steps are in `database/README.md`.
- You tested with the real Supabase: wrong password, right password, closing and reopening the browser, and the reset email with a new password. All four work.
- I tested with a small stand-in for Supabase on this laptop, because I must not type passwords into the real one: forged, damaged and expired logins, no internet, too many tries, Supabase not answering, and the whole reset path. Every screen was checked at 360 to 1440 px.
- Fixed while testing: the first click on "Log in" was lost after an empty try, because the button moved; the page took 39 seconds to say that Supabase doesn't answer (now about 5, or 10 with an old login); the reset form stayed on "Sending" when you came back to it.
- **Fixed after your test:** you saw a Next.js warning ("unstable value Date.now()") on the Events page. It only shows in development mode, where I hadn't tested the logged-in pages. The fix is one line in `createClient()`, so later pages are covered too. From now on, logged-in pages are checked in both modes.
- New parts in `/dev/ui`: a password field with a "Show password" button, and a notice.
- Database tests: 59, all pass, also with the real admin in the database. They now take about a minute.
- **Changed after your second test:** a fresh reset link was refused, because it was opened in another browser than the one that asked for it. Now it works in every browser. The page has "New password" and "Confirm password", and saving opens the website right away. You tried it with a real email, and it works.
- Good to know: the reset link works once and for an hour. Supabase sends 2 emails an hour, at least a minute apart. After a password change, a device that is already logged in can stay in for up to an hour.
- For now the reset link only leads to this laptop (`localhost:3000`). Day 24 has a new task to change it to the live address.
- You logged in on your phone over the same Wi-Fi, and it worked properly.
- Not tested: Safari (iPhone and iPad).

### 25 Dec 2026: Day 9, database and security rules
- Built: the new main folder `database/` with the tables, the access rules, the setup script and the tests. The guide is `database/README.md`. The tables now exist in your Supabase project (Mumbai).
- Commands, inside `database/`: `.venv\Scripts\python migrate.py` sets up or updates the database, and `.venv\Scripts\python -m pytest` runs the access tests (about 1 minute). They need `SUPABASE_DB_URL` in `database/.env`.
- Eight tables: accounts, events, media, videos, video_media (which media is in which video), jobs, worker_status and health.
- One clip can be used in a reel and in a YouTube video without a second upload. A video can't use media of another event.
- Tests: 57, all pass on the real database. The test data is never saved. Nine deliberate mistakes in the rules were each caught on a temporary copy.
- Also tried from outside, with the website's key: a signed-out visitor can read only `health`.
- Fixed while testing: Supabase's setting "Automatic RLS" adds a helper function that anybody may call. It is closed now, and the setting still works.
- Supabase's own advisor script gives no security errors or warnings. It gives five speed warnings, because the admin and the demo account have separate rules. That is on purpose: they are easier to read, and it makes no difference with this little data.
- Website: `/api/health` says "connected". Without a connection it says "not connected", and only the server's log has the reason.
- The 91 worker tests still pass. No page of the website was changed.
- Still open until Day 10: public sign-up is on in Supabase. Somebody who signs up now would see no school data.

### 25 Dec 2026: Day 8, the whole pipeline in one command
- Built: `backend/worker/src/pipeline.py` joins all the steps, and `choose.py` picks the media for a YouTube video.
- Commands, inside `backend/worker/`. One clip becomes a reel, a folder becomes a YouTube video:
  - `.venv\Scripts\python src\pipeline.py ..\demo\demo-clip-upright.mp4 --title "Sports Day" --date 2026-12-20`
  - `.venv\Scripts\python src\pipeline.py ..\demo --title "Sports Day" --date 2026-12-20`
  - Add `--preview` for a quick, rough video. The video and a report (`.json`) go to `backend/output/`.
- Choosing: if everything good fits into 5 minutes, all of it is used. Otherwise photos and clips get about half of the time each, spread over the whole event, and every clip gets one piece before any gets two. If a video would be shorter than 2 minutes, more pieces of the clips are used.
- Order: by the numbers in the file names. Phones put the date and time there, so photos and clips of the same moment stay together.
- Clear messages for: an empty folder, a blurry reel clip, only bad media, too little for 2 minutes, a wrong title or date (found before the slow work), missing FFmpeg or Node.js, a failed render, a second run at the same time, and a video that is still open in a player.
- **Privacy, fixed:** HyperFrames kept copies of photos and clip pictures in a history in the Windows user folder. Now nothing is kept there. With your OK, the old copies were deleted, and also those in `%TEMP%\hyperframes-extract-cache-u` (644 MB together).
- Temporary files are deleted after every run, also after an error or Ctrl+C. After a crash, the next run deletes them. All of this was tried with real renders.
- **Time on this laptop, in the low-memory mode that 8 GB laptops use:**

| Video | Filter | Make the video | Most memory |
|---|---|---|---|
| Reel from a 30 s clip (Full HD, 60 fps, HEVC), full quality | 9 s | 1 min 47 s | 1.8 GB |
| YouTube from the demo folder (2:01), full quality | 18 s | 4 min 41 s | 2.4 GB |
| YouTube from 200 photos and 50 clips (4:57), **preview** | 6 min 57 s | 6 min 1 s | 2.1 GB |

- Estimate for the largest event in full quality: about 20 minutes here. The office laptop is still not measured and will probably be slower.
- Tuned: the blur check gives exactly the same numbers in about half the time. A 30 s clip takes 7.6 s instead of 10.8 s.
- Tests: 91 in total. One compares the choice for 300 random events with the real planner of the video maker.
- Your phone clip works as a reel preview. The website still starts, without browser errors; it was not changed.
- Not tested: photos of a real event, and an original file from the S24.

### 25 Dec 2026: Day 7, clip processing
- Built: `backend/worker/src/clips.py`. It checks each clip, converts phone formats, cuts blurry parts out of a reel clip and picks the sharpest short pieces for a YouTube video. `report.py` writes one report for photos and clips.
- Command, inside `backend/worker/`: `.venv\Scripts\python src\clips.py ..\demo` (a folder or one clip). The result is in `backend/output/clips-demo/`: `reel`, `youtube` and `report.json`. Add `--type reel` or `--type youtube` to make only one.
- Refused, with a reason: clips over 60 s, under 3 s, smaller than 360 pixels, damaged, or without 3 sharp seconds.
- Reel: the clip is checked 6 times a second. Blur shorter than about 0.3 s stays in, because a cut would be more visible.
- YouTube: up to 2 pieces per clip, each 3-8 s long, at least 2 s apart, never across a scene change. Day 8 chooses which pieces go into the video.
- New clips are H.264, 30 fps, upright, at most 1920 px, keep their sound, and lose hidden notes such as the GPS place. HDR clips get normal colours; without that step they looked grey.
- Tests: 61 in total, about 1 minute. They also pass with Python 3.11. The clip tests write a number into every picture and a beep into every second, so they check the exact cuts and that the sound still fits.
- Fixed while testing: cuts were one picture off, the colour labels were missing, and normal white in HDR clips came out too dim.
- The blur measurement from Day 6 is 2.5 times faster now, with nearly the same numbers. Shake only counts if the photo is also soft in its weakest direction.
- Speed on this laptop, with a 30 s Full HD 60 fps HEVC clip: 16 s for a reel, 11 s for YouTube pieces. 50 such clips would take about 10 minutes.
- Your phone clip works, also as a reel preview from the Day 4 template. It came through WhatsApp (478x850, H.264), so **an original file from the S24 is not tested yet**. HEVC, .mov and HDR were tested with clips made here.
- Added a demo clip with a shaky middle: `demo-problem-clip.mp4`.

### 25 Dec 2026: Day 6, photo filter
- Built: `backend/worker/src/filters.py`. It turns photos the right way up, reads HEIC, resizes to 2160 px, removes blurry photos, near-duplicates and damaged files, and writes a report with a reason for every photo.
- Command, inside `backend/worker/`: `.venv\Scripts\python src\filters.py ..\demo`. The result is in `backend/output/photos-demo/`: the folder `kept` and `report.json`.
- Tests: `.venv\Scripts\python -m pytest` (31 tests, about 15 seconds). Code check: `.venv\Scripts\ruff check .`
- To set up Python on another laptop, inside `backend/worker/`: `py -m venv .venv`, then `.venv\Scripts\python -m pip install -r requirements.txt`.
- Two limits can be changed: `--blur-limit` (now 10, higher is stricter) and `--duplicate-limit` (now 8, higher removes more look-alikes).
- Sharpness is measured in the sharpest parts of a photo, after light noise removal and brightening, and in 8 directions separately. The weakest direction counts.
- **Fixed after your test:** your shaken phone photo was kept at first (score 321, the limit was 38). Shake leaves crisp streaks, which looked like detail. Now it is removed as "Blurred by movement". Of 28 sharp test photos none was removed, and all of them were caught when blurred by strong movement.
- The limits were chosen with Windows' wallpapers and the demo pictures, blurred and darkened on purpose. They are not tuned on real event photos yet (Day 21).
- Known limits: slightly soft photos can stay in, and about a quarter of very dark, grainy, blurry ones did in the test. If only one person moved and the rest is sharp, the photo stays. Photos of the same scene from a clearly different angle count as different.
- Kept photos lose their hidden notes, such as the GPS place. iPhone colours are converted, so they don't look pale.
- Speed on this laptop: about 0.3 s for a 12-megapixel JPG and 0.3-0.5 s for a HEIC, so 200 photos take 1-2 minutes. Memory stayed near 1.1 GB, even with a 200-megapixel photo.
- Checked: the tests also pass with Python 3.11, and six deliberate mistakes in the code were each caught by a test. Website lint and start are fine; the website was not changed.
- Added four demo photos: blurry, duplicate, damaged and a sideways HEIC.
- Tested with only one real phone photo so far, a blurry one. Sharp phone photos and a real iPhone HEIC are not tested yet.

### 25 Dec 2026: Day 5, YouTube template
- Built: the landscape logo intro, title card and ending; four scene layouts; the length worked out from the media; music for the whole video; the quick preview. The layouts are described in `DESIGN.md`.
- Commands, inside `backend/video/`: `npm run demo:youtube` (9 photos, 4 clips) and `npm run demo:youtube:large` (50 photos, 20 clips). Add `-- --preview` to any video command for the preview.
- A photo is shown 3-8 seconds. A clip is shown whole up to 10 seconds, and longer only if the video needs it. If the media can't fill 2 minutes or can't fit in 5, you get a clear message. Choosing the media automatically is Day 8.
- Fresh Lift repeats exactly on the beat in videos longer than 3 min 23 s. The numbers are in `LICENSES.md`.
- **Speed on this laptop:**

| Video | Length | Full | Preview |
|---|---|---|---|
| YouTube, large | 4:36 | 9 min 19 s | 4 to 4.5 min |
| YouTube, small | 2:01 | 3 min 30 s | 1 min 36 s |
| Reel, 30 s clip | 36 s | 1 min 34 s | 41 s |
| Reel, 10 s clip | 16 s | 44 s | 24 s |

- In the low-memory mode that 8 GB laptops use, a short sample suggests about 18 minutes for a 5-minute video on this laptop. The office laptop is still not measured and will probably be slower.
- The preview is 720p with 15 frames a second. A smaller picture alone saved almost no time; half the frames did.
- Checked: size, H.264 and 30 frames a second; no frozen, blank or white-edged frames; picture and sound within 0.02 s with test clips; 4,000 random mixes of media; 14 broken manifests (each gives a clear message); website lint, build and start.
- Fixed in the reel too: a thin empty strip above the picture while the doorway opened, and sideways clips that were shown a few pixels too small. The reel's sound is exactly as before.
- Privacy: HyperFrames kept copies of clip pictures in Windows' temporary folder. That is now off for the video commands. The old copies in `%TEMP%\hyperframes-extract-cache-u` (560 MB, from Days 3 and 4) are still there.
- Not tested: real photos and clips, and HEIC photos (Days 6 and 7).
- You watched the YouTube video and approved how it looks.

### 24 Dec 2026: Project split into frontend and backend
- You asked for a professional folder structure. The website is now in `frontend/`, and everything the office laptop needs is in `backend/`. The full picture is in `CLAUDE.md`.
- Older log entries below use the old names: `web/` is now `frontend/`, `templates/` is `backend/video/`, `worker/` is `backend/worker/`. `assets/`, `demo/` and `output/` are now inside `backend/`.
- Each side has its own `.env.example`. Real values go in `frontend/.env.local` and `backend/.env`, which Git ignores.
- The office laptop now needs only the `backend` folder.
- Checked: lint, formatting, colours and build of the website; every page at 360 to 1440 px without errors; all four video commands.

### 23 Dec 2026: Day 4, reel template
- Built: the look of both video types (in `DESIGN.md`), the manifest, the reel template and the script that makes a reel from a manifest.
- The look: the clip waits behind a navy wall, seen through the pointed shape from the crest, and rises through it with a gold line on its edge.
- Commands, inside `templates/`: `npm run demo:reel` (upright clip, 10 s) and `npm run demo:reel:sideways` (sideways clip, 30 s). For any other manifest: `npm run video -- <manifest.json>`.
- A reel is always 5.8 seconds longer than its clip. A clip must be at least 3 seconds long.
- Speed on this laptop: the 10-second clip took 42-65 s, the 30-second clip 94 s. The office laptop is still not measured.
- Checked with a 4K 60 fps HEVC clip with numbered frames (exactly in step), 4:3 and square clips, long titles, and 10 broken manifests (each gives a clear message).
- Fixed while testing: the clip's colours changed slightly when it started; white titles were hard to read over bright sideways clips.
- Music: you chose Fresh Lift by Shane Ivers (CC BY 4.0). Its beat comes in as the doorway opens. The sound was measured: soft start and end, no clicks, even loudness. The credit line for posts is in `assets/music/LICENSES.md`.
- The laptop went into standby during one render. The render waited and finished correctly after waking up, but took 43 minutes. The worker must keep the laptop awake (already planned).
- Added at your request: the clip's own sound. The music is full during the title, low while the clip plays, and full again on the ending. Checked with speech, claps, silence and late-starting sound; picture and sound match in the finished file.
- To check with real clips: a clip that already has loud music in it, because two songs then play at once (ours is much quieter).
- For Day 5: Fresh Lift is 4:15 long, so a longer YouTube video needs the music to repeat.
- Not tested: a real phone clip, and HDR clips from the S24 (those belong to Day 7).

### 23 Dec 2026: Day 3, first test video
- FFmpeg 9.1 was already on this laptop. Added HyperFrames 0.10.65 (exact version) in `templates/`, with its usage tracking off. Its own copy of Chrome (293 MB) is in your Windows user folder.
- Made three drawn demo pictures without people, a 10-second vertical video and a 12-second landscape sample with a moving clip.
- Commands, inside `templates/`: `npm run test:reel` and `npm run test:youtube`.
- **Speed on this laptop** (Ryzen 9, 15 GB): vertical 10 s took 23-31 s. Landscape 12 s took 28 s, and 34 s in the low-memory mode that 8 GB laptops use.
- **Estimate for a 5-minute YouTube video on this laptop:** about 12 minutes, or 14 in low-memory mode. It is calculated from short samples, not measured.
- **Office laptop: not measured yet.** The steps are in `docs/office-laptop-test.md`, and were tried in a clean copy of the project here.
- Checked: size, 30 frames a second, no repeated frames while something moves.
- For Day 4: show something in the very first frame (it becomes the thumbnail), and keep the last text on screen for at least 2 seconds.

### 23 Dec 2026: Day 2, design system
- You chose Source Serif 4 for headings. Everything else stays in Inter.
- Built: `PRODUCT.md`, `DESIGN.md`, all the basic and feedback parts in `web/src/components/ui/`, and the `/dev/ui` page that shows them.
- New look: navy menu with gold icons (a side column on bigger screens), a picture on the empty Events page, clear login errors, and a gold line that draws itself once on the login page.
- Checked: 360 to 1440 px, keyboard use, enlarged text, "reduce motion", colour contrast (`npm run check:colors`), lint and build. `/dev/ui` gives "not found" on a live-style build.
- Fixed while testing: a progress bar of unknown length looked finished; the empty-state picture stuck out with very large text.
- Not tested: a real iPhone or iPad (Safari).
- You approved the design, and confirmed tapping and "reduce motion" on your phone.

### 23 Dec 2026: Day 1, project setup, layout and first page
- Built: project folders, Git repo, Next.js 16.5.3 app in `web/`, logo files and tab icon, base colours, Inter font, header, menu, login page design, empty Events page.
- Checked in a real browser at 360, 390, 768, 1024 and 1440 px: no sideways scrolling, all buttons at least 44 px, keyboard use works, no browser errors. `npm run lint` and `npm run build` pass.
- Fixed: the `.gitignore` rule for private `events/` folders also hid the website's Events page code. The page code is now allowed; private media folders are still ignored.
- Not real yet: "Log in" only shows a note, and "Log out" only opens the login page. Both are connected on Day 10.
- You checked the site on your phone: it looks good.

### 22 Dec 2026: Planning
- Checked this laptop: Node 24.19, Python 3.13, Git and GitHub CLI are ready. FFmpeg is missing.
- Checked the current documentation for HyperFrames, Supabase, Cloudflare R2, Vercel and GitHub.
- Corrected CLAUDE.md, saved the logo to `assets/logo/logo-original.webp` and wrote this plan.
- No app code written yet.
- Recorded your answers from a side chat (passed on by another Claude session): storage, hosting, video design, clip limit, downloads, the two video types (Reel and YouTube), and admin-only use.

---

## Known Bugs

None. Known limits:
- iPhones don't ask before you leave the page during an upload. Android and laptops do.
- "Downloads today" is an estimate. It gets lower when a video is deleted.
- Pillow 13.0.0 (reads photos on the laptop) has a known weakness in a part that this project never uses (`ImageMath`). There is no newer version yet.

---

## Decisions

### Open (your answer is needed)

- **Backblaze's daily download limit (about 1 GB).** The 14 clips of the trial have 631 MB, so 50 clips would never fit into one day. May the laptop keep the photos and clips of a video until it is approved, so that rendering it again downloads nothing? Today's rule in CLAUDE.md is to delete them after each render.

### Made

| Date | Decision | Why |
|---|---|---|
| 22 Dec 2026 | The video engine comes right after the website base | Rendering on the 8 GB office laptop is the biggest risk, so we find out early |
| 22 Dec 2026 | Use Supabase's new "publishable" and "secret" keys | The old anon and service-role keys are being retired in early 2027 |
| 22 Dec 2026 | The worker generates the scenes for each event | HyperFrames can't change a video's total length through template variables |
| 22 Dec 2026 | HyperFrames runs only on our laptops, with usage tracking off | Student media must not reach outside servers |
| 22 Dec 2026 | GSAP may be used in the video templates | Its license is free as long as end users are never charged |
| 22 Dec 2026 | A music file goes in Git only if its license allows re-sharing | The GitHub repo is public |
| 22 Dec 2026 | The keep-alive runs daily, and the worker's heartbeat is the main one | Supabase looks for a few requests each day, and GitHub stops scheduled workflows after 60 quiet days |
| 22 Dec 2026 | Commit on this laptop at the end of each day, push only when you say so | Nothing becomes public by accident |
| 22 Dec 2026 | Design the video from the logo | There is no Claude Design export |
| 22 Dec 2026 | Store media in Backblaze B2, with the storage details in `.env` | Only UPI (PhonePe) is available and no payment details should be added; a move to R2 is possible later |
| 22 Dec 2026 | Host on Vercel | You describe it as a resume project; Vercel's free plan is for personal or non-commercial use |
| 22 Dec 2026 | Up to 50 clips for a YouTube video instead of 10 | Clips are 10-30 seconds, Full HD 60 fps, from a Galaxy S24 (estimate: 3.5-5 GB for 50 clips) |
| 22 Dec 2026 | Only the admin downloads the final video | Staff don't have time for it |
| 22 Dec 2026 | Two video types, chosen by the admin each time: Reel (exactly 1 clip, 1 video) and YouTube video (2-5 minutes) | Your requirement. It replaces the 30-90 second rule and the vertical + landscape pair from one event. The other details in the table at the top of the Day Plan were proposed, and you can still change them |
| 22 Dec 2026 | CLAUDE.md updated to match these decisions | You approved it. Storage settings use neutral `S3_` names so a move to R2 only changes the values |
| 22 Dec 2026 | Only the admin uses the app: no staff accounts, invites or event assignments | Only the admin uploads and downloads. Staff accounts can be added later |
| 22 Dec 2026 | The Supabase secret key stays on the worker laptop only | Without invite links, the website doesn't need it |
| 22 Dec 2026 | The plan is now 23 days | The staff invites day was removed, and later days moved up by one |
| 22 Dec 2026 | CLAUDE.md updated to admin-only and the 23-day plan | You approved it |
| 22 Dec 2026 | Keep raw uploads for 30 days, then delete them automatically | B2's free downloads are about three times the average stored, so deleting early shrinks that allowance. B2's exact rules are checked on Day 12 |
| 23 Dec 2026 | Headings use Source Serif 4 | You picked it from the side-by-side view. It suits the crest's lettering |
| 23 Dec 2026 | CSS animations are enough so far, so GSAP is not installed | The test videos move smoothly without it |
| 23 Dec 2026 | Music: Fresh Lift by Shane Ivers, for now the only track | You picked it from four tracks. CC BY 4.0 allows keeping it in the public repo, with credit |
| 23 Dec 2026 | A reel plays the clip's own sound, with the music low under it | You asked for it, so speeches and songs can be heard. A clip with no sound, or almost none, gets the music at full volume |
| 24 Dec 2026 | Two main folders, `frontend/` and `backend/`, that never import each other's files | You asked for it. It is the common structure, and the office laptop needs only the backend |
| 25 Dec 2026 | The database gets its own main folder, `database/`, next to `frontend/` and `backend/` | You asked for it. Both sides use the database, so it belongs to neither |
| 25 Dec 2026 | The preview is 720p at 15 frames a second; final videos stay at 30 | Drawing a small frame takes almost as long as a large one, so only fewer frames make it clearly faster |
| 25 Dec 2026 | In YouTube videos, scenes fade into each other, and only every sixth one uses the doorway | A doorway at every change would become tiring |
| 25 Dec 2026 | The photo filter keeps a photo when in doubt | A soft photo can still be removed on the review screen, but a good photo that was removed is easily missed |
| 25 Dec 2026 | In a YouTube video that is full, photos and clips get about half of the time each | It keeps variety. The review screen (Day 14) lets you remove media yourself |
| 25 Dec 2026 | The reset link works in every browser (it was limited to the browser that asked for it) | The limit locked you out in a real test, and email apps on phones often open their own browser. The link still works only once and for an hour |
| 25 Dec 2026 | A new password is typed twice, and saving it opens the website | You asked for it. Each field also has a "Show password" button |
| 25 Dec 2026 | Photos and clips are added to a video, not to the event | The limits (1 clip for a reel, 200 photos for a YouTube video) and the review belong to a video |
| 25 Dec 2026 | The website's storage key works for one bucket only. The bucket's rules are set with a second key that is deleted right away | If the website's key ever leaks, the rules and other buckets are safe |
| 25 Dec 2026 | The website gets a premium look after the main work is done (Day 20) | You asked for it. All screens exist by then, so they can be designed together |
| 25 Dec 2026 | Photos and clips are chosen with one button and shown in one grid | On a phone you can select everything of an event at once |
| 25 Dec 2026 | Reviewing is part of the video's page, not a page of its own | The photos are already there, so it saves a step on the phone |
| 25 Dec 2026 | Removing doesn't ask first, and removed files stay under "Removed" | It can be undone, and a question for each of 200 photos would be slow |
| 25 Dec 2026 | "No music" is a choice besides Fresh Lift | The plan asks for a music choice and there is one track. For a speech, no music can be better. More tracks can be added later |
| 26 Dec 2026 | A render that was cut off 3 times fails instead of starting again | Otherwise a video that always stops the laptop would block all later ones |
| 26 Dec 2026 | The live status also asks every 30 seconds, besides Supabase's live messages | Some networks block open connections, and "offline" is something nobody can send a message about |
| 26 Dec 2026 | Only a final video can be approved, and only an approved one can be downloaded | A preview is rough (720p, 15 frames a second), so it should not be posted by mistake |
| 26 Dec 2026 | A download link works for 15 minutes | Long enough to continue after a short break in the connection, and short if somebody copies it |
| 25 Dec 2026 | The render laptop has its own storage key | It can be shut out without changing the website, and the other way round |
| 26 Dec 2026 | The admin can delete the photos and clips of approved videos early, on the page "Free up space" | You chose it (question 6, and later a page that shows the files first). Nothing is deleted early without you |
| 26 Dec 2026 | Approving a final video deletes the older final versions of the same video | You chose it (question 7). Only the newest approved one is needed, and it saves space |
| 26 Dec 2026 | The builder's laptop makes the videos, and the office only uses the link | You chose it. The project can't be installed on the office laptop |
| 26 Dec 2026 | Nothing of this project starts with Windows on your laptop | You want your laptop as it was. `backend/laptop/setup.cmd` stays as an option for another laptop |
| 26 Dec 2026 | The website works out from a file's age that it is gone | Backblaze sends no message, and this needs no extra program that could stop |
| 26 Dec 2026 | Previews are deleted after 30 days, like uploads | Only final videos are kept long-term, and a preview can be made again |
| 26 Dec 2026 | Deleting an event deletes its files first, then the event | If something breaks off, the event is still there to try again, and no school media is forgotten in the storage |
| 26 Dec 2026 | The backup is one readable file made with Python, not with Postgres' own tool | Nothing has to be installed on the office laptop, and the tables can be rebuilt from `database/migrations/` |
| 23 Dec 2026 | Skills made by others stay out of Git; `skills-lock.json` lists them | Keeps the public repo to our own work |
| 26 Dec 2026 | The website follows direction B: First Light, with motion graphics and counters on the login page. The login background is blue and white, with drawn students flying kites | You picked it; A looked too simple to you |
| 26 Dec 2026 | The upload page and the approval get their own scenes with the students | You asked for the same care as on the login page |
| 26 Dec 2026 | Events have no cover pictures | A new event has no picture and would look bad. It also saves keeping a picture after the 30 days |
| 26 Dec 2026 | The website is called GT Studio | You picked it from a list |
| 26 Dec 2026 | On the Events page, a tall frame stands for a reel and a wide one for a YouTube video: gold when approved, empty when not | You wanted only these, without the moon |
| 26 Dec 2026 | The full test uses stand-ins for Supabase and Backblaze | It needs no password or internet, runs the same way every time, and can never touch the school's data. `database/tests/` checks the real access rules |
| 26 Dec 2026 | The website gets a dark mode (the First Light look) and a light mode (the same scene in the morning), with a switch. The first time it follows the phone or laptop, then it remembers the choice | You asked for both |
| 26 Dec 2026 | Five more tracks, all from incompetech.com under CC BY 4.0 | You asked for free music. This licence allows YouTube and keeping the files in the public repo, but every post needs the credit line |
| 26 Dec 2026 | Editing a clip belongs to one video and never changes the uploaded file | It can always be undone |
| 26 Dec 2026 | Buttons have round corners; pictures, frames and labels stay nearly square | You asked for round buttons. The frames stand for videos |
| 26 Dec 2026 | Clips may have up to 300 MB (it was 200) | A 60-second clip from the S24 can be a little over 200 MB |
| 27 Dec 2026 | The videos end with "Thank you for watching" and no longer name the music | You asked for it. The credit line goes below every post instead |
| 27 Dec 2026 | "Downloads today" counts what the browser has loaded, in small steps | Backblaze doesn't tell how much of the daily limit is used, so an estimate is the best there is |
| 27 Dec 2026 | The demo login can't change its password or email | Its password is shared with visitors, so one of them could lock out all others |
| 27 Dec 2026 | Day 23 has two parts: first the checks and the bugs, then folders, texts and the design rating | You asked for it. It is too much for one session |
| 27 Dec 2026 | The live address is gt-studio-gths.vercel.app, and the GitHub repo is called gt-studio | You wanted the name of the app. gt-studio.vercel.app was taken |
