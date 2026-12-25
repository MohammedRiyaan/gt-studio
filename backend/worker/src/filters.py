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
import shutil
import sys
from dataclasses import dataclass
from functools import lru_cache
from itertools import combinations_with_replacement
from pathlib import Path

import cv2
import imagehash
import numpy as np
from PIL import Image, ImageCms, ImageOps
from pillow_heif import register_heif_opener

from report import write_report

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
# ...unless even the weakest direction is this sharp. Some sharp pictures simply have more lines one way.
SHAKE_SHARPNESS = 30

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

    # Measure 8 x 8 parts of the photo. "average" gives the average of every part.
    rows, columns = part_weights(grey.shape[0]), part_weights(grey.shape[1])

    def average(picture):
        return rows @ picture @ columns.T

    # How much each kind of jump varies, alone and together with the others (the "covariance").
    # From these few numbers the variance in any direction follows, without going through all pixels again.
    jumps = [across, 2 * diagonal, down]
    averages = [average(jump) for jump in jumps]
    together = {}
    for i, j in combinations_with_replacement(range(3), 2):
        together[i, j] = together[j, i] = average(jumps[i] * jumps[j]) - averages[i] * averages[j]

    strengths = []
    for angle in np.arange(8) * np.pi / 8:
        x, y = np.cos(angle), np.sin(angle)
        mix = (x * x, x * y, y * y)
        parts = sum(mix[i] * mix[j] * together[i, j] for i in range(3) for j in range(3))
        # Use one of the sharpest parts. A clear person in front of a smooth sky or a soft background is a good photo.
        strengths.append(float(np.percentile(parts, 95)))

    weakest, strongest = min(strengths), max(strengths)
    return round(weakest, 1), round(weakest / max(strongest, 1), 2)


@lru_cache
def part_weights(size: int) -> np.ndarray:
    """How much each of "size" pixels in a line counts for the average of each of 8 equal parts.

    Averages made with these weights are the same as OpenCV's cv2.INTER_AREA gives, but several times faster.
    """
    edges = np.linspace(0, size, 9)
    pixels = np.arange(size)
    inside = np.minimum(edges[1:, None], pixels + 1) - np.maximum(edges[:-1, None], pixels)
    return (np.clip(inside, 0, 1) / (size / 8)).astype(np.float32)


def find_blur(sharpness: float, evenness: float, blur_limit: float = BLUR_LIMIT) -> str | None:
    """Says in words why a picture is blurry, or gives None if it is sharp enough."""
    if sharpness < blur_limit:
        return f"Too blurry (sharpness {sharpness:g}, at least {blur_limit:g} is needed)"
    if evenness < SHAKE_LIMIT and sharpness < SHAKE_SHARPNESS:
        return "Blurred by movement (the camera shook, or everything in the photo moved)"
    return None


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
        blur = find_blur(sharpness, evenness, blur_limit)
        if blur:
            results.append(PhotoResult(file.name, "removed", "blurry", blur, sharpness))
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


def free_name(stem: str, used: set[str], ending: str = ".jpg") -> str:
    """a.heic and a.png would both become a.jpg, so the second one becomes a-2.jpg."""
    name, number = f"{stem}{ending}", 2
    while name.lower() in used:  # Windows sees A.jpg and a.jpg as the same file
        name, number = f"{stem}-{number}{ending}", number + 1
    used.add(name.lower())
    return name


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
    limits = {"blur": options.blur_limit, "shake": SHAKE_LIMIT, "duplicate": options.duplicate_limit}
    write_report(output / "report.json", limits, photos=results)

    removed = [result for result in results if result.result == "removed"]
    print(f"Kept {len(results) - len(removed)} of {len(results)} photos.")
    for result in removed:
        print(f"  Removed {result.file}: {result.reason}")
    print(f"Photos and report: {output}")


if __name__ == "__main__":
    main()
