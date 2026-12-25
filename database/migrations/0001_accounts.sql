-- Who may use the app. A person who can log in but has no row here sees nothing.
-- The website can't change this table, so nobody can make themselves an admin.
create table public.accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('admin', 'demo')), -- demo: may only look, and only at demo events
  created_at timestamptz not null default now()
);
