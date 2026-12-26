"""Measures a finished video and makes its small picture, for the list of videos on the website."""

import json
import subprocess
import sys
from pathlib import Path

THUMBNAIL_EDGE = 480  # pixels. The list shows it at up to 112 x 63, and phones have up to 3 pixels for each of those


def describe(video: Path, thumbnail: Path) -> dict:
    """Gives back what to save with the job, and writes the small picture.

    The list is no reason to throw a good video away. So if something goes wrong here, those details are only missing.
    """
    try:
        details = measure(video)
        take_picture(video, details["duration_seconds"], thumbnail)
        return details
    except (subprocess.CalledProcessError, OSError, ValueError, KeyError, IndexError) as problem:
        print(f"The details for the list are missing: {problem}", file=sys.stderr)
        return {}


def measure(video: Path) -> dict:
    question = ["-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json"]
    data = json.loads(run("ffprobe", "-v", "error", *question, str(video)))
    return {
        "duration_seconds": round(float(data["format"]["duration"]), 2),
        "width": data["streams"][0]["width"],
        "height": data["streams"][0]["height"],
        "size_bytes": video.stat().st_size,
    }


def take_picture(video: Path, length: float, thumbnail: Path) -> None:
    """Every video begins with the logo and the title, so the picture comes from later: about 40% into the video."""
    fit = f"scale={THUMBNAIL_EDGE}:{THUMBNAIL_EDGE}:force_original_aspect_ratio=decrease"
    # "thumbnail" looks at 60 pictures and takes the most typical one, not one in the middle of a change
    options = ["-vf", f"thumbnail=60,{fit}", "-frames:v", "1", "-q:v", "4"]
    run("ffmpeg", "-y", "-v", "error", "-ss", f"{0.4 * length:.2f}", "-i", str(video), *options, str(thumbnail))


def run(*command: str) -> str:
    done = subprocess.run(command, capture_output=True, text=True, encoding="utf-8", errors="replace", check=True)
    return done.stdout
