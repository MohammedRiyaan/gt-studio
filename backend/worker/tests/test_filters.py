"""Tests for the photo filter. They make their own test photos from the drawn demo pictures (no real people)."""

import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
import pytest
from PIL import Image, ImageCms, ImageEnhance, ImageFilter, ImageStat

import filters

BACKEND = Path(__file__).resolve().parents[2]
DEMO = BACKEND / "demo"
SIDEWAYS_NOTE = 0x0112  # where a photo stores how it must be turned
TURN_CLOCKWISE = 6


def demo(name: str) -> Image.Image:
    return Image.open(DEMO / f"demo-{name}.jpg").convert("RGB")


def run(folder: Path, **limits) -> dict[str, filters.PhotoResult]:
    """Filters all files in the folder. Gives back the result per file name."""
    results = filters.filter_photos(sorted(folder.iterdir()), folder.parent / "kept", **limits)
    return {result.file: result for result in results}


@pytest.fixture
def folder(tmp_path):
    photos = tmp_path / "photos"
    photos.mkdir()
    return photos


@pytest.fixture
def kept(tmp_path):
    return tmp_path / "kept"


# --- Sharp and blurry ---


def test_all_good_demo_photos_are_kept(kept):
    good = [
        DEMO / f"demo-{name}.jpg" for name in "art classroom garden kites library school science sports stage".split()
    ]
    results = filters.filter_photos(good, kept)
    assert [result.code for result in results] == ["good"] * 9
    assert len(list(kept.iterdir())) == 9


def test_blurry_photo_is_removed(folder, kept):
    demo("stage").filter(ImageFilter.GaussianBlur(12)).save(folder / "a.jpg")
    result = run(folder)["a.jpg"]
    assert (result.result, result.code) == ("removed", "blurry")
    assert "Too blurry" in result.reason
    assert list(kept.iterdir()) == []


def test_dark_but_sharp_photo_is_kept(folder):
    ImageEnhance.Brightness(demo("sports")).enhance(0.35).save(folder / "a.jpg")
    assert run(folder)["a.jpg"].code == "good"


def test_grain_does_not_hide_blur(folder):
    """A dark, blurry photo is grainy. The grain must not count as detail."""
    dark = ImageEnhance.Brightness(demo("sports").filter(ImageFilter.GaussianBlur(12))).enhance(0.35)
    grain = Image.effect_noise(dark.size, 8).convert("RGB")  # grey with small random differences
    Image.blend(dark, grain, 0.5).save(folder / "a.png")
    assert run(folder)["a.png"].code == "blurry"


@pytest.mark.parametrize("angle", [0, 30, 90, 135])
@pytest.mark.parametrize("name", ["library", "science", "sports"])
def test_camera_shake_is_blurry(folder, name, angle):
    """Shake leaves sharp edges along the movement, so it needs its own check. All directions must be found."""
    streak = np.zeros((41, 41), np.float32)
    streak[20] = 1
    streak = cv2.warpAffine(streak, cv2.getRotationMatrix2D((20, 20), angle, 1), (41, 41))
    shaken = cv2.filter2D(np.asarray(demo(name)), -1, streak / streak.sum())
    Image.fromarray(shaken).save(folder / "a.jpg")
    assert run(folder)["a.jpg"].code == "blurry"


def test_blur_limit_can_be_changed(folder):
    demo("garden").save(folder / "a.jpg")
    assert run(folder)["a.jpg"].code == "good"
    assert run(folder, blur_limit=1000)["a.jpg"].code == "blurry"


# --- Rotation, size, colours and file types ---


@pytest.mark.parametrize("ending", ["jpg", "png", "heic"])
def test_sideways_photo_is_turned(folder, kept, ending):
    upright = demo("kites")  # 1620 x 2160
    note = Image.Exif()
    note[SIDEWAYS_NOTE] = TURN_CLOCKWISE
    upright.rotate(90, expand=True).save(folder / f"a.{ending}", exif=note.tobytes())

    assert run(folder)[f"a.{ending}"].code == "good"
    with Image.open(kept / "a.jpg") as saved:
        assert saved.format == "JPEG"
        assert saved.size == (1620, 2160)
        # The top is blue sky, the bottom is green grass
        assert_colour(saved, (800, 40), upright)
        assert_colour(saved, (800, 2100), upright)


def test_large_photo_is_made_smaller_and_small_one_is_not_enlarged(folder, kept):
    demo("school").resize((4000, 3000)).save(folder / "large.jpg")
    demo("library").resize((900, 1200)).save(folder / "small.jpg")
    run(folder)
    assert Image.open(kept / "large.jpg").size == (2160, 1620)
    assert Image.open(kept / "small.jpg").size == (900, 1200)


def test_colour_profile_is_applied(folder, kept):
    """A photo with a colour profile must be converted. This profile is easy to check: it swaps red and green."""
    photo = demo("school")
    red, green, blue = photo.split()
    swapped = Image.merge("RGB", (green, red, blue))
    swapped.save(folder / "a.jpg", icc_profile=profile_that_swaps_red_and_green())
    run(folder)
    assert_colour(Image.open(kept / "a.jpg"), (1000, 100), photo)


def test_broken_colour_profile_does_not_lose_the_photo(folder, kept):
    photo = demo("school")
    photo.save(folder / "a.jpg", icc_profile=b"broken")
    assert run(folder)["a.jpg"].code == "good"
    assert_colour(Image.open(kept / "a.jpg"), (1000, 100), photo)


def test_see_through_parts_become_white(folder, kept):
    photo = demo("sports").convert("RGBA")
    photo.paste((255, 0, 0, 0), (0, 0, 300, 300))  # invisible red
    photo.save(folder / "a.png")
    run(folder)
    assert min(Image.open(kept / "a.jpg").getpixel((100, 100))) > 245


def test_saved_photo_has_no_location(folder, kept):
    note = Image.Exif()
    note.get_ifd(0x8825)[1] = "N"  # 0x8825 is where the GPS place is stored
    note[0x010F] = "Phone maker"
    demo("school").save(folder / "a.jpg", exif=note.tobytes())
    assert Image.open(folder / "a.jpg").getexif()
    run(folder)
    assert not Image.open(kept / "a.jpg").getexif()


# --- Duplicates ---


def test_sharpest_of_three_near_duplicates_is_kept(folder, kept):
    photo = demo("sports")
    photo.filter(ImageFilter.GaussianBlur(1.5)).save(folder / "a.jpg")
    photo.save(folder / "b.jpg")
    photo.crop((30, 20, *photo.size)).filter(ImageFilter.GaussianBlur(1)).save(folder / "c.jpg", quality=60)
    demo("library").save(folder / "other.jpg")

    results = run(folder)
    assert {name: result.code for name, result in results.items()} == {
        "a.jpg": "duplicate",
        "b.jpg": "good",
        "c.jpg": "duplicate",
        "other.jpg": "good",
    }
    assert results["a.jpg"].duplicate_of == results["c.jpg"].duplicate_of == "b.jpg"
    assert "b.jpg" in results["a.jpg"].reason
    assert sorted(file.name for file in kept.iterdir()) == ["b.jpg", "other.jpg"]


def test_photos_with_the_same_name_do_not_overwrite_each_other(folder, kept):
    demo("school").save(folder / "a.heic")
    demo("library").save(folder / "A.png")
    results = run(folder)
    assert {result.saved_as.lower() for result in results.values()} == {"a.jpg", "a-2.jpg"}
    assert len(list(kept.iterdir())) == 2


# --- Damaged files and the report ---


def test_damaged_files_are_removed_and_the_rest_continues(folder):
    demo("school").save(folder / "good.jpg")
    for ending in ("jpg", "png", "heic"):
        demo("library").save(folder / f"cut.{ending}")
        whole = (folder / f"cut.{ending}").read_bytes()
        (folder / f"cut.{ending}").write_bytes(whole[: len(whole) // 3])
    (folder / "empty.jpg").write_bytes(b"")
    (folder / "text.jpg").write_text("This is not a photo")

    results = run(folder)
    assert results.pop("good.jpg").code == "good"
    assert len(results) == 5
    assert {result.code for result in results.values()} == {"unreadable"}


def test_command_writes_the_report(tmp_path):
    """Runs the real command on the demo folder, which has four special photos in it."""
    subprocess.run([sys.executable, filters.__file__, str(DEMO)], check=True, capture_output=True)
    output = BACKEND / "output" / "photos-demo"
    report = json.loads((output / "report.json").read_text(encoding="utf-8"))
    photos = {photo["file"]: photo for photo in report["photos"]}

    removed = {name: photo["code"] for name, photo in photos.items() if photo["result"] == "removed"}
    assert removed == {
        "demo-problem-blurry.jpg": "blurry",
        "demo-problem-damaged.jpg": "unreadable",
        "demo-problem-duplicate.jpg": "duplicate",
    }
    assert all(photo["reason"] for photo in photos.values())
    saved = {photo["saved_as"] for photo in photos.values() if photo["saved_as"]}
    assert saved == {file.name for file in (output / "kept").iterdir()}
    assert "demo-iphone.jpg" in saved
    assert report["kept"] == len(saved) == 10


@pytest.mark.parametrize("make_folder, message", [(False, "doesn't exist"), (True, "no photos")])
def test_command_explains_an_empty_or_missing_folder(tmp_path, make_folder, message):
    if make_folder:
        (tmp_path / "party").mkdir()
    command = [sys.executable, filters.__file__, str(tmp_path / "party")]
    result = subprocess.run(command, capture_output=True, text=True)
    assert result.returncode == 1
    assert message in result.stderr


def assert_colour(photo: Image.Image, place: tuple[int, int], expected: Image.Image) -> None:
    """The colour around a place must be the same in both photos. Saving as JPG changes it a tiny bit."""
    x, y = place
    area = (x - 10, y - 10, x + 10, y + 10)
    ours, theirs = (ImageStat.Stat(picture.convert("RGB").crop(area)).mean for picture in (photo, expected))
    assert ours == pytest.approx(theirs, abs=6)


def profile_that_swaps_red_and_green() -> bytes:
    """A normal sRGB profile stores the colours "rXYZ" and "gXYZ". Swapping the two names swaps the colours."""
    normal = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
    return normal.replace(b"rXYZ", b"temp", 1).replace(b"gXYZ", b"rXYZ", 1).replace(b"temp", b"gXYZ", 1)
