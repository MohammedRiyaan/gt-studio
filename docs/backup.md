# Backup of the database

Supabase's free plan makes no backups. `backup.py` saves the database as one file on the laptop. Make one
once a month, and before big changes. A laptop where `backend/laptop/setup.cmd` was run does it by itself
([render-laptop.md](render-laptop.md)), and notes it in `backend/logs/backup.log`.

**In the backup:** events, videos, renders, and the list of photos and clips with their names.
**Not in it:** the photos, clips and videos themselves (they are in Backblaze), logins and passwords.

The files are in `backend/backups/`, for example `2026-12-26-213000.json`. Git ignores this folder. They have names of
events and photos, so don't send them to anybody.

## First-time setup

In `backend/.env`, fill in `SUPABASE_DB_URL`. It is the same value as in `database/.env`. Then, inside
`backend/worker/`:

```powershell
.venv\Scripts\python -m pip install -r requirements.txt
```

## Make a backup

Inside `backend/worker/`:

```powershell
.venv\Scripts\python src\backup.py
```

## Put something back

Use the name of the backup that you want:

```powershell
.venv\Scripts\python src\backup.py --restore ..\backups\2026-12-26-213000.json
```

It first shows what is missing in the database and asks before it changes anything. What still exists stays as it is.

- **Everything that is missing comes back**, also events that were deleted on purpose after the backup.
- **Files don't come back.** Deleting an event on the website also deletes its photos, clips and videos in Backblaze.
- A render that was waiting or running at the time of the backup is put into the queue again.

If the whole database is lost: make a new Supabase project, set up the tables and the admin login
(`database/README.md`), then put the backup back.
