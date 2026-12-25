-- The admin watches each finished video and approves it. Only then can it be downloaded.
-- Empty: not approved. Every new render is a new row, so it always has to be approved again.
-- A preview is only a rough picture for checking, so it can't be approved.
alter table public.jobs
  add column approved_at timestamptz,
  add constraint jobs_only_finished_videos_are_approved
    check (approved_at is null or (status = 'done' and quality = 'final'));
