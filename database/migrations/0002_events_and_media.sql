-- School events, and the photos and clips uploaded for them.

create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60), -- the title in a video has the same limit
  event_date date not null,
  is_demo boolean not null default false, -- true: the read-only demo account can see this event
  created_at timestamptz not null default now()
);

-- One row per uploaded photo or clip. The file itself is in Backblaze B2.
create table public.media (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  kind text not null check (kind in ('photo', 'clip')),
  file_name text not null, -- the name it had on the phone
  file_type text not null, -- for example image/jpeg
  size_bytes bigint not null check (size_bytes > 0),
  duration_seconds numeric(6, 2) check (duration_seconds > 0), -- clips only
  storage_key text not null unique, -- where the file is in B2
  thumbnail_key text unique, -- where its small picture is in B2
  status text not null default 'uploading' check (status in ('uploading', 'ready')),
  created_at timestamptz not null default now(),
  check (kind = 'clip' or duration_seconds is null),
  unique (id, event_id) -- needed by video_media below
);
create index media_event_id_idx on public.media (event_id);
