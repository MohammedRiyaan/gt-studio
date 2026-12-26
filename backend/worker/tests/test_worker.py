"""Tests for the render worker. The database, the storage and the video maker are replaced by simple stand-ins."""

import json
import re
import shutil
import sys
from pathlib import Path

import pytest

import awake
import log
import pipeline
import worker
from clips import Edit
from services import NoConnection, ServiceProblem

DEMO = pipeline.BACKEND / "demo"
REEL = {"id": "v1", "type": "reel", "title": "Sports Day", "event_id": "e1", "events": {"event_date": "2026-12-20"}}
YOUTUBE = REEL | {"id": "v2", "type": "youtube"}


class FakeJobs:
    def __init__(self):
        self.rows, self.media = [], []

    def add(self, video, media, quality="final", music="fresh-lift"):
        """ "media" lists (name on the phone, file in the storage)."""
        types = {".mp4": "video/mp4", ".jpg": "image/jpeg", ".heic": "image/heic"}
        self.media = [
            {
                "id": f"m{number}",
                "kind": "clip" if key.endswith(".mp4") else "photo",
                "file_name": name,
                "file_type": types[Path(key).suffix],
                "storage_key": key,
            }
            for number, (name, key) in enumerate(media)
        ]
        job = {"id": f"j{len(self.rows)}", "status": "queued", "quality": quality, "music": music, "attempts": 0}
        job["videos"] = video
        self.rows.append(job)
        return job

    def find_next(self):
        """A copy, because the real answer doesn't change by itself later."""
        return next((dict(job) for job in self.rows if job["status"] == "queued"), None)

    def take(self, job):
        return self.update(job["id"], {"status": "rendering", "attempts": job["attempts"] + 1})

    def update(self, job_id, changes):
        found = [job for job in self.rows if job["id"] == job_id]
        for job in found:
            job.update(changes)
        return bool(found)

    def list_media(self, video_id):
        return self.media


class FakeStorage:
    """Files come from the demo folder. Uploads are kept in a list."""

    def __init__(self):
        self.uploads = {}

    def download(self, key, file):
        if not (DEMO / key).exists():
            return False
        shutil.copy(DEMO / key, file)
        return True

    def upload(self, file, key):
        self.uploads[key] = file.read_bytes()

    def delete(self, key):
        del self.uploads[key]


@pytest.fixture
def jobs():
    return FakeJobs()


@pytest.fixture
def storage():
    return FakeStorage()


@pytest.fixture
def folder(tmp_path):
    return tmp_path / "job"


@pytest.fixture(autouse=True)
def quick(monkeypatch):
    """No long waits, and an empty file instead of a rendered video. Gives the manifest of every "render"."""
    manifests = []

    def run(manifest, *words):
        if "--check" not in words:
            manifests.append(json.loads(Path(manifest).read_text(encoding="utf-8")) | {"words": words[1:]})
            Path(words[0]).write_bytes(b"video")

    monkeypatch.setattr(pipeline, "run_make_video", run)
    monkeypatch.setattr(worker.time, "sleep", lambda seconds: None)
    return manifests


@pytest.fixture
def no_filters(monkeypatch):
    """Skips the whole pipeline, for tests that are only about the worker."""

    def make(video_type, files, title, day, output, preview, music, edits):
        output.write_bytes(b"video")
        results = [{"file": file.name, "result": "kept", "code": "good", "reason": "Sharp"} for file in files]
        report = {"kept": len(files), "removed": 0, "photos": [], "clips": results}
        output.with_suffix(".json").write_text(json.dumps(report), encoding="utf-8")

    monkeypatch.setattr(worker, "make_video", make)


def test_a_reel_is_made_and_uploaded(jobs, storage, folder, quick):
    job = jobs.add(REEL, [("VID 1.mp4", "demo-clip-upright.mp4")], quality="preview", music="none")
    assert worker.work_on_next(jobs, storage, folder)
    assert (job["status"], job["result_key"]) == ("done", "uploads/e1/v1/j0.mp4")
    assert storage.uploads == {"uploads/e1/v1/j0.mp4": b"video"}  # there, a preview is deleted after 30 days
    assert (quick[0]["type"], quick[0]["music"], quick[0]["words"]) == ("reel", None, ("--preview",))
    assert not folder.exists()
    assert job["summary"]["files"] == [
        {
            "id": "m0",
            "name": "VID 1.mp4",
            "kind": "clip",
            "result": "kept",
            "code": "good",
            "reason": job["summary"]["files"][0]["reason"],
        }
    ]


def test_a_final_video_is_kept_apart_from_what_is_deleted_after_30_days(jobs, storage, folder, no_filters):
    jobs.add(REEL, [("VID 1.mp4", "demo-clip-upright.mp4")])
    assert worker.work_on_next(jobs, storage, folder)
    assert list(storage.uploads) == ["videos/e1/v1/j0.mp4"]


def test_the_website_gets_the_details_and_a_small_picture(jobs, storage, folder, monkeypatch):
    def make(*words):
        shutil.copy(DEMO / "demo-clip-sideways.mp4", words[4])

    monkeypatch.setattr(worker, "make_video", make)
    job = jobs.add(REEL, [("VID 1.mp4", "demo-clip-upright.mp4")])
    assert worker.work_on_next(jobs, storage, folder)
    video, picture = storage.uploads.values()
    assert list(storage.uploads) == [job["result_key"], job["thumbnail_key"]]
    assert job["thumbnail_key"] == "videos/e1/v1/j0-small.jpg"
    assert picture.startswith(b"\xff\xd8")  # a JPG
    assert job["size_bytes"] == len(video)
    assert (job["width"], job["height"]) == (1920, 1080)
    assert 5 < job["duration_seconds"] < 60


def test_the_edits_of_a_clip_reach_the_video_maker(jobs, storage, folder, monkeypatch):
    seen = []
    monkeypatch.setattr(worker, "make_video", lambda *words: (seen.append(words[7]), words[4].write_bytes(b"video")))
    jobs.add(
        YOUTUBE, [("a.mp4", "demo-clip-upright.mp4"), ("b.mp4", "demo-clip-upright.mp4"), ("c.jpg", "demo-art.jpg")]
    )
    jobs.media[0] |= {"trim_start": 2.5, "trim_end": 7, "is_muted": True}
    jobs.media[1] |= {"trim_start": None, "trim_end": None, "is_muted": False}
    assert worker.work_on_next(jobs, storage, folder)
    assert list(seen[0].values()) == [Edit(2.5, 7, True), Edit(0, None, False)]  # photos have no edits


def test_photos_are_shown_in_the_order_of_their_names(jobs, storage, folder):
    names = [("IMG_20.jpg", "demo-art.jpg"), ("IMG_3.jpg", "demo-kites.jpg"), ("IMG_3.jpg", "demo-iphone.heic")]
    jobs.add(YOUTUBE, names)
    files = worker_download(jobs, storage, folder)
    assert [one["storage_key"] for one in files.values()] == ["demo-kites.jpg", "demo-iphone.heic", "demo-art.jpg"]
    assert [file.name for file in files] == ["001.jpg", "002.heic", "003.jpg"]


def worker_download(jobs, storage, folder):
    folder.mkdir()
    return worker.download(jobs.media, storage, folder / "media")


def test_the_summary_uses_the_names_from_the_phone(jobs, storage, folder):
    names = [("Kites é.jpg", "demo-kites.jpg"), ("b.jpg", "demo-problem-duplicate.jpg"), ("c.jpg", "demo-kites.jpg")]
    job = jobs.add(YOUTUBE, names)
    worker.work_on_next(jobs, storage, folder)
    reasons = [item["reason"] for item in job["summary"]["files"] if item["code"] == "duplicate"]
    assert reasons
    assert not any("00" in reason for reason in reasons)
    assert job["summary"]["kept"] + job["summary"]["removed"] == 3


def test_a_blurry_reel_fails_with_a_reason_and_a_summary(jobs, storage, folder):
    job = jobs.add(YOUTUBE, [("dark.jpg", "demo-problem-blurry.jpg")])
    worker.work_on_next(jobs, storage, folder)
    assert job["status"] == "failed"
    assert "dark.jpg" in job["error"]
    assert job["summary"]["removed"] == 1
    assert not storage.uploads and not folder.exists()


@pytest.mark.parametrize(
    ("media", "music", "message"),
    [
        ([], "none", "no photos or clips"),
        ([("a.mp4", "demo-clip-upright.mp4")], "unknown", "doesn't have the music"),
        ([("old.mp4", "deleted.mp4")], "none", "1 of 1 files are no longer in the storage: old.mp4"),
    ],
)
def test_a_job_that_cannot_work_fails_with_a_reason(jobs, storage, folder, media, music, message):
    job = jobs.add(REEL, media, music=music)
    assert worker.work_on_next(jobs, storage, folder)
    assert job["status"] == "failed" and message in job["error"]
    assert job["summary"] is None and not folder.exists()


def test_an_unexpected_error_does_not_stop_the_worker(jobs, storage, folder, no_filters, monkeypatch):
    first = jobs.add(REEL, [("a.mp4", "demo-clip-upright.mp4")])
    second = jobs.add(REEL, [("a.mp4", "demo-clip-upright.mp4")])
    real, calls = worker.make_video, []

    def break_once(*words):
        calls.append(words)
        if len(calls) == 1:
            raise MemoryError
        real(*words)

    monkeypatch.setattr(worker, "make_video", break_once)
    while worker.work_on_next(jobs, storage, folder):
        pass
    assert (first["status"], second["status"]) == ("failed", "done")
    assert "unexpected" in first["error"]


def test_a_refused_upload_fails_the_job(jobs, storage, folder, no_filters, monkeypatch):
    def refuse(file, key):
        raise ServiceProblem("The storage refused the render laptop: cap exceeded")

    monkeypatch.setattr(storage, "upload", refuse)
    job = jobs.add(REEL, [("a.mp4", "demo-clip-upright.mp4")])
    worker.work_on_next(jobs, storage, folder)
    assert job["status"] == "failed" and "cap exceeded" in job["error"]
    assert job["summary"]["kept"] == 1


def test_the_worker_waits_for_the_internet(capsys):
    answers = [NoConnection("Offline."), NoConnection("Offline."), "done"]

    def ask():
        answer = answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer

    assert worker.patiently(ask) == "done"
    assert capsys.readouterr().out.count("Offline.") == 1


def test_a_stopped_video_goes_back_into_the_queue(jobs, storage, folder, monkeypatch):
    def stop(*words):
        raise KeyboardInterrupt

    monkeypatch.setattr(worker, "make_video", stop)
    job = jobs.add(REEL, [("a.mp4", "demo-clip-upright.mp4")])
    with pytest.raises(KeyboardInterrupt):
        worker.work_on_next(jobs, storage, folder)
    assert (job["status"], job["attempts"]) == ("queued", 0) and not folder.exists()


def test_a_video_that_is_always_cut_off_does_not_block_the_next_one(jobs, storage, folder, no_filters):
    broken = jobs.add(REEL, [("a.mp4", "demo-clip-upright.mp4")])
    good = jobs.add(REEL, [("a.mp4", "demo-clip-upright.mp4")])
    broken["attempts"] = worker.MOST_ATTEMPTS
    good["attempts"] = worker.MOST_ATTEMPTS - 1
    while worker.work_on_next(jobs, storage, folder):
        pass
    assert broken["status"] == "failed" and "cut off 3 times" in broken["error"]
    assert (good["status"], good["attempts"]) == ("done", worker.MOST_ATTEMPTS)


def test_the_laptop_shows_that_it_is_online_every_minute(monkeypatch, capsys):
    """It goes on after a lost connection, and says that only once."""
    answers = [None, NoConnection("Offline."), NoConnection("Offline."), None]
    waits = []

    class Online:
        def show_online(self):
            answer = answers.pop(0)
            if answer:
                raise answer

    def sleep(seconds):
        waits.append(seconds)
        if not answers:
            raise InterruptedError  # ends the endless loop

    monkeypatch.setattr(worker.time, "sleep", sleep)
    with pytest.raises(InterruptedError):
        worker.keep_online(Online())
    assert waits == [60] * 4
    assert capsys.readouterr().out.count("Offline.") == 1


def test_the_video_of_a_deleted_event_is_not_kept(jobs, storage, folder, monkeypatch):
    monkeypatch.setattr(worker, "make_video", lambda *words: (words[4].write_bytes(b"video"), jobs.rows.clear()))
    jobs.add(REEL, [("a.mp4", "demo-clip-upright.mp4")])
    worker.work_on_next(jobs, storage, folder)
    assert storage.uploads == {}


def test_the_log_has_everything_and_does_not_grow_forever(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(log, "LOG", tmp_path / "logs" / "worker.log")
    monkeypatch.setattr(log, "FULL", 1000)
    monkeypatch.setattr(log.sys, "stdout", sys.stdout)  # both are put back after the test
    monkeypatch.setattr(log.sys, "stderr", sys.stderr)
    log.keep_log()
    try:
        print("First é", end="")
        print(" line\n\nA problem", file=sys.stderr)
        print(" line")
        assert log.LOG.read_text(encoding="utf-8").splitlines() == [" line", "A problem", "First é line"]
        for number in range(1000):
            print(f"Line {number}")
        files = list(log.LOG.parent.iterdir())
        assert len(files) == 1 + log.OLD_FILES and all(file.stat().st_size <= 1000 for file in files)
        assert log.LOG.read_text(encoding="utf-8").endswith("Line 999\n")
    finally:
        for file in log.logging.getLogger("worker").handlers[:]:
            file.close()
            log.logging.getLogger("worker").removeHandler(file)
    assert "First é" in capsys.readouterr().out


def test_nothing_to_do(jobs, storage, folder):
    assert not worker.work_on_next(jobs, storage, folder)
    assert not folder.exists()


def test_missing_settings_are_named(monkeypatch):
    monkeypatch.setattr(worker, "dotenv_values", lambda file: {"SUPABASE_URL": "https://example.com"})
    with pytest.raises(ServiceProblem, match="SUPABASE_SECRET_KEY, S3_ENDPOINT"):
        worker.read_settings()


def test_the_laptop_stays_awake_only_while_a_video_is_made(jobs, storage, folder, monkeypatch):
    """Windows gives back the old state with every change."""
    needed = awake.STAY | awake.SYSTEM_NEEDED
    seen = []

    def make(*words):
        seen.append(awake.set_state(needed))
        raise MemoryError  # It must also end after an error

    monkeypatch.setattr(worker, "make_video", make)
    before = awake.set_state(awake.STAY)
    jobs.add(REEL, [("a.mp4", "demo-clip-upright.mp4")])
    worker.work_on_next(jobs, storage, folder)
    assert seen == [needed]
    assert awake.set_state(awake.STAY) == awake.STAY
    awake.set_state(before)


def test_the_stop_icon_presses_ctrl_c(tmp_path, monkeypatch):
    stop, pressed, waits = tmp_path / "stop-worker", [], []

    def sleep(seconds):
        waits.append(seconds)
        if len(waits) == 3:
            stop.touch()

    monkeypatch.setattr(worker, "STOP_FILE", stop)
    monkeypatch.setattr(worker.time, "sleep", sleep)
    monkeypatch.setattr(worker.os, "kill", lambda *words: pressed.append(words))
    worker.watch_for_stop()
    assert waits == [1] * 3 and pressed == [(0, worker.signal.CTRL_C_EVENT)]
    assert not stop.exists()


def test_website_and_laptop_offer_the_same_music():
    """They are kept in two places, because the frontend and the backend don't share files."""
    website = pipeline.BACKEND.parent / "frontend"
    rules = (website / "src" / "lib" / "render-rules.ts").read_text(encoding="utf-8")
    names = rules.split("MUSIC_NAMES = {")[1].split("};")[0]
    offered = re.findall(r'^  "?([a-z-]+)"?: ', names, re.MULTILINE)
    assert offered == list(pipeline.MUSIC)
    for name, track in pipeline.MUSIC.items():
        assert name == "none" or (Path(track["file"]).exists() and (website / f"public/music/{name}.mp3").exists())
