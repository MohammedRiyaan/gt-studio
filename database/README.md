# Database

The Supabase (Postgres) database of School Video Maker. The website (`frontend/`) and the render laptop (`backend/`)
both use it. Everything in it is made by the files in `migrations/`, so it can be rebuilt from nothing.
It never contains photos or videos: those are in Backblaze B2.

## Migrations

They run in the order of their numbers, and each one runs only once.

| File | What it does |
|---|---|
| `0001_accounts.sql` | Who may use the app: the admin and the read-only demo account |
| `0002_events_and_media.sql` | School events, and their photos and clips |
| `0003_videos_and_jobs.sql` | Videos, the media in them, and the render queue |
| `0004_worker_status_and_health.sql` | When the render laptop was last online, and the health check |
| `0005_grants.sql` | Lock 1: which visitor may use which table |
| `0006_row_level_security.sql` | Lock 2: which rows they may see and change |
| `0007_close_automatic_rls_function.sql` | Closes a helper function that Supabase adds by itself |
| `0008_render_choices.sql` | The music of a render, and only one unfinished render for each video |
| `0009_live_status.sql` | Live messages about renders, and how often a render was begun |
| `0010_approval.sql` | When the admin approved a finished video |
| `0011_deleted_media.sql` | Marks photos and clips that the admin deleted early to make room |
| `0012_count_made_videos.sql` | Counts the finished videos for the login page. Visitors get only the two totals |
| `0013_video_details_and_clip_edits.sql` | Length, resolution, size and small picture of a finished video, and which part of a clip a video uses |
| `0014_clip_resolution.sql` | The resolution of an uploaded clip |
| `0015_downloads.sql` | How much the admin watched and downloaded, for "Downloads today" |
| `0016_demo_login_is_fixed.sql` | Nobody can change the password or email address of the demo login |

## How the tables belong together

```
accounts                     one row per person who may use the app

events
  |-- media                  photos and clips of the event
  |-- videos                 reels and YouTube videos of the event
        |-- video_media      which media is in which video
        |-- jobs             one row per render

worker_status, health        one row each
downloads                    one row each time a piece of a file was watched or downloaded
```

Deleting an event also deletes everything below it.

## First-time setup

Run these inside `database/`, one after another:

```powershell
py -m venv .venv
```

```powershell
.venv\Scripts\python -m pip install -r requirements.txt
```

Then copy `.env.example` to `.env` and fill in the database address.

## Commands

Run them inside `database/`.

```powershell
.venv\Scripts\python migrate.py
```

Runs the new migrations. If one fails, nothing is changed.

```powershell
.venv\Scripts\python -m pytest
```

Checks who can read and change what. The test data is never saved.

## The admin login

Nobody can create an account on the website. The one admin login is made here, in this order:

1. In Supabase, open **Authentication > Users > Add user > Create new user**. Use the email address of the Supabase
   account itself, because Supabase's free email service only writes to the project's own team. Choose a password with
   at least 10 characters, and leave "Auto Confirm User" on.
2. Inside `database/`, make this login the admin:

   ```powershell
   .venv\Scripts\python make_admin.py name@example.com
   ```

3. In **Authentication > Sign In / Providers**, switch "Allow new users to sign up" off.
4. On the same page, open **Email**. Set the minimum password length to 10 (the same number is in
   `frontend/src/lib/password-rule.ts`) and switch "Secure password change" on.
5. In **Authentication > URL Configuration**, the Site URL is the address of the website. Add the same address with
   `/auth/confirm` at the end to the Redirect URLs. The link in the "Reset password" email leads there.
   On this laptop that is `http://localhost:3000/auth/confirm`.

To make somebody else the admin, do steps 1 and 2 with their address. The admin before loses their access.

Supabase sends at most 2 emails an hour. A forgotten password can also be changed without email: delete the login in
Supabase and do steps 1 and 2 again. Events and videos stay.

## The demo login

Visitors of the portfolio can look at one event with drawn placeholder pictures, and change nothing. Their login is made
here:

1. In Supabase, open **Authentication > Users > Add user > Create new user**. The address doesn't have to exist, for
   example `demo@example.com`. Choose a password that you use nowhere else, because everybody may know it. Leave "Auto
   Confirm User" on.
2. Inside `database/`:

   ```powershell
   .venv\Scripts\python make_demo.py demo@example.com
   ```

3. Make the demo event with its two videos: see [docs/demo-event.md](../docs/demo-event.md).

The demo login can't change its own password or email address, or one visitor could lock out the others. To choose another
password, delete the login in Supabase and do steps 1 and 2 again.

## Changing the database

1. Add a file with the next number, for example `0017_new_table.sql`. Never edit a file that already ran.
2. For a new table: switch on Row Level Security, then add its grants and rules in the same file.
   Without them, nobody can reach the table.
3. Add the table to `tests/test_access.py`, then run both commands above.
