"""Sets up the tables and access rules in the Supabase database.

Run this inside database/. It is safe to run again: files that already ran are skipped.

    .venv\\Scripts\\python migrate.py

The SQL files are in migrations/ and run in the order of their numbers. README.md explains how to add one.
The address of the database (SUPABASE_DB_URL) comes from database/.env.
"""

import os
import sys
from pathlib import Path

import psycopg
from dotenv import load_dotenv

HERE = Path(__file__).resolve().parent
MIGRATIONS = HERE / "migrations"


class DatabaseProblem(Exception):
    """Something the person at the keyboard can fix. The message says how."""


def connect() -> psycopg.Connection:
    load_dotenv(HERE / ".env")
    address = os.environ.get("SUPABASE_DB_URL", "").strip()
    if not address:
        raise DatabaseProblem("SUPABASE_DB_URL in database/.env is empty. Paste the database address there.")
    if "[" in address:
        raise DatabaseProblem(
            "SUPABASE_DB_URL in database/.env still has square brackets. Replace [YOUR-PASSWORD], with the brackets, "
            "by the database password."
        )
    try:
        # "require": the password and the data never travel unencrypted
        return psycopg.connect(address, sslmode="require", connect_timeout=15)
    except psycopg.OperationalError as error:
        raise DatabaseProblem(
            f"The database can't be reached: {str(error).strip()}\n"
            "Check SUPABASE_DB_URL in database/.env. It must be the address of the Session pooler with the right "
            "password, and special characters in the password must be percent-encoded."
        ) from error


def set_up(connection: psycopg.Connection) -> list[str]:
    """Runs the SQL files that haven't run yet, all or nothing. Gives back their names."""
    with connection.transaction():
        # Supabase's own tools keep their list in this same table, so the dashboard shows our files too.
        connection.execute("create schema if not exists supabase_migrations")
        connection.execute(
            "create table if not exists supabase_migrations.schema_migrations "
            "(version text primary key, statements text[], name text)"
        )
        done = {row[0] for row in connection.execute("select version from supabase_migrations.schema_migrations")}

        new_files = []
        for file in sorted(MIGRATIONS.glob("*.sql")):
            version, name = file.stem.split("_", 1)
            if version in done:
                continue
            sql = file.read_text(encoding="utf-8")
            connection.execute(sql)
            connection.execute(
                "insert into supabase_migrations.schema_migrations (version, statements, name) values (%s, %s, %s)",
                (version, [sql], name),
            )
            new_files.append(file.name)
    return new_files


def main() -> int:
    try:
        with connect() as connection:
            new_files = set_up(connection)
    except DatabaseProblem as problem:
        print(problem, file=sys.stderr)
        return 1
    except psycopg.Error as error:
        print(f"Nothing was changed, because the database refused a step:\n{error}", file=sys.stderr)
        return 1
    for name in new_files:
        print(f"Done: {name}")
    print("The database is up to date.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
