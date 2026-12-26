"""Tests for the clip processing. FFmpeg makes all test clips here (no real people).

Every picture of a test clip has its own number in it, as a small row of black and white squares.
There is a short beep at every full second. That's how the tests see exactly which pictures were kept,
and if the sound still fits.
"""

import json
import subprocess
import sys
import wave
from pathlib import Path

import cv2
import numpy as np
import pytest

import clips
from clips import Part
from filters import PhotoResult
from report import write_report

BACKEND = Path(__file__).resolve().parents[2]
WIDTH, HEIGHT = 640, 360
SQUARE = 16
RATE = 48000


def number_picture(number: int, blurry: bool) -> np.ndarray:
    """A sharp pattern that moves slowly, with the picture's number in the top left corner."""
    pattern = np.random.default_rng(1).integers(0, 255, (HEIGHT // 20, WIDTH // 20, 3), np.uint8)
    picture = cv2.resize(pattern, (WIDTH, HEIGHT), interpolation=cv2.INTER_NEAREST)
    picture = np.roll(picture, number // 2, axis=1)
    if blurry:
        picture = cv2.GaussianBlur(picture, (0, 0), 12)
    for bit in range(12):
        left = bit * SQUARE
        picture[:SQUARE, left : left + SQUARE] = 255 if number >> bit & 1 else 0
    return picture


def read_number(picture: np.ndarray) -> int:
    middle = SQUARE // 2
    return sum(1 << bit for bit in range(12) if picture[middle, bit * SQUARE + middle].mean() > 128)


def make_clip(file, seconds, *options, blurry=(), fps=30, sound=True, picture=number_picture):
    """Makes a test clip. "blurry" lists the blurry times: [(from, to)]. "options" go to FFmpeg."""
    beeps = file.with_suffix(".wav")
    samples = np.zeros(int(seconds * RATE), np.int16)
    for second in range(int(seconds)):
        tone = 20000 * np.sin(2 * np.pi * 1000 * np.arange(RATE // 20) / RATE)
        samples[second * RATE : second * RATE + len(tone)] = tone
    with wave.open(str(beeps), "wb") as out:
        out.setnchannels(1), out.setsampwidth(2), out.setframerate(RATE)
        out.writeframes(samples.tobytes())

    raw = ["-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{WIDTH}x{HEIGHT}", "-r", str(fps), "-i", "-"]
    audio = ["-i", str(beeps), "-c:a", "aac"] if sound else []
    codec = [] if "-c:v" in options else ["-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p"]
    command = ["ffmpeg", "-y", "-v", "error", *raw, *audio, *codec, *options, str(file)]
    ffmpeg = subprocess.Popen(command, stdin=subprocess.PIPE)
    for number in range(int(seconds * fps)):
        is_blurry = any(start <= number / fps < end for start, end in blurry)
        ffmpeg.stdin.write(picture(number, is_blurry).tobytes())
    ffmpeg.stdin.close()
    assert ffmpeg.wait() == 0
    return file


def pictures(file) -> list[np.ndarray]:
    video, found = cv2.VideoCapture(str(file)), []
    while (read := video.read())[0]:
        found.append(read[1])
    return found


def beep_times(file) -> list[float]:
    """When the beeps begin, in seconds."""
    command = [
        "ffmpeg",
        "-v",
        "error",
        "-i",
        str(file),
        "-map",
        "0:a:0",
        "-ac",
        "1",
        "-ar",
        str(RATE),
        "-f",
        "s16le",
        "-",
    ]
    sound = np.abs(np.frombuffer(subprocess.run(command, capture_output=True, check=True).stdout, np.int16).astype(int))
    loud = np.flatnonzero(sound > 4000)
    return [round(first / RATE, 3) for first in loud[np.diff(loud, prepend=-RATE) > RATE // 10]]


def streams(file) -> dict[str, dict]:
    command = ["ffprobe", "-v", "error", "-of", "json", "-show_streams", "-show_format", str(file)]
    data = json.loads(subprocess.run(command, capture_output=True, check=True).stdout)
    return {stream["codec_type"]: stream for stream in data["streams"]} | {"format": data["format"]}


def reel(file, output):
    return clips.process_clip(file, output, ("reel",))[0]


def assert_standard(file, size):
    """H.264, 30 even frames a second, normal colours, and the picture stored the right way up."""
    video = streams(file)["video"]
    assert (video["codec_name"], video["pix_fmt"], video["r_frame_rate"]) == ("h264", "yuv420p", "30/1")
    assert video["avg_frame_rate"] == "30/1"
    assert video["color_transfer"] == video["color_primaries"] == video["color_space"] == "bt709"
    assert (video["width"], video["height"]) == size
    assert "side_data_list" not in video


# --- Reel: blurry parts ---


def test_blurry_parts_are_cut_out_and_the_sound_still_fits(tmp_path):
    clip = make_clip(tmp_path / "a.mp4", 10, blurry=[(3, 5), (7.5, 8.2)])
    result = reel(clip, tmp_path)
    assert (result.result, result.code) == ("kept", "good")
    assert "were cut out" in result.reason

    numbers = [read_number(picture) for picture in pictures(tmp_path / "reel/a.mp4")]
    assert numbers == sorted(numbers), "the order must stay the same"
    assert not any(90 <= number < 150 or 225 <= number < 246 for number in numbers), "a blurry picture is left"
    assert len(numbers) > 300 - 60 - 21 - 25, "too much was cut away"

    # Every beep must be heard at the same moment as the picture it belongs to
    beeps = beep_times(tmp_path / "reel/a.mp4")
    pictures_with_beep = [i / 30 for i, number in enumerate(numbers) if number % 30 == 0]
    assert beeps == pytest.approx(pictures_with_beep, abs=0.03)
    video, audio = streams(tmp_path / "reel/a.mp4")["video"], streams(tmp_path / "reel/a.mp4")["audio"]
    assert float(video["duration"]) == pytest.approx(float(audio["duration"]), abs=0.05)


def test_sharp_clip_keeps_every_picture(tmp_path):
    result = reel(make_clip(tmp_path / "a.mp4", 4), tmp_path)
    assert result.reason == "Sharp from start to end"
    assert [read_number(picture) for picture in pictures(tmp_path / "reel/a.mp4")] == list(range(120))


def test_only_the_chosen_part_is_used(tmp_path):
    make_clip(tmp_path / "a.mp4", 12, blurry=[(5, 6)])
    [result] = clips.process_clip(tmp_path / "a.mp4", tmp_path / "out", ("reel",), edit=clips.Edit(2, 9.5))
    [saved] = result.saved
    numbers = [read_number(picture) for picture in pictures(tmp_path / "out" / saved["file"])]
    assert (numbers[0], numbers[-1]) == (60, 284)  # 2 seconds, and the last picture before 9.5 seconds
    assert not set(numbers) & set(range(151, 179))  # blur inside the part is still cut out
    assert result.reason.startswith("1.")  # and only that blur is counted, not what the admin cut off


def test_a_youtube_piece_stays_inside_the_chosen_part(tmp_path):
    make_clip(tmp_path / "a.mp4", 20)
    [result] = clips.process_clip(tmp_path / "a.mp4", tmp_path / "out", ("youtube",), edit=clips.Edit(10, 14))
    assert [saved["from"] for saved in result.saved] == [[[10, 14]]]


def test_muted_clip_loses_its_sound(tmp_path):
    make_clip(tmp_path / "a.mp4", 4)
    [result] = clips.process_clip(tmp_path / "a.mp4", tmp_path / "out", ("reel",), edit=clips.Edit(is_muted=True))
    assert "audio" not in streams(tmp_path / "out" / result.saved[0]["file"])


def test_a_60_second_clip_becomes_a_reel(tmp_path):
    make_clip(tmp_path / "a.mp4", 60)
    [result] = clips.process_clip(tmp_path / "a.mp4", tmp_path / "out", ("reel",))
    assert result.saved[0]["length"] == 60


def test_blurry_clip_is_refused(tmp_path):
    result = reel(make_clip(tmp_path / "a.mp4", 6, blurry=[(1, 6)]), tmp_path)
    assert (result.result, result.code, result.saved) == ("removed", "blurry", [])
    assert not (tmp_path / "reel").exists()


@pytest.mark.parametrize(
    "looks, parts",
    [
        ("sssssssss", [(0, 43)]),  # all sharp
        ("ssssbssss", [(0, 43)]),  # one blurry look is too short to see
        ("bbsssssssss", [(10, 53)]),  # starts blurry
        ("sssssssssbb", [(0, 41)]),  # ends blurry
        ("sssssssssbbsssssssss", [(0, 41), (55, 98)]),  # blurry in the middle
        ("sssssssssbbsssbbsssssssss", [(0, 41), (80, 123)]),  # the short part between two cuts would flash by
        ("bbbbbb", []),
    ],
)
def test_where_the_cuts_are(looks, parts):
    count = len(looks) * clips.CHECK_EVERY - 2
    found = clips.sharp_parts([look == "b" for look in looks], count)
    assert [(part.start, part.end) for part in found] == parts


# --- YouTube: the sharpest pieces ---


def test_pieces_are_short_sharp_and_stay_inside_one_scene(tmp_path):
    def two_scenes(number, blurry):
        picture = number_picture(number, blurry)
        if number >= 360:  # a completely different picture from second 12 on
            picture[SQUARE:] = 255 - picture[SQUARE:, ::-1] // 3
        return picture

    clip = make_clip(tmp_path / "a.mp4", 24, blurry=[(0, 2), (20, 22)], picture=two_scenes)
    result = clips.process_clip(clip, tmp_path, ("youtube",))[0]
    assert len(result.saved) == 2
    for piece in result.saved:
        numbers = [read_number(picture) for picture in pictures(tmp_path / piece["file"])]
        assert numbers == list(range(numbers[0], numbers[0] + len(numbers)))
        assert clips.SHORTEST_PIECE <= len(numbers) / 30 <= clips.PIECE
        assert numbers[-1] < 360 or numbers[0] >= 360, "the piece runs across a cut"
        assert numbers[0] >= 60 and not any(600 <= number < 660 for number in numbers)
        assert [round(piece["from"][0][0] * 30), round(piece["from"][0][1] * 30)] == [numbers[0], numbers[-1] + 1]
        beeps = [i / 30 for i, number in enumerate(numbers) if number % 30 == 0]
        assert beep_times(tmp_path / piece["file"]) == pytest.approx(beeps, abs=0.03)


def test_sharpest_moment_wins_and_pieces_have_a_gap():
    sharpness = [50.0] * 180  # 30 seconds
    sharpness[90:150] = [200.0] * 60  # seconds 15-25 are the sharpest
    first, second = clips.sharpest_pieces([Part(0, 900)], [Part(0, 900)], sharpness)
    assert 450 <= second.start and second.end <= 750
    assert second.start - first.end >= clips.GAP * 30


def test_long_piece_beats_a_slightly_sharper_short_one():
    sharpness = [250.0] * 18 + [120.0] * 162  # the first 3 seconds are sharper, but nobody would see it
    pieces = clips.sharpest_pieces([Part(0, 90), Part(100, 900)], [Part(0, 900)], sharpness)
    assert [piece.seconds for piece in pieces] == [8, 8]


def test_short_clip_gives_one_piece():
    assert len(clips.sharpest_pieces([Part(0, 360)], [Part(0, 360)], [50.0] * 72)) == 1
    # More pieces only if they are asked for
    assert len(clips.sharpest_pieces([Part(0, 900)], [Part(0, 900)], [50.0] * 180, most=4)) == 3


# --- Phone formats ---


@pytest.mark.parametrize("ending", ["mp4", "mov"])
def test_phone_clip_hevc_60_fps(tmp_path, ending):
    codec = ["-c:v", "libx265", "-preset", "ultrafast", "-pix_fmt", "yuv420p10le", "-tag:v", "hvc1"]
    clip = make_clip(tmp_path / f"a.{ending}", 4, *codec, "-x265-params", "log-level=error", fps=60)
    assert reel(clip, tmp_path / "out").code == "good"
    made = tmp_path / "out/reel/a.mp4"
    assert_standard(made, (WIDTH, HEIGHT))
    numbers = [read_number(picture) for picture in pictures(made)]
    assert numbers == list(range(numbers[0], numbers[0] + 240, 2)), "every second picture, without jumps"


def test_upright_clip_is_turned(tmp_path):
    lying = make_clip(tmp_path / "lying.mp4", 4)
    clip = tmp_path / "a.mov"
    note = ["ffmpeg", "-v", "error", "-display_rotation", "-90", "-i", str(lying), "-c", "copy", str(clip)]
    subprocess.run(note, check=True)
    assert clips.read_info(clip).width == HEIGHT
    assert reel(clip, tmp_path).code == "good"
    assert_standard(tmp_path / "reel/a.mp4", (HEIGHT, WIDTH))
    turned_back = [np.rot90(picture) for picture in pictures(tmp_path / "reel/a.mp4")]
    assert [read_number(picture) for picture in turned_back] == list(range(120))


def test_uneven_frame_rate(tmp_path):
    """Phones film fewer pictures a second in the dark. Here the second half has only 10 a second."""
    even = make_clip(tmp_path / "even.mp4", 6)
    clip = tmp_path / "a.mp4"
    drop = ["-vf", "select='lt(n,90)+not(mod(n,3))'", "-fps_mode", "passthrough", "-c:a", "copy"]
    subprocess.run(["ffmpeg", "-v", "error", "-i", str(even), *drop, str(clip)], check=True)
    assert streams(clip)["video"]["nb_frames"] == "120"
    assert reel(clip, tmp_path).code == "good"
    assert_standard(tmp_path / "reel/a.mp4", (WIDTH, HEIGHT))
    numbers = [read_number(picture) for picture in pictures(tmp_path / "reel/a.mp4")]
    assert len(numbers) == pytest.approx(180, abs=2)
    assert all(abs(number - i) <= 2 for i, number in enumerate(numbers)), "the picture runs too fast or too slow"


@pytest.mark.parametrize("kind", ["arib-std-b67", "smpte2084"])  # iPhone (HLG) and Samsung (HDR10)
def test_hdr_colours_become_normal(tmp_path, kind):
    """The same clip as HDR and as a normal clip must look about the same in the end."""
    normal = make_clip(tmp_path / "normal.mp4", 3)
    hdr = tmp_path / "hdr.mov"
    to_hdr = (
        "scale=out_color_matrix=bt709:out_range=tv,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709,"
        "zscale=transfer=linear:npl=203,"
        f"format=gbrpf32le,zscale=primaries=bt2020:transfer={kind}:matrix=bt2020nc:range=limited:npl=203,format=yuv420p10le"
    )
    labels = ["-color_primaries", "bt2020", "-color_trc", kind, "-colorspace", "bt2020nc"]
    codec = ["-c:v", "libx265", "-preset", "ultrafast", "-x265-params", "log-level=error", *labels, "-tag:v", "hvc1"]
    subprocess.run(["ffmpeg", "-v", "error", "-i", str(normal), "-vf", to_hdr, *codec, str(hdr)], check=True)
    assert clips.read_info(hdr).is_hdr
    assert reel(hdr, tmp_path).code == "good"
    assert_standard(tmp_path / "reel/hdr.mp4", (WIDTH, HEIGHT))
    ours, expected = pictures(tmp_path / "reel/hdr.mp4")[30], pictures(normal)[30]
    assert np.abs(ours.astype(int) - expected).mean() < 20  # it is above 30 without the HDR step


def test_4k_becomes_smaller(tmp_path):
    clip = make_clip(tmp_path / "a.mp4", 3, "-vf", "scale=3840:2160:flags=neighbor")
    reel(clip, tmp_path)
    assert_standard(tmp_path / "reel/a.mp4", (1920, 1080))


def test_clip_without_sound(tmp_path):
    clip = make_clip(tmp_path / "a.mp4", 7, blurry=[(3, 4)], sound=False)
    assert reel(clip, tmp_path).code == "good"
    assert "audio" not in streams(tmp_path / "reel/a.mp4")


def test_saved_clip_has_no_location(tmp_path):
    clip = make_clip(tmp_path / "a.mov", 3, "-metadata", "location=+17.9689+079.5941/")
    assert any("location" in key for key in streams(clip)["format"]["tags"])
    reel(clip, tmp_path)
    assert not any("location" in key for key in streams(tmp_path / "reel/a.mp4")["format"]["tags"])


# --- Clips that can't be used ---


@pytest.mark.parametrize(
    "seconds, options, code, message",
    [
        (61, [], "too_long", "The clip is 61 seconds long. The limit is 60 seconds"),
        (2, [], "too_short", "only 2.0 seconds long"),
        (3, ["-vf", "scale=320:180"], "too_small", "too small (320 x 180)"),
    ],
)
def test_unusable_clips_are_refused(tmp_path, seconds, options, code, message):
    results = clips.process_clip(make_clip(tmp_path / "a.mp4", seconds, *options), tmp_path)
    assert [(result.video_type, result.code) for result in results] == [("reel", code), ("youtube", code)]
    assert all(message in result.reason for result in results)


def test_damaged_clips_are_refused(tmp_path):
    whole = make_clip(tmp_path / "whole.mp4", 8, "-movflags", "+faststart").read_bytes()
    (tmp_path / "half.mp4").write_bytes(whole[: len(whole) // 2])  # its start is fine, so it opens
    (tmp_path / "text.mp4").write_text("This is not a clip")
    (tmp_path / "empty.mov").write_bytes(b"")
    subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(tmp_path / "whole.mp4"), "-vn", "-c", "copy", str(tmp_path / "sound.mp4")],
        check=True,
    )
    for name in ("half.mp4", "text.mp4", "empty.mov", "sound.mp4"):
        result = reel(tmp_path / name, tmp_path / "out")
        assert (name, result.code) == (name, "unreadable")
        assert result.reason


# --- The report and the command ---


def test_report_has_photos_and_clips(tmp_path):
    photo = PhotoResult("a.jpg", "removed", "blurry", "Too blurry")
    results = clips.process_clip(make_clip(tmp_path / "b.mp4", 4), tmp_path)
    write_report(tmp_path / "report.json", {"blur": 10}, photos=[photo], clips=results)
    report = json.loads((tmp_path / "report.json").read_text(encoding="utf-8"))
    assert (report["kept"], report["removed"]) == (2, 1)
    assert report["photos"][0]["reason"] == "Too blurry"
    assert [clip["video_type"] for clip in report["clips"]] == ["reel", "youtube"]
    assert all((tmp_path / saved["file"]).exists() for clip in report["clips"] for saved in clip["saved"])


def test_command_on_a_demo_clip():
    """This clip shakes between second 5 and 7."""
    clip = BACKEND / "demo" / "demo-problem-clip.mp4"
    subprocess.run([sys.executable, clips.__file__, str(clip)], check=True, capture_output=True)
    output = BACKEND / "output" / "clips-demo-problem-clip"
    report = json.loads((output / "report.json").read_text(encoding="utf-8"))
    reel_clip, youtube = report["clips"]
    [[start, first_cut], [second_cut, end]] = reel_clip["saved"][0]["from"]
    assert (start, end) == (0, 12)
    assert 4.5 <= first_cut <= 5 and 7 <= second_cut <= 7.5
    assert [piece["length"] >= 3 for piece in youtube["saved"]] == [True, True]


def test_command_explains_a_folder_without_clips(tmp_path):
    result = subprocess.run([sys.executable, clips.__file__, str(tmp_path)], capture_output=True, text=True)
    assert result.returncode == 1
    assert "no clips" in result.stderr
