-- The videos of an event, the media in them, and the queue for the render laptop.

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  type text not null check (type in ('reel', 'youtube')),
  title text not null check (length(trim(title)) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (id, event_id) -- needed by video_media below
);
create index videos_event_id_idx on public.videos (event_id);

-- Which media belongs to which video. One clip can be in a reel and in a YouTube video without a second upload.
-- Both links include the event, so a video can never use media of another event.
create table public.video_media (
  video_id uuid not null,
  media_id uuid not null,
  event_id uuid not null,
  is_removed boolean not null default false, -- true: taken out on the review screen, and can be restored
  primary key (video_id, media_id),
  foreign key (video_id, event_id) references public.videos (id, event_id) on delete cascade,
  foreign key (media_id, event_id) references public.media (id, event_id) on delete cascade
);
create index video_media_video_id_event_id_idx on public.video_media (video_id, event_id);
create index video_media_media_id_event_id_idx on public.video_media (media_id, event_id);

-- One row each time "Start render" is pressed. The render laptop takes the oldest queued one.
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos (id) on delete cascade,
  quality text not null check (quality in ('preview', 'final')),
  status text not null default 'queued' check (status in ('queued', 'rendering', 'done', 'failed')),
  error text, -- why it failed, in plain words
  summary jsonb, -- what was kept and removed, and why
  result_key text unique, -- where the finished video is in B2
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index jobs_video_id_idx on public.jobs (video_id);
create index jobs_queue_idx on public.jobs (created_at) where status = 'queued';
