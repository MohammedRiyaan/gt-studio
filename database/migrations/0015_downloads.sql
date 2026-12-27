-- What the admin watched and downloaded, for "Downloads today" on the Events page. The storage doesn't tell it.
-- One row each time a piece of a file was loaded. It holds only a size and a time, not which file it was.
create table public.downloads (
  id bigint generated always as identity primary key,
  bytes bigint not null check (bytes > 0),
  created_at timestamptz not null default now()
);
create index downloads_created_at_idx on public.downloads (created_at);

-- Only the admin adds rows and reads them. Nobody changes or deletes them on the website.
alter table public.downloads enable row level security;
grant select, insert on public.downloads to authenticated;
create policy "The admin can read downloads" on public.downloads
  for select to authenticated using ((select private.is_admin()));
create policy "The admin can add downloads" on public.downloads
  for insert to authenticated with check ((select private.is_admin()));
