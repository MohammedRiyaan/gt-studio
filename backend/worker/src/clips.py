"""Turns phone clips into clean pieces for the videos, and says why it refused the others.

Run it inside backend/worker/ with a folder or a single clip:
    .venv\\Scripts\\python src\\clips.py ..\\demo

The result goes to backend/output/clips-<name>/:
    reel/         each clip without its blurry parts, everything else in order
    youtube/      the sharpest short pieces of each clip
    report.json   the result and the reason for every clip
Add "--type reel" or "--type youtube" to make only one of them. The original clips are never changed.

All new clips are MP4 (H.264), 30 frames a second, the right way up, in normal colours, and keep their sound.
"""

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scenedetect import AdaptiveDetector, detect

from filters import BLUR_LIMIT, SHAKE_LIMIT, find_blur, free_name, measure_sharpness
from report import write_report

CLIP_TYPES = {".mp4", ".mov", ".m4v"}
VIDEO_TYPES = ("reel", "youtube")
FPS = 30

# Which clips can be used
LONGEST_CLIP = 60  # seconds
SHORTEST_CLIP = 3
SMALLEST_SIDE = 360  # pixels. Smaller clips look bad on a big screen
LONG_EDGE = 1920  # larger clips (4K) are made smaller. That is the size of the finished videos

# How blurry parts are found
CHECK_EVERY = 5  # look at every 5th picture, so 6 times a second
SHORTEST_BLUR = 2  # a single blurry look (0.2 s) is hardly visible, and a cut there would be worse
SHORTEST_PART = 1  # seconds. A shorter sharp part between two cuts would only flash by

# The pieces for a YouTube video
PIECE = 8  # seconds, at most
SHORTEST_PIECE = 3
PIECES_PER_CLIP = 2
CLEARLY_SHARP = 100
GAP = 2  # seconds between two pieces of one clip. Closer together, they would look like one piece with a jump

# Phones mark clips with extra bright colours (HDR) with one of these two names
HDR = {"smpte2084", "arib-std-b67"}


class UnusableClip(Exception):
    """The clip can't be used. "code" is for the program, the message is for the admin."""

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


@dataclass
class ClipInfo:
    """What a clip is like, the way a person sees it."""

    length: float  # seconds
    width: int
    height: int
    has_sound: bool
    is_hdr: bool


@dataclass
class Part:
    """A part of a clip, counted in pictures (30 a second). "end" is the first picture that is not in it."""

    start: int
    end: int

    @property
    def seconds(self) -> float:
        return (self.end - self.start) / FPS


@dataclass
class Edit:
    """What the admin changed about a clip on the website."""

    start: float = 0  # seconds. Only what lies between the start and the end is used
    end: float | None = None  # None: until the end of the clip
    is_muted: bool = False  # the clip's own sound is not used


@dataclass
class ClipResult:
    """One line of the report."""

    file: str
    video_type: str  # "reel" or "youtube"
    result: str  # "kept" or "removed"
    code: str  # "good", or why it was refused: "unreadable", "too_long", "too_short", "too_small" or "blurry"
    reason: str  # the same, in words for the admin
    saved: list[dict] = field(default_factory=list)  # the new clips: file, length, sharpness, and where they came from


# ---------- Reading ----------


def run(command: list[str]) -> str:
    """Runs FFmpeg or FFprobe and gives back what it printed."""
    try:
        done = subprocess.run(command, capture_output=True, text=True, encoding="utf-8", errors="replace")
    except FileNotFoundError:
        # This is not the clip's fault, so the whole program stops
        sys.exit(f"{command[0]} was not found. Install FFmpeg, then try again.")
    if done.returncode != 0:
        print(done.stderr.strip()[-500:], file=sys.stderr)
        raise UnusableClip("unreadable", "The file is damaged or is not a real video")
    return done.stdout


def read_info(file: Path) -> ClipInfo:
    """Reads a clip's length, size, rotation and format. Refuses clips that can't be used."""
    data = json.loads(run(["ffprobe", "-v", "error", "-of", "json", "-show_format", "-show_streams", str(file)]))
    streams = data.get("streams", [])
    video = next((stream for stream in streams if stream["codec_type"] == "video"), None)
    if not video:
        raise UnusableClip("unreadable", "There is no picture in this file")

    length = float(video.get("duration") or data["format"].get("duration") or 0)
    # Phones stop a little late when they are set to 60 seconds, so half a second more is fine
    if length > LONGEST_CLIP + 0.5:
        raise UnusableClip("too_long", f"The clip is {length:.0f} seconds long. The limit is {LONGEST_CLIP} seconds")
    if length < SHORTEST_CLIP:
        raise UnusableClip(
            "too_short", f"The clip is only {length:.1f} seconds long. It must be at least {SHORTEST_CLIP} seconds"
        )

    width, height = video["width"], video["height"]
    if min(width, height) < SMALLEST_SIDE:
        raise UnusableClip(
            "too_small", f"The picture is too small ({width} x {height}). Use the original clip, not a forwarded copy"
        )
    # Phones store upright clips lying on their side, plus a note that says how to turn them
    turn = next((note["rotation"] for note in video.get("side_data_list", []) if "rotation" in note), 0)
    if abs(turn) % 180 == 90:
        width, height = height, width

    has_sound = any(stream["codec_type"] == "audio" for stream in streams)
    return ClipInfo(length, width, height, has_sound, video.get("color_transfer") in HDR)


# ---------- Looking for blur and scenes ----------


def make_small_copy(file: Path, info: ClipInfo, copy: Path) -> None:
    """A small copy is much faster to look at. It has the same 30 pictures a second as the finished clips."""
    filters = f"fps={FPS}:start_time=0,{fit_into(1000)}{normal_colours(info)}"
    fast = ["-c:v", "libx264", "-preset", "ultrafast", "-crf", "12"]
    run(["ffmpeg", "-y", "-v", "error", "-i", str(file), "-map", "0:v:0", "-vf", filters, "-an", *fast, str(copy)])


def look_for_blur(copy: Path) -> tuple[list[float], list[bool], int]:
    """Looks at the clip 6 times a second. Gives the sharpness and "is it blurry?" of each look, and all pictures."""
    video = cv2.VideoCapture(str(copy))
    sharpness, blurry, count = [], [], 0
    while video.grab():
        if count % CHECK_EVERY == 0:
            picture = Image.fromarray(cv2.cvtColor(video.retrieve()[1], cv2.COLOR_BGR2RGB))
            sharp, even = measure_sharpness(picture)
            sharpness.append(sharp)
            blurry.append(find_blur(sharp, even) is not None)
        count += 1
    video.release()
    return sharpness, blurry, count


def sharp_parts(blurry: list[bool], count: int) -> list[Part]:
    """Leaves out the blurry parts. "count" is the number of pictures in the clip."""
    # Put equal looks that follow each other together: [is it blurry, first look, last look]
    runs = []
    for look, is_blurry in enumerate(blurry):
        if runs and runs[-1][0] == is_blurry:
            runs[-1][2] = look
        else:
            runs.append([is_blurry, look, look])

    # Blur may begin right after the last sharp look, so a part next to blur ends exactly at a sharp look
    parts = []
    for is_blurry, first, last in runs:
        start = 0 if first == 0 else first * CHECK_EVERY
        end = count if last == len(blurry) - 1 else last * CHECK_EVERY + 1
        too_short_to_see = is_blurry and last - first + 1 < SHORTEST_BLUR
        if is_blurry and not too_short_to_see:
            parts.append(None)  # a cut
        elif parts and parts[-1]:
            parts[-1].end = end
        else:
            parts.append(Part(start, end))
    return [part for part in parts if part and part.seconds >= SHORTEST_PART]


def chosen_part(edit: Edit, count: int) -> Part:
    """The part that the admin chose. "count" is the number of pictures in the clip."""
    end = count if edit.end is None else min(count, round(edit.end * FPS))
    return Part(round(edit.start * FPS), end)


def only_inside(parts: list[Part], chosen: Part) -> list[Part]:
    """Leaves out everything outside the chosen part."""
    inside = [Part(max(part.start, chosen.start), min(part.end, chosen.end)) for part in parts]
    return [part for part in inside if part.seconds >= SHORTEST_PART]


def find_scenes(copy: Path, count: int) -> list[Part]:
    """A clip can have several scenes, for example when it was already edited. No piece may run across a cut."""
    scenes = [Part(start.frame_num, end.frame_num) for start, end in detect(str(copy), AdaptiveDetector())]
    return scenes or [Part(0, count)]


def sharpest_pieces(
    parts: list[Part], scenes: list[Part], sharpness: list[float], most: int = PIECES_PER_CLIP
) -> list[Part]:
    """Picks the sharpest short pieces of a clip, "most" of them at most. Gives them back in the order of the clip."""
    # Every stretch that is sharp and inside one scene
    free = [Part(max(part.start, scene.start), min(part.end, scene.end)) for part in parts for scene in scenes]
    pieces = []
    while len(pieces) < most:
        # Try a piece at every possible place, half a second apart
        places = []
        for stretch in free:
            length = min(PIECE * FPS, stretch.end - stretch.start)
            if length >= SHORTEST_PIECE * FPS:
                for start in range(stretch.start, stretch.end - length + 1, FPS // 2):
                    places.append(Part(start, start + length))
        if not places:
            break
        best = max(places, key=lambda place: how_good(place, sharpness))
        pieces.append(best)
        # What is left before and after it can still be used, but not right beside it
        left = []
        for stretch in free:
            if stretch.start <= best.start and best.end <= stretch.end:
                left += [Part(stretch.start, best.start - GAP * FPS), Part(best.end + GAP * FPS, stretch.end)]
            else:
                left.append(stretch)
        free = left
    return sorted(pieces, key=lambda piece: piece.start)


def how_good(piece: Part, sharpness: list[float]) -> tuple[float, float]:
    """For comparing pieces: long and sharp is best. Nobody sees a difference above CLEARLY_SHARP."""
    visible = min(piece_sharpness(piece, sharpness), CLEARLY_SHARP)
    return visible * piece.seconds, float(np.mean(looks_in(piece, sharpness)))


def looks_in(piece: Part, sharpness: list[float]) -> list[float]:
    return sharpness[piece.start // CHECK_EVERY : (piece.end - 1) // CHECK_EVERY + 1]


def piece_sharpness(piece: Part, sharpness: list[float]) -> float:
    """How sharp the weaker moments of a piece are. An average would hide a soft moment."""
    return round(float(np.percentile(looks_in(piece, sharpness), 20)), 1)


# ---------- Writing ----------


def fit_into(edge: int) -> str:
    """FFmpeg filter: square pixels, and no side longer than "edge". Small clips are not enlarged."""
    return (
        "scale=trunc(iw*sar/2)*2:ih,setsar=1,"
        f"scale='min({edge},iw)':'min({edge},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,"
    )


def normal_colours(info: ClipInfo) -> str:
    """FFmpeg filter: the standard colours of normal videos (BT.709), with labels that tell players about it."""
    labels = "setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv"
    if info.is_hdr:
        # Without this, HDR clips look grey and pale. "npl" is how bright normal white is in HDR.
        # The very bright parts are pressed together gently instead of being cut off.
        return (
            "zscale=transfer=linear:npl=203,format=gbrpf32le,zscale=primaries=bt709,tonemap=mobius:param=0.7:peak=5:desat=0,"
            "zscale=transfer=bt709:matrix=bt709:range=limited,format=yuv420p," + labels
        )
    return "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p," + labels


def save_parts(file: Path, info: ClipInfo, parts: list[Part], output: Path) -> None:
    """Joins parts of the original clip into one new clip."""
    first = parts[0].start  # jump straight to the first part, that saves time
    filters = [f"[0:v:0]fps={FPS}:start_time=0,{fit_into(LONG_EDGE)}{normal_colours(info)},split={len(parts)}"]
    filters[0] += "".join(f"[picture{i}]" for i in range(len(parts)))
    if info.has_sound:
        # If the sound starts later than the picture, this adds the missing silence, so lips stay in step
        filters.append(
            f"[0:a:0]aresample=48000:async=1:first_pts=0,aformat=channel_layouts=stereo,asplit={len(parts)}"
            + "".join(f"[sound{i}]" for i in range(len(parts)))
        )

    joined = ""
    for i, part in enumerate(parts):
        start, end = part.start - first, part.end - first
        # Cut by counting pictures. Cutting by time sometimes takes one too many or too few.
        filters.append(f"[picture{i}]trim=start_frame={start}:end_frame={end},setpts=PTS-STARTPTS[p{i}]")
        joined += f"[p{i}]"
        if info.has_sound:
            # A very short fade on both sides, or every cut would click. "apad" fills up sound that ends too early.
            filters.append(
                f"[sound{i}]atrim={start / FPS:.4f}:{end / FPS:.4f},asetpts=PTS-STARTPTS,"
                f"apad=whole_dur={part.seconds:.4f},afade=t=in:d=0.02,"
                f"afade=t=out:st={part.seconds - 0.02:.4f}:d=0.02[s{i}]"
            )
            joined += f"[s{i}]"
    sound = int(info.has_sound)
    filters.append(f"{joined}concat=n={len(parts)}:v=1:a={sound}[picture]" + "[sound]" * sound)

    run(
        # "map_metadata -1" leaves out hidden notes, such as the place where the clip was filmed
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-ss",
            f"{first / FPS:.4f}",
            "-i",
            str(file),
            "-filter_complex",
            ";".join(filters),
        ]
        + ["-map", "[picture]", *(["-map", "[sound]", "-c:a", "aac", "-b:a", "192k"] if sound else [])]
        + ["-r", str(FPS), "-c:v", "libx264", "-preset", "veryfast", "-crf", "17"]
        + ["-map_metadata", "-1", "-movflags", "+faststart", str(output)]
    )


# ---------- Everything together ----------


def process_clip(
    file: Path,
    output: Path,
    video_types=VIDEO_TYPES,
    used_names: set[str] | None = None,
    most_pieces: int = PIECES_PER_CLIP,
    edit: Edit | None = None,
) -> list[ClipResult]:
    """Makes the clips for the wanted video types in output/reel and output/youtube. Gives one ClipResult per type."""
    edit = edit or Edit()
    used_names = set() if used_names is None else used_names
    output.mkdir(parents=True, exist_ok=True)
    try:
        info = read_info(file)
        with tempfile.TemporaryDirectory(dir=output) as folder:
            copy = Path(folder) / "small.mp4"
            make_small_copy(file, info, copy)
            sharpness, blurry, count = look_for_blur(copy)
            if count < (info.length - 1) * FPS:
                message = f"The file is damaged: only {count / FPS:.0f} of {info.length:.0f} seconds can be read"
                raise UnusableClip("unreadable", message)
            scenes = find_scenes(copy, count) if "youtube" in video_types else []
    except UnusableClip as problem:
        return [ClipResult(file.name, kind, "removed", problem.code, str(problem)) for kind in video_types]

    if edit.is_muted:
        info.has_sound = False
    chosen = chosen_part(edit, count)
    parts = only_inside(sharp_parts(blurry, count), chosen)
    sharp_seconds = sum(part.seconds for part in parts)
    results = []
    for kind in video_types:
        # A reel is one clip made of all sharp parts. For YouTube, every piece becomes its own clip.
        if kind == "reel":
            wanted = [parts] if sharp_seconds >= SHORTEST_CLIP else []
            cut = chosen.seconds - sharp_seconds
            reason = f"{cut:.1f} seconds of blurry parts were cut out" if cut else "Sharp from start to end"
        else:
            wanted = [[piece] for piece in sharpest_pieces(parts, scenes, sharpness, most_pieces)]
            reason = (
                f"The {len(wanted)} sharpest pieces were taken" if len(wanted) > 1 else "The sharpest piece was taken"
            )
        if not wanted:
            reason = f"Too blurry: there are no {SHORTEST_CLIP} seconds of it that can be used"
            results.append(ClipResult(file.name, kind, "removed", "blurry", reason))
            continue

        (output / kind).mkdir(parents=True, exist_ok=True)
        result = ClipResult(file.name, kind, "kept", "good", reason)
        for number, group in enumerate(wanted, start=1):
            stem = file.stem if kind == "reel" else f"{file.stem}-{number}"
            name = f"{kind}/{free_name(stem, used_names, '.mp4')}"
            save_parts(file, info, group, output / name)
            looks = [piece_sharpness(part, sharpness) for part in group]
            result.saved.append(
                {
                    "file": name,
                    "length": round(sum(part.seconds for part in group), 2),
                    "sharpness": min(looks),
                    "from": [[round(part.start / FPS, 2), round(part.end / FPS, 2)] for part in group],
                }
            )
        results.append(result)
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Turns phone clips into clean pieces for the videos.")
    parser.add_argument("source", type=Path, help="a folder with clips, or one clip")
    parser.add_argument("--type", choices=VIDEO_TYPES, help="make only the clips for this video type")
    options = parser.parse_args()
    # File names can have letters that a Windows window can't show. Print "?" for those instead of stopping.
    sys.stdout.reconfigure(errors="replace")
    sys.stderr.reconfigure(errors="replace")

    source = options.source.resolve()
    if not source.exists():
        sys.exit(f"This folder or file doesn't exist: {source}")
    files = sorted(source.iterdir()) if source.is_dir() else [source]
    files = [file for file in files if file.suffix.lower() in CLIP_TYPES]
    if not files:
        sys.exit(f"There are no clips (MP4 or MOV) in {source}")

    # Start with an empty result folder, so that no clips of an earlier run are left in it
    output = Path(__file__).resolve().parents[2] / "output" / f"clips-{source.name if source.is_dir() else source.stem}"
    if output.exists():
        shutil.rmtree(output)
    output.mkdir(parents=True)

    results, used_names = [], set()
    for file in files:
        for result in process_clip(file, output, (options.type,) if options.type else VIDEO_TYPES, used_names):
            results.append(result)
            print(f"{result.file} ({result.video_type}): {result.result}. {result.reason}")
            for clip in result.saved:
                times = " + ".join(f"{start:g}-{end:g} s" for start, end in clip["from"])
                print(f"    {clip['file']}: {clip['length']:g} s long, from {times}")
    write_report(output / "report.json", {"blur": BLUR_LIMIT, "shake": SHAKE_LIMIT}, clips=results)
    print(f"Clips and report: {output}")


if __name__ == "__main__":
    main()
