-- What "Start render" needs besides the quality.

-- The track's short name, or 'none' for a video without music. The website offers the tracks (render-rules.ts) and the
-- render laptop has the files (pipeline.py), so a new track needs no change here.
alter table public.jobs add column music text not null;

-- A video can only wait or be rendered once at a time, even if "Start render" is tapped twice.
create unique index jobs_one_at_a_time_idx on public.jobs (video_id) where status in ('queued', 'rendering');
