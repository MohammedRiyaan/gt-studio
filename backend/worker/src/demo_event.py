"""Makes the demo event, which visitors of the portfolio can see with the demo login (docs/demo-event.md).

Run it once inside backend/worker/. It needs the values in backend/.env, also SUPABASE_DB_URL:
    .venv\\Scripts\\python src\\demo_event.py

It uploads the drawn placeholder pictures from backend/demo/ and puts two videos in the queue. The render worker makes
them, and the admin approves them on the website, like any other video.
"""

import sys
import tempfile
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import psycopg

from backup import BackupProblem, connect
from details import measure, take_picture
from filters import open_photo
from pipeline import BACKEND, is_clip
from services import FILE_TYPES, NoConnection, ServiceProblem, Storage
from worker import read_settings

DEMO = BACKEND / "demo"
NAME, DAY = "Demo: Annual Day", "2026-12-20"
VIDEOS = [
    {
        "type": "youtube",
        "title": "Annual Day Celebrations",
        "music": "inspired",
        # The "problem" files show how the filter works. Both photos are left out, with the reason, and the clip loses
        # its blurry part. With fewer files, the video would be shorter than the 2 minutes it must have.
        "files": [
            *("demo-school.jpg", "demo-library.jpg", "demo-science.jpg", "demo-classroom.jpg", "demo-kites.jpg"),
            *("demo-garden.jpg", "demo-sports.jpg", "demo-art.jpg", "demo-stage.jpg", "demo-iphone.heic"),
            *("demo-problem-blurry.jpg", "demo-problem-duplicate.jpg"),
            *("demo-clip-sideways.mp4", "demo-clip-upright.mp4", "demo-problem-clip.mp4"),
        ],
    },
    {
        "type": "reel",
        "title": "Sports Day",
        "music": "carefree",
        "files": ["demo-clip-upright.mp4"],
    },
]
# The website works out from this time that a file was deleted after 30 days. The demo files are not in "uploads/", so
# they stay for good. A time that lies far ahead says exactly that.
NEVER_GONE = datetime(2099, 1, 1, tzinfo=UTC)


def main() -> int:
    try:
        storage = Storage(*read_settings()[2:])
        # All rows are saved together at the end of this block, or none of them if something goes wrong.
        with connect() as database:
            if database.execute("select 1 from public.events where is_demo").fetchone():
                print("There is already a demo event. To make it again, delete it on the website first.")
                return 1
            make_event(database, storage)
    except (BackupProblem, ServiceProblem, NoConnection, psycopg.Error) as problem:
        print(f"It didn't work, and the website shows nothing of it:\n{problem}", file=sys.stderr)
        return 1
    print("Done. Now start the render worker to make its two videos, then approve them on the website.")
    return 0


def make_event(database: psycopg.Connection, storage: Storage) -> None:
    event = add(database, "events", name=NAME, event_date=DAY, is_demo=True)
    for video in VIDEOS:
        video_id = add(database, "videos", event_id=event, type=video["type"], title=video["title"])
        for number, name in enumerate(video["files"]):
            print(f"Uploading {name} for {video['title']}")
            # The first one of the list is shown first, and the website shows the newest first.
            time = NEVER_GONE - timedelta(seconds=number)
            media = add_file(database, storage, DEMO / name, event, video_id, time)
            add(database, "video_media", "media_id", video_id=video_id, media_id=media, event_id=event)
        add(database, "jobs", video_id=video_id, quality="final", music=video["music"])


def add_file(database, storage: Storage, file: Path, event: str, video: str, time: datetime) -> str:
    media = str(uuid.uuid4())
    # Not in "uploads/", where everything is deleted after 30 days. Deleting the event deletes this folder too.
    place = f"videos/{event}/{video}/{media}"
    details = measure(file) if is_clip(file) else {}
    with tempfile.TemporaryDirectory() as folder:
        small = Path(folder) / "small.jpg"
        if details:
            take_picture(file, details["duration_seconds"], small)
        else:
            photo = open_photo(file)
            photo.thumbnail((400, 400))
            photo.convert("RGB").save(small, quality=80)
        storage.upload(file, f"{place}{file.suffix}")
        storage.upload(small, f"{place}-small.jpg")
    return add(
        database,
        "media",
        id=media,
        event_id=event,
        kind="clip" if details else "photo",
        file_name=file.name,
        file_type=FILE_TYPES[file.suffix],
        storage_key=f"{place}{file.suffix}",
        thumbnail_key=f"{place}-small.jpg",
        status="ready",
        created_at=time,
        **({"size_bytes": file.stat().st_size} | details),
    )


def add(database: psycopg.Connection, table: str, give_back: str = "id", **values) -> str:
    """Adds one row. The names of the tables and columns come from this file only."""
    places = ", ".join(f"%({name})s" for name in values)
    command = f"insert into public.{table} ({', '.join(values)}) values ({places}) returning {give_back}"
    return str(database.execute(command, values).fetchone()[0])


if __name__ == "__main__":
    sys.exit(main())
