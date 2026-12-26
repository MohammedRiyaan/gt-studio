"""Makes a finished video from original photos and clips, in one command.

Run it inside backend/worker/. One or more clips become a reel, a folder becomes a YouTube video:
    .venv\\Scripts\\python src\\pipeline.py ..\\demo\\demo-clip-upright.mp4 --title "Sports Day" --date 2026-12-20
    .venv\\Scripts\\python src\\pipeline.py ..\\demo --title "Sports Day" --date 2026-12-20

Add --preview for a rough video that is ready much sooner. The result goes to backend/output/:
    <name>-reel.mp4 or <name>-youtube.mp4     the video
    the same name with .json                  what was kept and removed, and why

The steps: check everything -> filter the photos and clips -> choose -> write the manifest -> render.
The original files are never changed, and all temporary files are deleted at the end.
"""

import argparse
import json
import re
import shutil
import subprocess
import sys
import threading
import time
from contextlib import contextmanager
from datetime import date
from pathlib import Path

from choose import Item, choose
from clips import CLIP_TYPES, ClipResult, Edit, process_clip
from filters import BLUR_LIMIT, DUPLICATE_LIMIT, PHOTO_TYPES, SHAKE_LIMIT, PhotoResult, filter_photos
from report import write_report

BACKEND = Path(__file__).resolve().parents[2]
OUTPUT = BACKEND / "output"
MAKE_VIDEO = BACKEND / "video" / "src" / "make-video.mjs"
# The website has the same two limits (frontend/src/lib/clip-rules.ts).
MOST_REEL_CLIPS = 10
LONGEST_REEL = 60  # seconds, all clips together
LONGEST_RENDER = 2  # hours. The longest video takes far less, so a render that is still running then hangs.

# The website offers the same short names (frontend/src/lib/render-rules.ts).
# The times are explained in assets/music/LICENSES.md
MUSIC = {
    "fresh-lift": {
        "file": str(BACKEND / "assets" / "music" / "fresh-lift.mp3"),
        "start": 11.8,
        "repeatFrom": 15.36,
        "repeatTo": 215.04,
        "credit": "Fresh Lift by Shane Ivers",
    },
    "carefree": {
        "file": str(BACKEND / "assets" / "music" / "carefree.mp3"),
        "start": 0,
        "repeatFrom": 34.64,
        "repeatTo": 154.64,
        "credit": "Carefree by Kevin MacLeod",
    },
    "life-of-riley": {
        "file": str(BACKEND / "assets" / "music" / "life-of-riley.mp3"),
        "start": 0,
        "repeatFrom": 23.64,
        "repeatTo": 211.875,
        "credit": "Life of Riley by Kevin MacLeod",
    },
    "inspired": {
        "file": str(BACKEND / "assets" / "music" / "inspired.mp3"),
        "start": 0,
        "repeatFrom": 49.42,
        "repeatTo": 193.42,
        "credit": "Inspired by Kevin MacLeod",
    },
    "dreamer": {
        "file": str(BACKEND / "assets" / "music" / "dreamer.mp3"),
        "start": 0,
        "repeatFrom": 70.9,
        "repeatTo": 186.1,
        "credit": "Dreamer by Kevin MacLeod",
    },
    "wholesome": {
        "file": str(BACKEND / "assets" / "music" / "wholesome.mp3"),
        "start": 0,
        "repeatFrom": 26.26,
        "repeatTo": 326.266,
        "credit": "Wholesome by Kevin MacLeod",
    },
    "none": None,
}

LIMITS = {"blur": BLUR_LIMIT, "shake": SHAKE_LIMIT, "duplicate": DUPLICATE_LIMIT}


class VideoProblem(Exception):
    """The video can't be made. The message is for the admin."""


def make_video(
    video_type: str,
    files: list[Path],
    title: str,
    day: str,
    output: Path,
    preview: bool = False,
    music: str = "fresh-lift",
    edits: dict[Path, Edit] | None = None,
) -> None:
    """Makes one video ("reel" or "youtube") and a report beside it. "files" are shown in the given order.

    "edits" says which clips are cut or lose their sound.
    """
    check_programs()
    if video_type == "reel" and not (0 < len(files) <= MOST_REEL_CLIPS and all(map(is_clip, files))):
        raise VideoProblem(f"A reel is made from 1 to {MOST_REEL_CLIPS} clips (MP4 or MOV).")
    if music not in MUSIC:
        raise VideoProblem(f'The render laptop doesn\'t have the music "{music}".')
    manifest = {"type": video_type, "title": title, "date": day, "music": MUSIC[music]}

    with working_folder(output.parent / "work") as work:
        # Find a mistake in the title or the date now, not after ten minutes of filtering
        write_manifest(work, manifest, files)
        run_make_video(work / "manifest.json", "--check")

        # A video of an earlier run must not look like the result of this one
        report = output.with_suffix(".json")
        for old in (output, report):
            delete_old(old)

        started = time.monotonic()
        photos, clips = filter_media(video_type, files, work, edits or {})
        filtered = time.monotonic()
        if video_type == "youtube":
            media = choose_media(photos, clips, work)
        else:
            media = [work / saved["file"] for clip in clips for saved in clip.saved]
        write_report(report, LIMITS, photos, clips)
        print_summary(photos, clips)
        if not media:
            raise VideoProblem(nothing_left(video_type, photos + clips))
        length = sum(saved["length"] for clip in clips for saved in clip.saved)
        # Phones stop a little late, so a second more is fine
        if video_type == "reel" and length > LONGEST_REEL + 1:
            raise VideoProblem(
                f"The clips are {length:.0f} seconds long together. A reel can use up to {LONGEST_REEL}. "
                "Cut or remove some of them."
            )

        write_manifest(work, manifest, media)
        try:
            run_make_video(work / "manifest.json", str(work / "video.mp4"), *(["--preview"] if preview else []))
        except VideoProblem as problem:
            removed = sum(result.result == "removed" for result in photos + clips)
            if "too little media" in str(problem) and removed:
                raise VideoProblem(f"{problem} {removed} of the {len(files)} files could not be used.") from None
            raise
        # Only a complete video ever gets the final name
        shutil.move(work / "video.mp4", output)
        finished = time.monotonic()

    print(f"\nVideo:  {output}\nReport: {report}")
    print(f"Time: {filtered - started:.0f} s to filter the media, {finished - filtered:.0f} s to make the video")


# ---------- The steps ----------


def check_programs() -> None:
    needed = {
        "ffmpeg": "FFmpeg was not found. Install it with: winget install --id Gyan.FFmpeg --exact",
        "ffprobe": "FFprobe was not found. It is a part of FFmpeg: winget install --id Gyan.FFmpeg --exact",
        "node": "Node.js was not found. Install it with: winget install --id OpenJS.NodeJS.LTS --exact",
    }
    for program, message in needed.items():
        if not shutil.which(program):
            raise VideoProblem(f"{message} - then open a new window and try again.")


def filter_media(
    video_type: str, files: list[Path], work: Path, edits: dict[Path, Edit]
) -> tuple[list[PhotoResult], list[ClipResult]]:
    """Runs the photo filter and the clip processing. Gives one result for every file."""
    photo_files = [file for file in files if not is_clip(file)]
    clip_files = [file for file in files if is_clip(file)]
    photos, clips, used_names = [], [], set()
    # With only a few clips, spare pieces can save a video that would be too short. choose.py decides if they are used.
    most_pieces = 4 if len(clip_files) <= 10 else 2
    if photo_files:
        print(f"Checking {len(photo_files)} photos...")
        photos = filter_photos(photo_files, work / "photos")
    for number, file in enumerate(clip_files, start=1):
        print(f"Checking clip {number} of {len(clip_files)}: {file.name}")
        clips += process_clip(file, work, (video_type,), used_names, most_pieces, edits.get(file))
    return photos, clips


def choose_media(photos: list[PhotoResult], clips: list[ClipResult], work: Path) -> list[Path]:
    """Decides what goes into a YouTube video, and notes in the results what was left out. Gives the files in order."""
    good_photos = [
        Item(photo.file, work / "photos" / photo.saved_as, photo.sharpness) for photo in photos if photo.saved_as
    ]
    # The next scene covers the last 0.7 s of a clip
    good_clips = [
        Item(clip.file, work / saved["file"], saved["sharpness"], saved["length"] - 0.7)
        for clip in clips
        for saved in clip.saved
    ]
    chosen = choose(good_photos, good_clips)
    chosen_files = {item.file for item in chosen}

    for photo in photos:
        if photo.saved_as and work / "photos" / photo.saved_as not in chosen_files:
            leave_out(photo)
            photo.saved_as = None
    for clip in clips:
        if clip.saved:
            clip.saved = [saved for saved in clip.saved if work / saved["file"] in chosen_files]
            if not clip.saved:
                leave_out(clip)

    # Photos and clips of the same moment belong together. Both pieces of a clip stay in order.
    return [item.file for item in sorted(chosen, key=lambda item: (name_order(item.source), item.file.name))]


def leave_out(result: PhotoResult | ClipResult) -> None:
    result.result, result.code = "removed", "left_out"
    result.reason = "Good, but there was no room for it: the video would be longer than 5 minutes"


def write_manifest(work: Path, manifest: dict, media: list[Path]) -> None:
    items = [{"type": "clip" if is_clip(file) else "photo", "file": str(file)} for file in media]
    (work / "manifest.json").write_text(json.dumps(manifest | {"media": items}), encoding="utf-8")


def run_make_video(manifest: Path, *words: str) -> None:
    """Runs the video maker in backend/video/. If it fails, its reason becomes a VideoProblem."""
    command = ["node", str(MAKE_VIDEO), str(manifest), *words]
    text = {"encoding": "utf-8", "errors": "replace"}
    with (manifest.parent / "reason.txt").open("w+", **text) as reason:
        maker = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=reason, **text)
        started = time.monotonic()
        too_late = threading.Timer(LONGEST_RENDER * 60 * 60, stop_program, [maker])
        too_late.start()
        try:
            # Printing its messages here, instead of letting it do that, also brings them into the worker's log
            for line in maker.stdout:
                if not line.startswith("@hf-progress"):  # the same progress again, for other programs
                    print(line, end="")
            maker.wait()
        finally:
            too_late.cancel()
            if maker.poll() is None:  # after Ctrl+C
                stop_program(maker)
            maker.stdout.close()
        reason.seek(0)
        message = reason.read().strip()[-1000:]
    if time.monotonic() - started >= LONGEST_RENDER * 60 * 60:
        raise VideoProblem(f"The render was stopped, because it was not finished after {LONGEST_RENDER} hours.")
    if maker.returncode != 0:
        raise VideoProblem(message or "The render was stopped before it was finished.")


def stop_program(program: subprocess.Popen) -> None:
    """Also stops the programs it has started, such as the browser that draws the pictures."""
    subprocess.run(["taskkill", "/F", "/T", "/PID", str(program.pid)], capture_output=True)


# ---------- Messages ----------


def print_summary(photos: list[PhotoResult], clips: list[ClipResult]) -> None:
    results = [*photos, *clips]
    removed = [result for result in results if result.result == "removed"]
    print(f"\nKept {len(results) - len(removed)} of {len(results)} files.")
    for result in removed:
        if result.code != "left_out":
            print(f"  Removed {result.file}: {result.reason}")
    left_out = sum(result.code == "left_out" for result in removed)
    if left_out:
        print(f"  Left out {left_out} good files, or the video would be longer than 5 minutes. The report lists them.")
    for clip in clips:
        if clip.saved:
            times = " + ".join(f"{start:g}-{end:g} s" for saved in clip.saved for start, end in saved["from"])
            print(f"  From {clip.file}: {times}")
    print()


def nothing_left(video_type: str, results: list) -> str:
    if video_type == "reel" and len(results) == 1:
        return f"This clip can't become a reel. {results[0].reason}. Choose another clip."
    reasons = sorted({f"{result.file}: {result.reason}" for result in results})
    more = f" (and {len(reasons) - 3} more)" if len(reasons) > 3 else ""
    what = "clips" if video_type == "reel" else "photos and clips"
    return f"None of the {what} can be used. {'. '.join(reasons[:3])}.{more} Add other ones."


# ---------- Files ----------


def is_clip(file: Path) -> bool:
    return file.suffix.lower() in CLIP_TYPES


def name_order(name: str) -> tuple[list[int], str]:
    """For sorting by the time in the name: IMG_20261220_103045.jpg comes before 20261220_103101.mp4."""
    return [int(number) for number in re.findall(r"\d+", Path(name).stem)], name.lower()


def delete_old(file: Path) -> None:
    try:
        file.unlink(missing_ok=True)
    except PermissionError:
        raise VideoProblem(f"{file.name} is open in another program. Close it and try again.") from None


@contextmanager
def working_folder(folder: Path):
    """An empty folder for all temporary files. It is deleted at the end, also after an error."""
    in_use = folder / "in-use"
    try:
        # Windows doesn't delete a file that a running program holds open. That's how a second run notices the first.
        in_use.unlink(missing_ok=True)
        # A power cut can leave an old folder behind
        delete_folder(folder)
    except OSError:
        raise VideoProblem("Another video is being made right now. Wait until it is finished.") from None
    folder.mkdir(parents=True)
    try:
        with in_use.open("w"):
            yield folder
    finally:
        try:
            delete_folder(folder)
        except OSError:
            print(f"Some temporary files are still in {folder}. The next run deletes them.", file=sys.stderr)


def delete_folder(folder: Path) -> None:
    """Programs that were just stopped can hold on to their files for a moment, so try for up to 10 seconds."""
    for attempt in range(20):
        try:
            if folder.exists():
                shutil.rmtree(folder)
            return
        except OSError:
            if attempt == 19:
                raise
            time.sleep(0.5)


def main() -> None:
    parser = argparse.ArgumentParser(description="Makes a reel from clips, or a YouTube video from a folder.")
    parser.add_argument("source", type=Path, nargs="+", help="one or more clips, or one folder with photos and clips")
    parser.add_argument("--title", required=True, help='the title in the video, for example "Sports Day"')
    parser.add_argument("--date", default=date.today().isoformat(), help="the event's date, like 2026-12-20 (or today)")
    parser.add_argument("--music", choices=MUSIC, default="fresh-lift", help="the track, or none")
    parser.add_argument("--preview", action="store_true", help="make a rough video that is ready much sooner")
    options = parser.parse_args()
    # Show every line at once. File names can have letters that a Windows window can't show: print "?" for those.
    sys.stdout.reconfigure(errors="replace", line_buffering=True)
    sys.stderr.reconfigure(errors="replace")

    sources = [source.resolve() for source in options.source]
    for source in sources:
        if not source.exists():
            sys.exit(f"This folder or file doesn't exist: {source}")
    source = sources[0]
    if source.is_dir():
        video_type, name = "youtube", source.name
        files = [file for file in source.iterdir() if file.suffix.lower() in PHOTO_TYPES | CLIP_TYPES]
        files.sort(key=lambda file: name_order(file.name))
        if not files:
            sys.exit(f"There are no photos (JPG, PNG, HEIC) or clips (MP4, MOV) in {source}")
    else:
        video_type, name, files = "reel", source.stem, sources

    output = OUTPUT / f"{name}-{video_type}{'-preview' if options.preview else ''}.mp4"
    try:
        make_video(video_type, files, options.title, options.date, output, options.preview, options.music)
    except VideoProblem as problem:
        sys.exit(f"\nNo video was made. {problem}")
    except KeyboardInterrupt:
        sys.exit("\nStopped. No video was made.")


if __name__ == "__main__":
    main()
