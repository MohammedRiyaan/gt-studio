"""Tests for the demo event. They use the real database, but never save anything there (like test_backup.py)."""

import pytest

import backup
import demo_event


class FakeStorage:
    def __init__(self):
        self.keys = []

    def upload(self, file, key):
        assert file.stat().st_size > 0
        self.keys.append(key)


@pytest.fixture
def database():
    try:
        connection = backup.connect()
    except backup.BackupProblem as problem:
        pytest.skip(str(problem))
    yield connection
    connection.rollback()
    connection.close()


def test_the_demo_event_is_complete_and_stays(database):
    # Without this, a real demo event would be counted too. It isn't saved either.
    database.execute("delete from public.events where is_demo")
    storage = FakeStorage()
    demo_event.make_event(database, storage)

    videos = database.execute(
        "select videos.id, type, count(*), min(media.created_at) > now() + interval '10 years', bool_and(is_demo) "
        "from public.videos join public.events on events.id = event_id "
        "join public.video_media on video_id = videos.id join public.media on media.id = media_id "
        "where is_demo group by 1, 2 order by 3"
    ).fetchall()
    assert [row[1:] for row in videos] == [("reel", 1, True, True), ("youtube", 15, True, True)]
    waiting = database.execute(
        "select count(*) from public.jobs where status = 'queued' and video_id = any(%s)", ([row[0] for row in videos],)
    )
    assert waiting.fetchone() == (2,)
    # Each file with its small picture, and nothing in the folder that is deleted after 30 days
    assert len(storage.keys) == 32
    assert all(key.startswith("videos/") for key in storage.keys)
