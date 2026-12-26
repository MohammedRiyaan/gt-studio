"""The render worker. It waits for renders that were started on the website, and makes the videos one by one.

Run it inside backend/worker/, and stop it with Ctrl+C. It needs the values in backend/.env.
    .venv\\Scripts\\python src\\worker.py
Windows can also start it by itself, with icons for Start and Stop. That is optional (docs/render-laptop.md).

With --check it only tests the programs, the settings and the connections, and makes no videos.

For each render: download the photos and clips -> make the video (pipeline.py) -> upload it -> save what was kept and
removed. Everything it downloads is in backend/output/worker/ and is deleted after each video, also after an error.

Everything it says is also in backend/logs/worker.log (log.py).
"""

import json
import os
import re
import signal
import sys
import threading
import time
import traceback
from datetime import datetime
from pathlib import Path

from dotenv import dotenv_values

from awake import keep_awake
from clips import Edit
from details import describe
from log import keep_log
from pipeline import BACKEND, OUTPUT, VideoProblem, check_programs, make_video, name_order, working_folder
from services import Jobs, NoConnection, ServiceProblem, Storage

LOOK_EVERY = 10  # seconds between two looks into the queue
TRY_AGAIN_AFTER = 15  # seconds, while there is no internet
SHOW_ONLINE_EVERY = 60  # seconds. The website shows "offline" after 2.5 minutes without a sign (frontend renders.ts).
STOP_FILE = OUTPUT / "stop-worker"  # The Stop icon makes this file (backend/laptop/stop.ps1)
MOST_ATTEMPTS = 3  # A video that was cut off this often may be the reason itself, so the next one gets its turn

SETTINGS = [
    *("SUPABASE_URL", "SUPABASE_SECRET_KEY"),
    *("S3_ENDPOINT", "S3_REGION", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"),
]
ENDINGS = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/heic": ".heic",
    "image/heif": ".heif",
    "video/mp4": ".mp4",
    "video/quicktime": ".mov",
}


def main() -> None:
    # Show every line at once. A Windows window can't show every letter: print "?" for those.
    sys.stdout.reconfigure(errors="replace", line_buffering=True)
    sys.stderr.reconfigure(errors="replace")
    only_check = "--check" in sys.argv
    if not only_check:
        keep_log()
    try:
        check_programs()
        settings = read_settings()
        jobs, storage = Jobs(*settings[:2]), Storage(*settings[2:])
        if only_check:
            storage.check()
            jobs.find_next()
            print("The settings are right, and the database and the storage answer.")
            return
    except (VideoProblem, ServiceProblem, NoConnection) as problem:
        sys.exit(str(problem))
    try:
        # This folder also makes sure that only one worker runs, and removes what a power cut left behind.
        with working_folder(OUTPUT / "worker") as folder:
            STOP_FILE.unlink(missing_ok=True)  # An old one. This start is newer.
            threading.Thread(target=watch_for_stop, daemon=True).start()
            patiently(storage.check)
            # Nothing is being made yet, so these were cut off, for example by a power cut or a closed window
            unfinished = patiently(jobs.requeue_unfinished)
            if unfinished:
                say(f"Back in the queue after they were cut off: {unfinished}")
            # At the same time as everything else, because one video can take many minutes
            threading.Thread(target=keep_online, args=[Jobs(*settings[:2])], daemon=True).start()
            say("Ready. Waiting for renders from the website. Stop with Ctrl+C.")
            while True:
                if not work_on_next(jobs, storage, folder / "job"):
                    time.sleep(LOOK_EVERY)
    except VideoProblem:
        # Only in the window. Windows tries to start the worker every minute, and that would fill the log.
        sys.stderr = sys.__stderr__
        sys.exit(f"The worker is already running in another window, or a program is using files in {OUTPUT / 'worker'}")
    except (ServiceProblem, FileNotFoundError) as problem:
        sys.exit(f"The worker stopped. {problem}")
    except KeyboardInterrupt:
        say("Stopped.")


def read_settings() -> list[str]:
    # Only this program gets the keys. In the environment, the video maker's programs could read them too.
    values = dotenv_values(BACKEND / ".env")
    missing = [name for name in SETTINGS if not values.get(name)]
    if missing:
        raise ServiceProblem(
            f"These values are missing in backend/.env: {', '.join(missing)}. See docs/render-worker.md."
        )
    return [values[name].strip() for name in SETTINGS]


def keep_online(jobs: Jobs) -> None:
    """Tells the website every minute that this laptop is running. It ends together with the worker."""
    is_working = True
    while True:
        try:
            jobs.show_online()
            is_working = True
        except (NoConnection, ServiceProblem) as problem:
            if is_working:  # Say it once, not every minute
                say(f"The website may show this laptop as offline. {problem}")
            is_working = False
        time.sleep(SHOW_ONLINE_EVERY)


def watch_for_stop() -> None:
    """The worker has no window when Windows starts it. So the Stop icon makes a file, and this presses Ctrl+C."""
    while not STOP_FILE.exists():
        time.sleep(1)
    STOP_FILE.unlink(missing_ok=True)
    # 0 means: this program and the ones it has started, exactly like the keys in a window
    os.kill(0, signal.CTRL_C_EVENT)


# ---------- One render ----------


def work_on_next(jobs: Jobs, storage: Storage, folder: Path) -> bool:
    """Takes the render that has waited longest, and finishes it. False if there is nothing to do."""
    job = patiently(jobs.find_next)
    if not job:
        return False
    if job["attempts"] >= MOST_ATTEMPTS:
        error = f"The render laptop was cut off {MOST_ATTEMPTS} times while making this video. Try a preview first."
        patiently(jobs.update, job["id"], {"status": "failed", "error": error, "finished_at": "now"})
        say(f'Given up: "{job["videos"]["title"]}". {error}\n')
        return True
    started = time.monotonic()
    try:
        with keep_awake(), working_folder(folder):
            if not patiently(jobs.take, job):
                return False
            say(f'Started: {job["quality"]} of the {job["videos"]["type"]} video "{job["videos"]["title"]}"')
            result = render(job, jobs, storage, folder)
        exists = patiently(jobs.update, job["id"], result | {"finished_at": "now"})
    except KeyboardInterrupt:
        give_back(jobs, job)
        raise
    if not exists and "result_key" in result:
        # The video or its event was deleted in the meantime, so nobody could ever find these files
        for key in (result["result_key"], result.get("thumbnail_key")):
            if key:
                patiently(storage.delete, key)
    say(f"{result['status'].capitalize()} after {time.monotonic() - started:.0f} s. {result.get('error', '')}\n")
    return True


def render(job: dict, jobs: Jobs, storage: Storage, folder: Path) -> dict:
    """Makes and uploads the video. Gives back what to save with the job, also if it didn't work."""
    video = job["videos"]
    output = folder / "video.mp4"
    files = {}
    try:
        files = download(patiently(jobs.list_media, video["id"]), storage, folder / "media")
        day = video["events"]["event_date"]
        preview = job["quality"] == "preview"
        make_video(video["type"], list(files), video["title"], day, output, preview, job["music"], read_edits(files))

        say("Uploading the video...")
        # Everything in "uploads" is deleted after 30 days. That is right for a preview, and only final videos stay.
        place = "uploads" if preview else "videos"
        name = f"{place}/{video['event_id']}/{video['id']}/{job['id']}"
        patiently(storage.upload, output, f"{name}.mp4")
        result = {"status": "done", "result_key": f"{name}.mp4"}
        # For the list of videos on the website
        thumbnail = folder / "thumbnail.jpg"
        result |= describe(output, thumbnail)
        if thumbnail.exists():
            patiently(storage.upload, thumbnail, f"{name}-small.jpg")
            result["thumbnail_key"] = f"{name}-small.jpg"
    except (VideoProblem, ServiceProblem) as problem:
        result = {"status": "failed", "error": use_real_names(str(problem), files)}
    except Exception:
        traceback.print_exc()
        result = {
            "status": "failed",
            "error": "Something unexpected went wrong on the render laptop. Its log says more.",
        }
    # The report is also there if no file could be used
    report = output.with_suffix(".json")
    return result | {"summary": summarize(report, files) if report.exists() else None}


def download(media: list[dict], storage: Storage, folder: Path) -> dict[Path, dict]:
    """Downloads the photos and clips. Gives back which file belongs to which row of the database, in order."""
    if not media:
        raise VideoProblem("This video has no photos or clips. Uploads are deleted after 30 days.")
    folder.mkdir()
    say(f"Downloading {len(media)} files...")
    # Names from phones can be anything, also twice the same. So the files get numbers in the order of their names.
    media = sorted(media, key=lambda one: name_order(one["file_name"]))
    files = {folder / f"{number:03}{ENDINGS[one['file_type']]}": one for number, one in enumerate(media, start=1)}
    gone = [
        one["file_name"] for file, one in files.items() if not patiently(storage.download, one["storage_key"], file)
    ]
    if gone:
        more = f" and {len(gone) - 3} more" if len(gone) > 3 else ""
        raise VideoProblem(
            f"{len(gone)} of {len(media)} files are no longer in the storage: {', '.join(gone[:3])}{more}. "
            "Uploads are deleted after 30 days. Upload them again, or remove them from the video."
        )
    return files


def read_edits(files: dict[Path, dict]) -> dict[Path, Edit]:
    """What the admin changed about the clips on the website."""
    return {
        file: Edit(one.get("trim_start") or 0, one.get("trim_end"), one.get("is_muted", False))
        for file, one in files.items()
        if one["kind"] == "clip"
    }


def summarize(report: Path, files: dict[Path, dict]) -> dict:
    """What was kept and removed, and why, for the website."""
    results = json.loads(report.read_text(encoding="utf-8"))
    rows = {file.name: one for file, one in files.items()}
    return {
        "kept": results["kept"],
        "removed": results["removed"],
        "files": [
            {
                "id": rows[item["file"]]["id"],
                "name": rows[item["file"]]["file_name"],
                "kind": rows[item["file"]]["kind"],
                "result": item["result"],
                "code": item["code"],
                "reason": use_real_names(item["reason"], files),
            }
            for item in sorted(results["photos"] + results["clips"], key=lambda item: item["file"])
        ],
    }


def use_real_names(text: str, files: dict[Path, dict]) -> str:
    """The admin knows a photo by its name on the phone, not by our number."""
    names = {file.name: one["file_name"] for file, one in files.items()}
    return re.sub(r"\b\d{3}\.\w+", lambda found: names.get(found[0], found[0]), text)


def give_back(jobs: Jobs, job: dict) -> None:
    """After Ctrl+C in the middle of a video: puts it back into the queue, for the next start."""
    try:
        # Stopping on purpose doesn't count as an attempt
        jobs.update(job["id"], {"status": "queued", "started_at": None, "attempts": job["attempts"]})
        say("The unfinished video is back in the queue.")
    except (NoConnection, ServiceProblem) as problem:
        say(f"The unfinished video goes back into the queue at the next start. {problem}")


# ---------- Small helpers ----------


def patiently(action, *words):
    """Without internet nothing can go on, so this waits and tries again until it works."""
    is_waiting = False
    while True:
        try:
            result = action(*words)
            if is_waiting:
                say("The connection is back.")
            return result
        except NoConnection as problem:
            if not is_waiting:
                say(f"{problem} Trying again every {TRY_AGAIN_AFTER} seconds...")
            is_waiting = True
            time.sleep(TRY_AGAIN_AFTER)


def say(text: str) -> None:
    print(f"{datetime.now():%d %b %H:%M:%S}  {text}")


if __name__ == "__main__":
    main()
