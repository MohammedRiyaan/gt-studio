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

## How the tables belong together

```
accounts                     one row per person who may use the app

events
  |-- media                  photos and clips of the event
  |-- videos                 reels and YouTube videos of the event
        |-- video_media      which media is in which video
        |-- jobs             one row per render

worker_status, health        one row each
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

## Changing the database

1. Add a file with the next number, for example `0008_music.sql`. Never edit a file that already ran.
2. For a new table: switch on Row Level Security, then add its grants and rules in the same file.
   Without them, nobody can reach the table.
3. Add the table to `tests/test_access.py`, then run both commands above.
