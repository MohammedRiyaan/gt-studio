"""Tests for who can read and change what in the database.

They use the real Supabase database, because only that one has Supabase's own roles and rights.
Everything happens inside one transaction that is never saved: the test people and events are gone afterwards,
and real data is not changed.
"""

import uuid

import psycopg
import pytest
from psycopg.errors import CheckViolation, ForeignKeyViolation, InsufficientPrivilege, RaiseException, UniqueViolation

from make_admin import make_admin
from make_demo import make_demo
from migrate import DatabaseProblem, connect

EVENT_TABLES = ["events", "media", "videos", "video_media", "jobs"]  # an event and everything that belongs to it
ALL_TABLES = ["accounts", *EVENT_TABLES, "worker_status", "health", "downloads"]

# A harmless change for each table, to test who may change it
CHANGE = {
    "accounts": "role = 'admin'",
    "events": "name = 'Changed'",
    "media": "file_name = 'changed.jpg'",
    "videos": "title = 'Changed'",
    "video_media": "is_removed = true",
    "jobs": "status = 'failed'",
    "worker_status": "last_seen_at = now()",
    "health": "status = 'changed'",
    "downloads": "bytes = 2",
}


class World:
    """The test people and events, and a way to become one of the people."""

    def __init__(self, connection: psycopg.Connection):
        self.db = connection
        self.people = {name: uuid.uuid4() for name in ("admin", "demo", "stranger")}
        for name, person in self.people.items():
            self.db.execute("insert into auth.users (id, email) values (%s, %s)", (person, f"{person}@example.com"))
            if name != "stranger":  # a stranger can log in, but was never given an account
                self.db.execute("insert into public.accounts (user_id, role) values (%s, %s)", (person, name))
        self.private_event = self.add_event(is_demo=False)
        self.demo_event = self.add_event(is_demo=True)

    def add_event(self, is_demo: bool) -> dict[str, uuid.UUID]:
        """An event with one clip, one reel made from it, and one job."""
        ids = {name: uuid.uuid4() for name in ("event", "media", "video", "job")}
        ids["is_demo"] = is_demo
        for table in EVENT_TABLES:
            self.db.execute(self.insert(table), ids)
        return ids

    @staticmethod
    def insert(table: str) -> str:
        columns = {
            "events": "(id, name, event_date, is_demo) values (%(event)s, 'Test', '2026-12-20', %(is_demo)s)",
            "media": "(id, event_id, kind, file_name, file_type, size_bytes, storage_key) "
            "values (%(media)s, %(event)s, 'clip', 'a.mp4', 'video/mp4', 1, 'test/' || %(media)s)",
            "videos": "(id, event_id, type, title) values (%(video)s, %(event)s, 'reel', 'Test')",
            "video_media": "(video_id, media_id, event_id) values (%(video)s, %(media)s, %(event)s)",
            "jobs": "(id, video_id, quality, music) values (%(job)s, %(video)s, 'final', 'none')",
        }
        return f"insert into public.{table} {columns[table]}"

    def become(self, name: str) -> None:
        """From now on the database treats us like this visitor, in the same way as Supabase's API does."""
        self.db.execute("reset role")
        role = {"signed-out": "anon", "laptop": "service_role"}.get(name, "authenticated")
        claims = f'{{"sub": "{self.people[name]}", "role": "{role}"}}' if name in self.people else ""
        self.db.execute("select set_config('request.jwt.claims', %s, true)", (claims,))
        self.db.execute(f"set local role {role}")

    def is_refused(self, sql: str, values: dict | None = None) -> bool:
        """True if the visitor has no right to do this."""
        try:
            with self.db.transaction(force_rollback=True):
                self.db.execute(sql, values)
        except InsufficientPrivilege:
            return True
        return False

    def visible(self, table: str, event: dict) -> int:
        """How many rows of this event the visitor can see. Each test event has exactly one in every table."""
        column, value = {
            "events": ("id", "event"),
            "media": ("id", "media"),
            "videos": ("id", "video"),
            "video_media": ("video_id", "video"),
            "jobs": ("id", "job"),
        }[table]
        found = self.db.execute(f"select count(*) from public.{table} where {column} = %s", (event[value],))
        return found.fetchone()[0]


@pytest.fixture(scope="module")
def shared_world():
    try:
        connection = connect()
    except DatabaseProblem as problem:
        pytest.skip(str(problem))
    try:
        yield World(connection)
    finally:
        connection.rollback()  # nothing is ever saved
        connection.close()


@pytest.fixture
def world(shared_world):
    """The same people and events for every test, without the changes of the test before."""
    with shared_world.db.transaction(force_rollback=True):
        yield shared_world


# ---------- The locks themselves ----------


def test_every_table_has_row_level_security(world):
    tables = dict(
        world.db.execute(
            "select relname, relrowsecurity from pg_class "
            "where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')"
        ).fetchall()
    )
    assert tables == dict.fromkeys(ALL_TABLES, True)


def test_nobody_has_more_rights_than_planned(world):
    rows = world.db.execute(
        "select grantee::regrole::text, relname::text, string_agg(privilege_type, ' ' order by privilege_type) "
        "from pg_class, aclexplode(relacl) where relnamespace = 'public'::regnamespace "
        "and grantee <> relowner group by 1, 2"
    ).fetchall()
    visitors = ("anon", "authenticated", "service_role", "-")  # "-" means everybody
    rights = {(role, table): kinds for role, table, kinds in rows if role in visitors}

    everything = "DELETE INSERT SELECT UPDATE"
    assert rights == {
        ("anon", "health"): "SELECT",
        ("authenticated", "health"): "SELECT",
        ("authenticated", "accounts"): "SELECT",
        ("authenticated", "worker_status"): "SELECT",
        ("authenticated", "downloads"): "INSERT SELECT",
        **{("authenticated", table): everything for table in EVENT_TABLES},
        ("service_role", "health"): "SELECT",
        **{("service_role", table): "SELECT" for table in ("events", "media", "videos", "video_media")},
        ("service_role", "jobs"): "SELECT UPDATE",
        ("service_role", "worker_status"): "SELECT UPDATE",
    }


def test_a_table_added_later_starts_closed(world):
    world.db.execute("create table public.added_later (id int)")
    for visitor in ("signed-out", "admin", "laptop"):
        world.become(visitor)
        assert world.is_refused("select * from public.added_later")
        assert world.is_refused("truncate public.added_later")


def test_only_one_function_can_be_called_from_the_internet(world):
    """The one that gives the login page its two totals."""
    callable_functions = world.db.execute(
        "select proname, role from pg_proc, unnest(array['anon', 'authenticated', 'service_role']) as role "
        "where pronamespace = 'public'::regnamespace and has_function_privilege(role, pg_proc.oid, 'execute')"
    ).fetchall()
    assert sorted(callable_functions) == [("count_made_videos", "anon"), ("count_made_videos", "authenticated")]


def test_live_messages_are_only_about_renders(world):
    """Supabase sends changes of these tables to open pages. The rules decide who gets them."""
    tables = world.db.execute("select tablename from pg_publication_tables where pubname = 'supabase_realtime'")
    assert tables.fetchall() == [("jobs",)]


# ---------- Signed-out visitor ----------


def test_signed_out_can_read_health(world):
    world.become("signed-out")
    assert world.db.execute("select status from public.health").fetchall() == [("ok",)]


def test_signed_out_can_read_how_many_videos_were_made(world):
    def count():
        world.become("signed-out")
        totals = world.db.execute("select * from public.count_made_videos()").fetchone()
        world.db.execute("reset role")
        return totals

    def finish(event, quality):
        update = "update public.jobs set status = 'done', quality = %s where id = %s"
        world.db.execute(update, (quality, event["job"]))

    reels, youtube_videos = count()  # The database may hold real videos by now
    finish(world.demo_event, "final")
    finish(world.private_event, "preview")
    assert count() == (reels, youtube_videos)
    finish(world.private_event, "final")
    assert count() == (reels + 1, youtube_videos)


@pytest.mark.parametrize("table", ALL_TABLES)
def test_signed_out_can_do_nothing_else(world, table):
    world.become("signed-out")
    if table != "health":
        assert world.is_refused(f"select * from public.{table}")
    assert world.is_refused(f"update public.{table} set {CHANGE[table]}")
    assert world.is_refused(f"delete from public.{table}")
    if table in EVENT_TABLES:
        assert world.is_refused(world.insert(table), world.private_event)


# ---------- Admin ----------


@pytest.mark.parametrize("table", EVENT_TABLES)
def test_admin_can_see_change_and_delete(world, table):
    world.become("admin")
    for event in (world.private_event, world.demo_event):
        assert world.visible(table, event) == 1
    # Only the test rows: the database may hold real events by now
    column = {"events": "id", "jobs": "video_id"}.get(table, "event_id")
    row = world.private_event["video" if table == "jobs" else "event"]
    assert world.db.execute(f"update public.{table} set {CHANGE[table]} where {column} = %s", (row,)).rowcount == 1
    assert world.db.execute(f"delete from public.{table} where {column} = %s", (row,)).rowcount == 1


def test_admin_can_add_an_event_with_everything(world):
    world.become("admin")
    event = world.add_event(is_demo=False)
    assert [world.visible(table, event) for table in EVENT_TABLES] == [1] * 5


def test_admin_can_see_the_render_laptop(world):
    world.become("admin")
    assert world.db.execute("select count(*) from public.worker_status").fetchone() == (1,)


def test_only_the_admin_can_count_downloads(world):
    add = "insert into public.downloads (bytes) values (189000000)"
    count = "select count(*) from public.downloads where bytes = 189000000 and created_at = now()"
    world.become("admin")
    world.db.execute(add)
    assert world.db.execute(count).fetchone() == (1,)
    assert world.is_refused("delete from public.downloads")
    for person in ("demo", "stranger"):
        world.become(person)
        assert world.is_refused(add)
        assert world.db.execute(count).fetchone() == (0,)


# ---------- Demo account ----------


@pytest.mark.parametrize("table", EVENT_TABLES)
def test_demo_sees_only_demo_data(world, table):
    world.become("demo")
    assert world.visible(table, world.demo_event) == 1
    assert world.visible(table, world.private_event) == 0


def test_demo_sees_no_real_event_at_all(world):
    world.become("demo")
    assert world.db.execute("select count(*) from public.events where not is_demo").fetchone() == (0,)
    assert world.db.execute("select count(*) from public.worker_status").fetchone() == (0,)


@pytest.mark.parametrize("person", ["demo", "stranger"])
@pytest.mark.parametrize("table", EVENT_TABLES)
def test_only_the_admin_can_change_anything(world, person, table):
    new = {name: uuid.uuid4() for name in ("event", "media", "video", "job")} | {"is_demo": True}
    if table != "events":  # try to add something to the demo event, which the demo account can see
        new["event"] = world.demo_event["event"]
    if table in ("video_media", "jobs"):
        new["video"], new["media"] = world.demo_event["video"], world.demo_event["media"]
    if table == "video_media":
        world.db.execute("delete from public.video_media where video_id = %s", (new["video"],))

    world.become(person)
    assert world.is_refused(world.insert(table), new)
    if table != "video_media":
        # Changing and deleting gives no error, but reaches no row
        assert world.db.execute(f"update public.{table} set {CHANGE[table]}").rowcount == 0
        assert world.db.execute(f"delete from public.{table}").rowcount == 0


@pytest.mark.parametrize("person", ["demo", "stranger"])
def test_video_media_cannot_be_changed(world, person):
    world.become(person)
    assert world.db.execute("update public.video_media set is_removed = true").rowcount == 0
    assert world.db.execute("delete from public.video_media").rowcount == 0


@pytest.mark.parametrize("change", ["encrypted_password = 'new'", "email_change = 'x@example.com'"])
def test_a_visitor_cannot_take_over_the_demo_login(world, change):
    """Supabase's login service lets people change their own login. It does so in this table."""

    def update(person, what):
        world.db.execute(f"update auth.users set {what} where id = %s", (world.people[person],))

    update("admin", change)
    update("demo", "last_sign_in_at = now()")  # logging in still works
    with pytest.raises(RaiseException, match="demo login"):
        update("demo", change)


def test_make_demo_never_takes_the_admins_access_away(world):
    def role(person):
        found = world.db.execute("select role from public.accounts where user_id = %s", (world.people[person],))
        return found.fetchone()

    with pytest.raises(DatabaseProblem, match="admin"):
        make_demo(world.db, f"{world.people['admin']}@example.com")
    make_demo(world.db, f"{world.people['stranger']}@example.com")
    assert (role("admin"), role("stranger"), role("demo")) == (("admin",), ("demo",), None)  # only one demo login


# ---------- Logged in, but without an account ----------


@pytest.mark.parametrize("table", ["accounts", *EVENT_TABLES, "worker_status"])
def test_stranger_sees_nothing(world, table):
    world.become("stranger")
    assert world.db.execute(f"select count(*) from public.{table}").fetchone() == (0,)


# ---------- Accounts ----------


@pytest.mark.parametrize("person", ["admin", "demo", "stranger"])
def test_nobody_can_change_accounts_on_the_website(world, person):
    world.become(person)
    assert world.is_refused("update public.accounts set role = 'admin'")
    assert world.is_refused("delete from public.accounts")
    assert world.is_refused(
        "insert into public.accounts (user_id, role) values (%(me)s, 'admin')", {"me": world.people[person]}
    )


@pytest.mark.parametrize("person", ["admin", "demo"])
def test_people_see_only_their_own_account(world, person):
    world.become(person)
    assert world.db.execute("select user_id, role from public.accounts").fetchall() == [(world.people[person], person)]


def test_make_admin_gives_access_to_one_person_only(world):
    make_admin(world.db, f"{world.people['stranger']}@EXAMPLE.com")
    assert world.db.execute("select user_id from public.accounts where role = 'admin'").fetchall() == [
        (world.people["stranger"],)
    ]
    world.become("stranger")
    assert world.visible("events", world.private_event) == 1
    world.become("admin")  # the admin before
    assert world.visible("events", world.private_event) == 0


def test_make_admin_needs_an_existing_login(world):
    with pytest.raises(DatabaseProblem, match="no login"):
        make_admin(world.db, "nobody-has-this@example.com")


# ---------- Render laptop ----------


def test_laptop_can_read_media_and_report_back(world):
    world.become("laptop")
    assert [world.visible(table, world.private_event) for table in EVENT_TABLES] == [1] * 5
    job = world.private_event["job"]
    assert world.db.execute("update public.jobs set status = 'done' where id = %s", (job,)).rowcount == 1
    assert world.db.execute("update public.worker_status set last_seen_at = now()").rowcount == 1


def test_laptop_cannot_add_delete_or_see_accounts(world):
    world.become("laptop")
    assert world.is_refused("select * from public.accounts")
    for table in ALL_TABLES:
        assert world.is_refused(f"delete from public.{table}")
    assert world.is_refused("update public.events set name = 'Changed'")


# ---------- Mistakes the tables themselves refuse ----------


def test_a_video_cannot_use_media_of_another_event(world):
    mixed = world.private_event | {"media": world.demo_event["media"]}
    with pytest.raises(ForeignKeyViolation):
        world.db.execute(world.insert("video_media"), mixed)


@pytest.mark.parametrize("name", ["", "   ", "x" * 61])
def test_an_event_needs_a_sensible_name(world, name):
    with pytest.raises(CheckViolation):
        world.db.execute("insert into public.events (name, event_date) values (%s, '2026-12-20')", (name,))


def test_a_video_is_rendered_only_once_at_a_time(world):
    again = world.private_event | {"job": uuid.uuid4()}
    with world.db.transaction(force_rollback=True), pytest.raises(UniqueViolation):
        world.db.execute(world.insert("jobs"), again)
    world.db.execute("update public.jobs set status = 'done' where id = %s", (world.private_event["job"],))
    world.db.execute(world.insert("jobs"), again)


@pytest.mark.parametrize(
    ("status", "quality", "is_fine"),
    [("done", "final", True), ("done", "preview", False), ("rendering", "final", False), ("failed", "final", False)],
)
def test_only_a_finished_final_video_can_be_approved(world, status, quality, is_fine):
    world.become("admin")
    job = world.private_event["job"]
    world.db.execute("update public.jobs set status = %s, quality = %s where id = %s", (status, quality, job))
    approve = "update public.jobs set approved_at = now() where id = %s"
    if is_fine:
        assert world.db.execute(approve, (job,)).rowcount == 1
    else:
        with pytest.raises(CheckViolation):
            world.db.execute(approve, (job,))


def test_deleting_an_event_deletes_what_belongs_to_it(world):
    world.db.execute("delete from public.events where id = %s", (world.private_event["event"],))
    assert [world.visible(table, world.private_event) for table in EVENT_TABLES] == [0] * 5
    assert [world.visible(table, world.demo_event) for table in EVENT_TABLES] == [1] * 5


def test_deleting_a_video_keeps_its_event(world):
    world.become("admin")
    event = world.private_event
    # Like deleteVideo() on the website: the photos and clips first, then the video
    world.db.execute("delete from public.media where storage_key like %s", (f"test/{event['media']}%",))
    world.db.execute("delete from public.videos where id = %s", (event["video"],))
    assert [world.visible(table, event) for table in EVENT_TABLES] == [1, 0, 0, 0, 0]
    assert [world.visible(table, world.demo_event) for table in EVENT_TABLES] == [1] * 5


@pytest.mark.parametrize(
    ("start", "end", "is_fine"),
    [
        *[(None, None, True), (0, 3, True), (2.5, 9, True)],
        *[(None, 5, False), (5, None, False), (4, 6, False), (-1, 5, False)],
    ],
)
def test_a_clip_can_only_be_cut_to_a_real_part(world, start, end, is_fine):
    world.become("admin")
    cut = "update public.video_media set trim_start = %s, trim_end = %s where media_id = %s"
    words = (start, end, world.private_event["media"])
    if is_fine:
        assert world.db.execute(cut, words).rowcount == 1
    else:
        with pytest.raises(CheckViolation):
            world.db.execute(cut, words)
