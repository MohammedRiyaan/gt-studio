-- Two small tables that show whether everything is running.

-- The render laptop writes the time here every minute. Always exactly one row.
create table public.worker_status (
  id smallint primary key default 1 check (id = 1),
  last_seen_at timestamptz -- empty: the laptop has never been online
);
insert into public.worker_status default values;

-- The only table that everybody can read. It shows that the database is awake. Always exactly one row.
create table public.health (
  id smallint primary key default 1 check (id = 1),
  status text not null default 'ok'
);
insert into public.health default values;
