-- What the list of videos shows about a finished video. The render laptop measures it after each render.
-- Empty for videos that were made before this file.
alter table public.jobs
  add column duration_seconds numeric(6, 2) check (duration_seconds > 0),
  add column width integer check (width > 0),
  add column height integer check (height > 0),
  add column size_bytes bigint check (size_bytes > 0),
  add column thumbnail_key text unique; -- where its small picture is in B2

-- The simple edits of a clip. They belong to one video, and the uploaded file itself is never changed.
alter table public.video_media
  add column trim_start numeric(5, 2), -- seconds. Both are empty: the whole clip is used
  add column trim_end numeric(5, 2),
  add column is_muted boolean not null default false, -- true: the clip's own sound is not used
  add constraint video_media_trim_is_possible check (
    (trim_start is null) = (trim_end is null)
    -- 3 seconds is the shortest clip that the render laptop can use (clips.py)
    and (trim_start is null or (trim_start >= 0 and trim_end - trim_start >= 3))
  );
