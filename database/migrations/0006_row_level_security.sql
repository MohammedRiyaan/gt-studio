-- Lock 2: which rows a visitor may read and change. 0005_grants.sql explains the two locks and the visitors.

-- ---------- Switch it on ----------

-- Row Level Security without rules means: no rows for anybody.
alter table public.accounts enable row level security;
alter table public.events enable row level security;
alter table public.media enable row level security;
alter table public.videos enable row level security;
alter table public.video_media enable row level security;
alter table public.jobs enable row level security;
alter table public.worker_status enable row level security;
alter table public.health enable row level security;

-- ---------- Two questions for the rules ----------

-- The rules below ask these two questions. They are in their own schema, which can't be reached from the internet.
create schema private;
grant usage on schema private to authenticated;

create function private.is_admin() returns boolean
language sql stable set search_path = ''
as $$ select exists (select 1 from public.accounts where user_id = (select auth.uid()) and role = 'admin') $$;

create function private.is_demo() returns boolean
language sql stable set search_path = ''
as $$ select exists (select 1 from public.accounts where user_id = (select auth.uid()) and role = 'demo') $$;

grant execute on function private.is_admin(), private.is_demo() to authenticated;

-- ---------- The rules ----------

-- "(select ...)" around a question makes Postgres ask it once instead of again for every row.

create policy "Everybody can read health" on public.health
  for select to anon, authenticated using (true);

create policy "People can read their own account" on public.accounts
  for select to authenticated using (user_id = (select auth.uid()));

create policy "The admin can see the render laptop" on public.worker_status
  for select to authenticated using ((select private.is_admin()));

-- The admin can do everything with events and what belongs to them.
create policy "The admin can do everything" on public.events
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "The admin can do everything" on public.media
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "The admin can do everything" on public.videos
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "The admin can do everything" on public.video_media
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "The admin can do everything" on public.jobs
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- The demo account can only look (select), and only at demo events.
create policy "The demo account can look at demo events" on public.events
  for select to authenticated
  using (is_demo and (select private.is_demo()));
create policy "The demo account can look at demo events" on public.media
  for select to authenticated
  using ((select private.is_demo()) and event_id in (select id from public.events where is_demo));
create policy "The demo account can look at demo events" on public.videos
  for select to authenticated
  using ((select private.is_demo()) and event_id in (select id from public.events where is_demo));
create policy "The demo account can look at demo events" on public.video_media
  for select to authenticated
  using ((select private.is_demo()) and event_id in (select id from public.events where is_demo));
create policy "The demo account can look at demo events" on public.jobs
  for select to authenticated
  using ((select private.is_demo()) and video_id in (
    select videos.id from public.videos join public.events on events.id = videos.event_id where events.is_demo
  ));
