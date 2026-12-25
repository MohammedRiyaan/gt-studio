-- The admin can delete the photos and clips of an approved video before the 30 days are over, to make room.
-- Their rows stay as "deleted", so the website can say what happened to them.
alter table public.media
  drop constraint media_status_check,
  add constraint media_status_check check (status in ('uploading', 'ready', 'deleted'));
