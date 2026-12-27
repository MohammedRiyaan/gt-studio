"""Makes one login the demo account: it can look at demo events, and can't change anything.

First create the login in Supabase: Authentication > Users > Add user. Then run this inside database/:

    .venv\\Scripts\\python make_demo.py demo@example.com

There is only one demo account. If there was another one before, it loses its access.
"""

import sys

import psycopg

from migrate import DatabaseProblem, connect


def make_demo(connection: psycopg.Connection, email: str) -> None:
    person = connection.execute(
        "select users.id, accounts.role from auth.users left join public.accounts on user_id = users.id "
        "where lower(email) = lower(%s)",
        (email.strip(),),
    ).fetchone()
    if not person:
        raise DatabaseProblem(
            "There is no login with this email address. Create it in Supabase first: Authentication > Users > Add user."
        )
    user_id, role = person
    if role == "admin":
        raise DatabaseProblem("This is the admin's login. Create another one for the demo, with another email address.")
    with connection.transaction():
        connection.execute("delete from public.accounts where role = 'demo' and user_id <> %s", (user_id,))
        connection.execute(
            "insert into public.accounts (user_id, role) values (%s, 'demo') on conflict (user_id) do nothing",
            (user_id,),
        )


def main() -> int:
    if len(sys.argv) != 2:
        print("Add the email address of the login:  python make_demo.py demo@example.com", file=sys.stderr)
        return 1
    try:
        with connect() as connection:
            make_demo(connection, sys.argv[1])
    except (DatabaseProblem, psycopg.Error) as problem:
        print(problem, file=sys.stderr)
        return 1
    print("Done. This login can look at the demo events now.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
