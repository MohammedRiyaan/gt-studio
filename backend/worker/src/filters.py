"""Keeps the good photos of a folder and says why it removed the others.

Run it inside backend/worker/:
    .venv\\Scripts\\python src\\filters.py ..\\demo

The result goes to backend/output/photos-<folder name>/:
    kept/         the good photos: turned the right way up, resized, saved as JPG
    report.json   the result and the reason for every photo
The original photos are never changed.
"""

import argparse
import io
import json
import shutil
import sys
from dataclasses import asdict, dataclass
from pathlib import Path

import cv2
import imagehash
import numpy as np
from PIL import Image, ImageCms, ImageOps
from pillow_heif import register_heif_opener

# From here on, Pillow can also open iPhone photos
register_heif_opener()

# Some phones take photos of up to 200 megapixels. Pillow would refuse those as "suspiciously large".
Image.MAX_IMAGE_PIXELS = 210_000_000

PHOTO_TYPES = {".jpg", ".jpeg", ".png", ".heic", ".heif"}

# The longest side of a kept photo, in pixels. Smaller photos are not enlarged.
LONG_EDGE = 2160

# A photo with a lower sharpness than this is removed as blurry. Raise it to be stricter.
BLUR_LIMIT = 10

# Camera shake wipes out the detail in one direction only. If the weakest direction has less than this share
# of the strongest one's detail, the photo is blurred by movement. Sharp test photos had 0.2 or more.
SHAKE_LIMIT = 0.13

# Two photos are "nearly the same" if their fingerprints differ in at most this many of 64 points.
# Raise it to remove more look-alikes. From about 10, different photos of similar places get mixed up.
DUPLICATE_LIMIT = 8


@dataclass
class PhotoResult:
    """One line of the report."""

    file: str
    result: str  # "kept" or "removed"
    code: str  # "good", "blurry", "duplicate" or "unreadable"
    reason: str  # the same, in words for the admin
    sharpness: float | None = None
    saved_as: str | None = None  # the file name in kept/
    duplicate_of: str | None = None


def open_photo(file: Path) -> Image.Image:
    """Opens a photo the right way up, at most LONG_EDGE long, in normal colours."""
    with Image.open(file) as photo:
        # Shrinking first saves a lot of time and memory with large photos
        photo.thumbnail((LONG_EDGE, LONG_EDGE), Image.Resampling.LANCZOS)
        # Phones often store a photo lying on its side, plus a note that says how to turn it
        photo = ImageOps.exif_transpose(photo)
        return to_normal_colours(photo)


def to_normal_colours(photo: Image.Image) -> Image.Image:
    """Changes any kind of picture to plain sRGB, the colours that videos expect."""
    if photo.has_transparency_data:
        # See-through parts become white
        photo = photo.convert("RGBA")
        white = Image.new("RGBA", photo.size, "white")
        white.info = photo.info
        photo = Image.alpha_composite(white, photo)

    # iPhones use a wider range of colours (Display P3). Without this step their photos would look pale.
    profile = photo.info.get("icc_profile")
    if profile and photo.mode in ("RGB", "CMYK"):
        try:
            return ImageCms.profileToProfile(
                photo, io.BytesIO(profile), ImageCms.createProfile("sRGB"), outputMode="RGB"
            )
        except ImageCms.PyCMSError:
            pass  # A broken colour note is no reason to lose the photo
    return photo.convert("RGB")


def measure_sharpness(photo: Image.Image) -> tuple[float, float]:
    """Gives two numbers: how sharp the photo is, and how evenly the detail is spread over all directions (0 to 1).

    It works like the well-known "variance of the Laplacian": how strongly the brightness jumps from one pixel to
    the next. The Laplacian adds up all directions, so it misses camera shake: a phone that moves sideways turns
    a lamp into a streak with sharp edges above and below. That's why every direction is measured on its own here.
    """
    grey = np.asarray(photo.convert("L"))

    # Always measure at the same size, otherwise large and small photos can't be compared
    scale = 1000 / max(grey.shape)
    grey = cv2.resize(grey, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)

    # Dark photos are grainy, and grain looks like detail. A very light smoothing removes most of it.
    grey = cv2.GaussianBlur(grey, (0, 0), 0.7).astype(np.float32)

    # Brighten dark or dull photos (at most 3 times), so that they are judged fairly
    darkest, brightest = np.percentile(grey, (1, 99))
    grey *= np.float32(min(3, 255 / max(brightest - darkest, 1)))

    # The jumps in brightness across, down and diagonally. Any other direction is a mix of these three.
    across = cv2.filter2D(grey, cv2.CV_32F, np.float32([[1, -2, 1]]))
    down = cv2.filter2D(grey, cv2.CV_32F, np.float32([[1], [-2], [1]]))
    diagonal = cv2.filter2D(grey, cv2.CV_32F, np.float32([[1, 0, -1], [0, 0, 0], [-1, 0, 1]]) / 4)

    strengths = []
    for angle in np.arange(8) * np.pi / 8:
        x, y = np.cos(angle), np.sin(angle)
        detail = x * x * across + 2 * x * y * diagonal + y * y * down
        # Measure 8 x 8 parts, and use one of the sharpest. A clear person in front of a smooth sky
        # or a soft background is a good photo.
        parts = [part.var() for row in np.array_split(detail, 8) for part in np.array_split(row, 8, axis=1)]
        strengths.append(float(np.percentile(parts, 95)))

    weakest, strongest = min(strengths), max(strengths)
    return round(weakest, 1), round(weakest / max(strongest, 1), 2)


def filter_photos(
    files: list[Path], kept_folder: Path, blur_limit: float = BLUR_LIMIT, duplicate_limit: int = DUPLICATE_LIMIT
) -> list[PhotoResult]:
    """Saves the good photos in kept_folder. Returns one result for every photo, in the same order."""
    kept_folder.mkdir(parents=True, exist_ok=True)
    results = []
    sharp = []  # (result, fingerprint) of every photo that isn't blurry
    used_names = set()

    for file in files:
        try:
            photo = open_photo(file)
        except Exception as error:  # Damaged files fail in many different ways. One of them must never stop the rest.
            print(f"Can't read {file.name}: {error}", file=sys.stderr)
            reason = "The file is damaged or is not a real photo"
            results.append(PhotoResult(file.name, "removed", "unreadable", reason))
            continue

        sharpness, evenness = measure_sharpness(photo)
        if sharpness < blur_limit:
            reason = f"Too blurry (sharpness {sharpness:g}, at least {blur_limit:g} is needed)"
            results.append(PhotoResult(file.name, "removed", "blurry", reason, sharpness))
            continue

        if evenness < SHAKE_LIMIT:
            reason = "Blurred by movement (the camera shook, or everything in the photo moved)"
            results.append(PhotoResult(file.name, "removed", "blurry", reason, sharpness))
            continue

        # Save it now, so that only one photo at a time is in memory. Duplicates are deleted again below.
        # The saved copy has no hidden notes such as the place where the photo was taken.
        name = free_name(file.stem, used_names)
        photo.save(kept_folder / name, quality=92)
        result = PhotoResult(file.name, "kept", "good", "Sharp, and not a duplicate", sharpness, name)
        results.append(result)
        sharp.append((result, imagehash.phash(photo)))

    # Go from the sharpest photo to the least sharp one. A photo stays only if it looks different
    # from all those that already stay, so the sharpest one of every group is kept.
    staying = []
    for result, fingerprint in sorted(sharp, key=lambda item: item[0].sharpness, reverse=True):
        twin = next((other for other, print_ in staying if fingerprint - print_ <= duplicate_limit), None)
        if twin is None:
            staying.append((result, fingerprint))
            continue
        (kept_folder / result.saved_as).unlink()
        result.result, result.code, result.saved_as = "removed", "duplicate", None
        result.duplicate_of = twin.file
        result.reason = f"Nearly the same as {twin.file}, which is at least as sharp"

    return results


def free_name(stem: str, used: set[str]) -> str:
    """a.heic and a.png would both become a.jpg, so the second one becomes a-2.jpg."""
    name, number = f"{stem}.jpg", 2
    while name.lower() in used:  # Windows sees A.jpg and a.jpg as the same file
        name, number = f"{stem}-{number}.jpg", number + 1
    used.add(name.lower())
    return name


def write_report(results: list[PhotoResult], file: Path, blur_limit: float, duplicate_limit: int) -> None:
    kept = sum(result.result == "kept" for result in results)
    report = {
        "kept": kept,
        "removed": len(results) - kept,
        "limits": {"blur": blur_limit, "shake": SHAKE_LIMIT, "duplicate": duplicate_limit},
        "photos": [asdict(result) for result in results],
    }
    file.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Keeps the good photos of a folder and removes the others.")
    parser.add_argument("folder", type=Path, help="the folder with the photos")
    parser.add_argument("--blur-limit", type=float, default=BLUR_LIMIT, help="higher is stricter (now %(default)s)")
    parser.add_argument(
        "--duplicate-limit", type=int, default=DUPLICATE_LIMIT, help="higher removes more look-alikes (now %(default)s)"
    )
    options = parser.parse_args()
    # File names can have letters that a Windows window can't show. Print "?" for those instead of stopping.
    sys.stdout.reconfigure(errors="replace")
    sys.stderr.reconfigure(errors="replace")

    folder = options.folder.resolve()
    if not folder.is_dir():
        sys.exit(f"This folder doesn't exist: {folder}")
    files = sorted(file for file in folder.iterdir() if file.suffix.lower() in PHOTO_TYPES)
    if not files:
        sys.exit(f"There are no photos (JPG, PNG or HEIC) in {folder}")

    # Start with an empty result folder, so that no photos of an earlier run are left in it
    output = Path(__file__).resolve().parents[2] / "output" / f"photos-{folder.name}"
    if output.exists():
        shutil.rmtree(output)

    results = filter_photos(files, output / "kept", options.blur_limit, options.duplicate_limit)
    write_report(results, output / "report.json", options.blur_limit, options.duplicate_limit)

    removed = [result for result in results if result.result == "removed"]
    print(f"Kept {len(results) - len(removed)} of {len(results)} photos.")
    for result in removed:
        print(f"  Removed {result.file}: {result.reason}")
    print(f"Photos and report: {output}")


if __name__ == "__main__":
    main()
