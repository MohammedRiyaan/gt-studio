-- What the live status and the recovery after a power cut need.

-- How often the render laptop has begun this render. A render that was cut off begins again, but not forever: if it is
-- the video itself that stops the laptop, all later ones would wait behind it. worker.py has the limit.
alter table public.jobs add column attempts smallint not null default 0;

-- Supabase tells the website about every change of a render, so the page changes without a reload.
-- The rules in 0006_row_level_security.sql also decide who is told.
alter publication supabase_realtime add table public.jobs;
