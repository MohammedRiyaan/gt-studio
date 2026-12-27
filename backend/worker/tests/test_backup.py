"""Tests for the backup. They use the real database, but never save anything there (like database/tests/)."""

import uuid

import pytest

import backup

EVENT, VIDEO, PHOTO, JOB = (str(uuid.uuid4()) for _ in range(4))


@pytest.fixture
def database():
    try:
        connection = backup.connect()
    except backup.BackupProblem as problem:
        pytest.skip(str(problem))
    yield connection
    connection.rollback()
    connection.close()


@pytest.fixture
def with_event(database):
    """A test event with a photo, a video and a render that was going on."""
    for command in [
        f"insert into public.events (id, name, event_date) values ('{EVENT}', 'Été \"test\" 🎉', '2026-12-20')",
        "insert into public.media (id, event_id, kind, file_name, file_type, size_bytes, storage_key, status) "
        f"values ('{PHOTO}', '{EVENT}', 'photo', 'a.jpg', 'image/jpeg', 5, '{PHOTO}', 'ready')",
        f"insert into public.videos (id, event_id, type, title) values ('{VIDEO}', '{EVENT}', 'youtube', 'Test')",
        f"insert into public.video_media (video_id, media_id, event_id) values ('{VIDEO}', '{PHOTO}', '{EVENT}')",
        "insert into public.jobs (id, video_id, quality, music, status, summary) "
        f"values ('{JOB}', '{VIDEO}', 'final', 'none', 'rendering', '{{\"kept\": 1}}')",
    ]:
        database.execute(command)
    return database


def test_a_deleted_event_comes_back(with_event, tmp_path, monkeypatch):
    monkeypatch.setattr(backup, "BACKUPS", tmp_path / "backups")
    before = backup.read_tables(with_event)
    file = backup.save(before)

    with_event.execute("delete from public.events where id = %s", (EVENT,))
    assert EVENT not in str(backup.read_tables(with_event))

    added = backup.put_back(with_event, backup.open_backup(file))
    assert [len(added[table]) for table in backup.TABLES] == [1] * 5  # only what was missing
    after = backup.read_tables(with_event)
    find = [next(row for row in rows["jobs"] if row["id"] == JOB) for rows in (before, after)]
    assert find[1] == find[0] | {"status": "queued"}  # the laptop no longer works on it
    for table in ["events", "media", "videos", "video_media"]:
        assert sorted(map(str, after[table])) == sorted(map(str, before[table]))


def test_what_exists_is_not_changed(with_event):
    saved = backup.read_tables(with_event)
    with_event.execute("update public.events set name = 'New name' where id = %s", (EVENT,))
    assert not any(backup.put_back(with_event, saved).values())
    name = with_event.execute("select name from public.events where id = %s", (EVENT,)).fetchone()[0]
    assert name == "New name"


def test_no_table_is_forgotten(database):
    found = database.execute("select tablename from pg_tables where schemaname = 'public'").fetchall()
    # Logins are made again by hand (database/README.md), and the other three only say what is going on right now.
    others = {"accounts", "worker_status", "health", "downloads"}
    assert {name for (name,) in found} == {*backup.TABLES, *others}


@pytest.mark.parametrize("text", ["", "{", "[]", '{"events": []}'])
def test_a_wrong_file_is_refused(tmp_path, text):
    file = tmp_path / "wrong.json"
    file.write_text(text)
    with pytest.raises(backup.BackupProblem):
        backup.open_backup(file)
    with pytest.raises(backup.BackupProblem):
        backup.open_backup(tmp_path / "missing.json")


def test_the_monthly_backup_is_made_once(tmp_path, monkeypatch):
    def connect():
        raise backup.BackupProblem("No internet")

    logs = []
    monkeypatch.setattr(backup, "BACKUPS", tmp_path)
    monkeypatch.setattr(backup, "connect", connect)
    monkeypatch.setattr(backup, "keep_log", logs.append)
    monkeypatch.setattr(backup.sys, "argv", ["backup.py", "--monthly"])
    (tmp_path / "2020-01-01-110000.json").touch()
    assert backup.main() == 1  # An old backup doesn't count, so it tries. The next day it tries again.
    (tmp_path / f"{backup.datetime.now():%Y-%m}-01-110000.json").touch()
    assert backup.main() == 0
    assert logs == ["backup"]
