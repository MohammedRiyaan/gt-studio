"""Tests for the whole pipeline. Rendering takes long, so most tests replace the video maker with a stand-in."""

import json
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

import pipeline
from pipeline import VideoProblem, make_video

DEMO = pipeline.BACKEND / "demo"
PIPELINE = pipeline.BACKEND / "worker" / "src" / "pipeline.py"
REEL_CLIP = DEMO / "demo-clip-upright.mp4"


@pytest.fixture
def output(tmp_path):
    return tmp_path / "out" / "video.mp4"


@pytest.fixture
def fake_render(monkeypatch):
    """Checks manifests for real, but "renders" only an empty file. Gives a list with the manifest of every render."""
    manifests = []
    real = pipeline.run_make_video

    def run(manifest, *words):
        if "--check" in words:
            return real(manifest, *words)
        manifests.append(json.loads(Path(manifest).read_text(encoding="utf-8")))
        assert all(Path(item["file"]).exists() for item in manifests[-1]["media"])
        Path(words[0]).write_bytes(b"video")

    monkeypatch.setattr(pipeline, "run_make_video", run)
    return manifests


def report_of(output):
    return json.loads(output.with_suffix(".json").read_text(encoding="utf-8"))


def left_in(folder):
    return sorted(file.name for file in folder.iterdir())


def make_blurry_clip(file):
    grey = "color=c=gray:s=640x360:r=30:d=5"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", grey, "-pix_fmt", "yuv420p", file], check=True)
    return file


def run_command(*words):
    command = [sys.executable, str(PIPELINE), *map(str, words)]
    return subprocess.run(command, capture_output=True, encoding="utf-8", errors="replace")


# --- Joining the steps ---


def test_reel(output, fake_render):
    make_video("reel", [REEL_CLIP], "Sports Day", "2026-12-20", output)
    assert [item["type"] for item in fake_render[0]["media"]] == ["clip"]
    assert (fake_render[0]["type"], fake_render[0]["title"]) == ("reel", "Sports Day")
    assert report_of(output)["kept"] == 1
    assert left_in(output.parent) == ["video.json", "video.mp4"]


def test_reel_from_several_clips(tmp_path, output, fake_render):
    """In the given order. A blurry clip is left out, and the others still make a reel."""
    second = DEMO / "demo-clip-sideways.mp4"
    clips = [REEL_CLIP, make_blurry_clip(tmp_path / "blurry.mp4"), second]
    make_video("reel", clips, "Sports Day", "2026-12-20", output)
    assert [Path(item["file"]).stem for item in fake_render[0]["media"]] == [REEL_CLIP.stem, second.stem]
    assert (report_of(output)["kept"], report_of(output)["removed"]) == (2, 1)


def test_clips_that_are_too_long_together(output, monkeypatch):
    monkeypatch.setattr(pipeline, "LONGEST_REEL", 15)
    clips = [REEL_CLIP, DEMO / "demo-clip-sideways.mp4"]
    message = problem(output, "reel", clips, "Sports Day", "2026-12-20")
    assert "seconds long together. A reel can use up to 15." in message


def test_youtube_from_the_demo_folder(output, fake_render, capsys):
    files = sorted(file for file in DEMO.iterdir() if file.suffix in (".jpg", ".heic", ".mp4"))
    make_video("youtube", files, "Sports Day", "2026-12-20", output)
    results = {item["file"]: item for kind in ("photos", "clips") for item in report_of(output)[kind]}
    assert len(results) == len(files)
    removed = {name: item["code"] for name, item in results.items() if item["result"] == "removed"}
    assert removed == {
        "demo-problem-blurry.jpg": "blurry",
        "demo-problem-damaged.jpg": "unreadable",
        "demo-problem-duplicate.jpg": "duplicate",
    }
    # The summary names every removed file
    printed = capsys.readouterr().out
    assert all(f"Removed {name}: " in printed for name in removed)
    assert left_in(output.parent) == ["video.json", "video.mp4"]


def test_what_does_not_fit_is_left_out_and_reported(tmp_path, output, fake_render, capsys):
    dice = np.random.default_rng(1)
    files = []
    for number in range(100):
        files.append(tmp_path / f"IMG_{number}.jpg")
        blocks = dice.integers(0, 255, (9, 16, 3), np.uint8)
        Image.fromarray(blocks).resize((640, 360), Image.Resampling.NEAREST).save(files[-1])
    make_video("youtube", files, "Sports Day", "2026-12-20", output)
    report = report_of(output)
    used = [Path(item["file"]).name for item in fake_render[0]["media"]]
    assert report["kept"] == len(used) == 82
    assert sorted(used) == sorted(item["saved_as"] for item in report["photos"] if item["saved_as"])
    assert {item["code"] for item in report["photos"]} == {"good", "left_out"}
    assert "Left out 18 good files" in capsys.readouterr().out
    # In the order they were taken: 9 comes before 10
    assert used == sorted(used, key=lambda name: int(name[4:-4]))


def test_order_follows_the_time_in_the_name():
    names = ["20261220_110000.jpg", "VID_20261220_103101.mp4", "IMG_20261220_103045.jpg", "20261220_103101-2.mp4"]
    ordered = sorted(names, key=pipeline.name_order)
    assert ordered == ["IMG_20261220_103045.jpg", "VID_20261220_103101.mp4", "20261220_103101-2.mp4", names[0]]
    assert sorted(["IMG_10.jpg", "IMG_9.mov"], key=pipeline.name_order) == ["IMG_9.mov", "IMG_10.jpg"]


# --- Clear messages, and nothing left behind ---


def problem(output, *arguments):
    """Runs a video that can't be made. Gives the message, and makes sure that no video or temporary file is left."""
    with pytest.raises(VideoProblem) as caught:
        make_video(*arguments, output)
    assert not output.exists()
    assert not (output.parent / "work").exists()
    return str(caught.value)


def test_blurry_reel_clip(tmp_path, output):
    clip = make_blurry_clip(tmp_path / "blurry.mp4")
    message = problem(output, "reel", [clip], "Sports Day", "2026-12-20")
    assert message.startswith("This clip can't become a reel. Too blurry")
    assert report_of(output)["clips"][0]["code"] == "blurry"


def test_only_bad_media(tmp_path, output):
    files = [make_blurry_clip(tmp_path / "blurry.mp4"), DEMO / "demo-problem-blurry.jpg"]
    message = problem(output, "youtube", files, "Sports Day", "2026-12-20")
    assert message.startswith("None of the photos and clips can be used.") and "Too blurry" in message


def test_too_little_good_media(output):
    files = [DEMO / "demo-stage.jpg", DEMO / "demo-art.jpg", DEMO / "demo-problem-blurry.jpg"]
    message = problem(output, "youtube", files, "Sports Day", "2026-12-20")
    assert "too little media" in message and "2 minutes" in message
    assert message.endswith("1 of the 3 files could not be used.")


@pytest.mark.parametrize("files", [[], [DEMO / "demo-stage.jpg"], [REEL_CLIP] * 11])
def test_a_reel_needs_one_to_ten_clips(output, files):
    assert "1 to 10 clips" in problem(output, "reel", files, "Sports Day", "2026-12-20")


@pytest.mark.parametrize("title, day, part", [("", "2026-12-20", "title"), ("Sports Day", "2026-02-30", "date")])
def test_wrong_title_or_date_is_found_before_the_slow_work(output, monkeypatch, title, day, part):
    monkeypatch.setattr(pipeline, "filter_media", lambda *_: pytest.fail("filtered first"))
    assert f'"{part}"' in problem(output, "reel", [REEL_CLIP], title, day)


@pytest.mark.parametrize("missing, name", [("ffmpeg", "FFmpeg"), ("ffprobe", "FFprobe"), ("node", "Node.js")])
def test_missing_program(output, monkeypatch, missing, name):
    real = shutil.which
    monkeypatch.setattr(shutil, "which", lambda program: None if program == missing else real(program))
    message = problem(output, "reel", [REEL_CLIP], "Sports Day", "2026-12-20")
    assert message.startswith(f"{name} was not found") and "winget install" in message


def test_failed_render(output, monkeypatch, tmp_path):
    """The real video maker, with a HyperFrames that can't start its browser."""
    monkeypatch.setenv("HYPERFRAMES_BROWSER_PATH", str(tmp_path / "no-browser.exe"))
    message = problem(output, "reel", [REEL_CLIP], "Sports Day", "2026-12-20")
    assert message.startswith("The render failed")


def test_a_render_that_hangs_is_stopped(tmp_path, monkeypatch):
    """Together with the programs it started. This one says its number, and then both wait forever."""
    hanging = tmp_path / "hangs.mjs"
    hanging.write_text(
        "import { spawn } from 'node:child_process'; import { writeFileSync } from 'node:fs';"
        "const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)']);"
        "writeFileSync(process.argv[2], String(child.pid)); setInterval(() => {}, 1000);"
    )
    monkeypatch.setattr(pipeline, "MAKE_VIDEO", hanging)
    monkeypatch.setattr(pipeline, "LONGEST_RENDER", 3 / 3600)
    with pytest.raises(VideoProblem, match="was not finished after"):
        pipeline.run_make_video(tmp_path / "child.txt")
    child = (tmp_path / "child.txt").read_text()
    found = subprocess.run(["tasklist", "/FI", f"PID eq {child}", "/NH"], capture_output=True, text=True).stdout
    assert child and child not in found


# --- Temporary files ---


def test_leftovers_of_a_power_cut_are_removed(output, fake_render):
    old = output.parent / "work" / "photos"
    old.mkdir(parents=True)
    (old / "old.jpg").write_bytes(b"old")
    (old.parent / "in-use").touch()
    make_video("reel", [REEL_CLIP], "Sports Day", "2026-12-20", output)
    assert left_in(output.parent) == ["video.json", "video.mp4"]


def test_a_second_run_does_not_disturb_the_first(output):
    with pipeline.working_folder(output.parent / "work") as work:
        (work / "photo.jpg").touch()
        with pytest.raises(VideoProblem, match="Another video is being made"):
            make_video("reel", [REEL_CLIP], "Sports Day", "2026-12-20", output)
        assert (work / "photo.jpg").exists()


def test_a_video_that_is_open_in_a_player(output):
    output.parent.mkdir()
    output.write_bytes(b"old")
    with output.open(), pytest.raises(VideoProblem, match="open in another program"):
        make_video("reel", [REEL_CLIP], "Sports Day", "2026-12-20", output)


# --- The command ---


def test_empty_folder(tmp_path):
    done = run_command(tmp_path, "--title", "Sports Day")
    assert done.returncode == 1
    assert "There are no photos (JPG, PNG, HEIC) or clips (MP4, MOV) in" in done.stderr
    assert "Traceback" not in done.stderr


def test_missing_folder(tmp_path):
    done = run_command(tmp_path / "nothing", "--title", "Sports Day")
    assert done.returncode == 1 and "doesn't exist" in done.stderr and "Traceback" not in done.stderr
