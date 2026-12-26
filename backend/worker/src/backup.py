"""Saves what is in the database as one file on this laptop, and can put it back.

Supabase's free plan makes no backups, so this one is needed once a month. Run it inside backend/worker/:
    .venv\\Scripts\\python src\\backup.py

With --monthly it only does something if this month has no backup yet. Windows runs that once a day, so a day without
internet doesn't matter (docs/render-laptop.md). What it says is then also in backend/logs/backup.log.

It is saved in backend/backups/ with the date and time in its name. This puts back what is missing in the database:
    .venv\\Scripts\\python src\\backup.py --restore ..\\backups\\2026-12-26-213000.json

The file has the events, videos, renders and the list of photos and clips. It has no photos, videos, logins or
passwords. Git ignores the folder. The address of the database (SUPABASE_DB_URL) comes from backend/.env.
"""

import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

import psycopg
from dotenv import dotenv_values
from psycopg import sql
from psycopg.types.json import Jsonb

from log import keep_log
from pipeline import BACKEND

BACKUPS = BACKEND / "backups"
# In this order, because a video can only be put back after its event. The other tables have nothing worth saving.
TABLES = ["events", "media", "videos", "video_media", "jobs"]


class BackupProblem(Exception):
    """Something the person at the keyboard can fix. The message says how."""


def main() -> int:
    options = argparse.ArgumentParser(description="Saves the database, or puts back what is missing.")
    options.add_argument("--restore", type=Path, metavar="FILE", help="a backup from backend/backups/")
    options.add_argument("--monthly", action="store_true", help="only if this month has no backup yet")
    chosen = options.parse_args()
    if chosen.monthly:
        if any(BACKUPS.glob(f"{datetime.now():%Y-%m}-*.json")):
            return 0
        keep_log("backup")
        print(f"{datetime.now():%d %b %H:%M:%S}  The backup of this month")
    try:
        if chosen.restore:
            saved = open_backup(chosen.restore)  # Before connecting, so a wrong name is noticed at once
            with connect() as database:
                restore(database, saved)
        else:
            with connect() as database:
                rows = read_tables(database)
            file = save(rows)
            print(f"Saved: {count(rows)}\n{file}")
    except BackupProblem as problem:
        print(problem, file=sys.stderr)
        return 1
    except psycopg.Error as error:
        print(f"It didn't work, and nothing in the database was changed:\n{error}", file=sys.stderr)
        return 1
    return 0


def connect() -> psycopg.Connection:
    address = (dotenv_values(BACKEND / ".env").get("SUPABASE_DB_URL") or "").strip()
    if not address:
        raise BackupProblem("SUPABASE_DB_URL in backend/.env is empty. See docs/backup.md.")
    try:
        # "require": the password and the data never travel unencrypted
        return psycopg.connect(address, sslmode="require", connect_timeout=15)
    except psycopg.Error as error:
        raise BackupProblem(
            f"The database can't be reached: {str(error).strip()}\n"
            "Check the internet, and SUPABASE_DB_URL in backend/.env (docs/backup.md)."
        ) from error


# ---------- Saving ----------


def read_tables(database: psycopg.Connection) -> dict[str, list[dict]]:
    # One question for all tables, so they fit together even if somebody changes something at this moment
    parts = [
        sql.SQL("(select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.{} t)").format(sql.Identifier(table))
        for table in TABLES
    ]
    found = database.execute(sql.SQL("select ") + sql.SQL(", ").join(parts)).fetchone()
    return dict(zip(TABLES, found, strict=True))


def save(rows: dict[str, list[dict]]) -> Path:
    BACKUPS.mkdir(exist_ok=True)
    file = BACKUPS / f"{datetime.now():%Y-%m-%d-%H%M%S}.json"
    # First under another name: if the laptop stops halfway, nobody takes half a file for a backup.
    unfinished = file.with_suffix(".part")
    unfinished.write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    unfinished.replace(file)
    return file


# ---------- Putting back ----------


def open_backup(file: Path) -> dict[str, list[dict]]:
    try:
        rows = json.loads(file.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise BackupProblem(f"There is no file {file}. The backups are in {BACKUPS}.") from error
    except (OSError, ValueError) as error:
        raise BackupProblem(f"{file} can't be read as a backup.") from error
    if not isinstance(rows, dict) or set(rows) != set(TABLES):
        raise BackupProblem(f"{file} is not a backup of this database.")
    return rows


def restore(database: psycopg.Connection, saved: dict[str, list[dict]]) -> None:
    """Shows what would come back, and saves it only after a "y"."""
    missing = put_back(database, saved)
    if not any(missing.values()):
        print("Nothing is missing. The database still has everything from this backup.")
        return
    print(f"Missing now, and in the backup: {count(missing)}")
    for event in missing["events"]:
        print(f'  "{event["name"]}" of {event["event_date"]}')
    print("Files that were deleted from the storage don't come back.")
    if input("Put it back? (y/n) ").strip().lower() == "y":
        database.commit()
        print("Done.")
    else:
        database.rollback()
        print("Nothing was changed.")


def put_back(database: psycopg.Connection, saved: dict[str, list[dict]]) -> dict[str, list[dict]]:
    """Adds the rows that are missing, and gives them back. Rows that exist stay as they are. The caller must commit."""
    added = {}
    for table in TABLES:
        rows = saved[table]
        if table == "jobs":
            # Nobody is working on it any more, so it has to wait for its turn again
            rows = [row | {"status": "queued"} if row["status"] == "rendering" else row for row in rows]
        if not rows:
            added[table] = []
            continue
        # Only the columns in the backup: one that was added to the table later gets its usual value
        columns = sql.SQL(", ").join(map(sql.Identifier, rows[0]))
        question = sql.SQL(
            "insert into public.{table} as t ({columns}) "
            "select {columns} from jsonb_populate_recordset(null::public.{table}, %s) "
            "on conflict do nothing returning to_jsonb(t)"
        ).format(table=sql.Identifier(table), columns=columns)
        added[table] = [row for (row,) in database.execute(question, (Jsonb(rows),))]
    return added


def count(rows: dict[str, list[dict]]) -> str:
    names = {"events": "events", "media": "photos and clips", "videos": "videos", "jobs": "renders"}
    return ", ".join(f"{len(rows[table])} {name}" for table, name in names.items())


if __name__ == "__main__":
    sys.exit(main())
