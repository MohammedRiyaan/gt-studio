"""Makes one person the admin of School Video Maker.

First create the login in Supabase: Authentication > Users > Add user. Then run this inside database/:

    .venv\\Scripts\\python make_admin.py name@example.com

There is only one admin. If somebody else was the admin before, they lose their access.
This is done here and not on the website, so nobody can make themselves the admin.
"""

import sys

import psycopg

from migrate import DatabaseProblem, connect


def make_admin(connection: psycopg.Connection, email: str) -> None:
    person = connection.execute("select id from auth.users where lower(email) = lower(%s)", (email.strip(),)).fetchone()
    if not person:
        raise DatabaseProblem(
            "There is no login with this email address. Create it in Supabase first: Authentication > Users > Add user."
        )
    with connection.transaction():  # both steps or none, so there is always an admin
        connection.execute("delete from public.accounts where role = 'admin' and user_id <> %s", person)
        connection.execute(
            "insert into public.accounts (user_id, role) values (%s, 'admin') "
            "on conflict (user_id) do update set role = 'admin'",
            person,
        )


def main() -> int:
    if len(sys.argv) != 2:
        print("Add the email address of the login:  python make_admin.py name@example.com", file=sys.stderr)
        return 1
    try:
        with connect() as connection:
            make_admin(connection, sys.argv[1])
    except (DatabaseProblem, psycopg.Error) as problem:
        print(problem, file=sys.stderr)
        return 1
    print("Done. This person is the admin now.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
