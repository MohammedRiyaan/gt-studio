-- The resolution of an uploaded clip, for the list of videos. The browser reads it from the file when uploading.
-- Empty for photos, for clips that were uploaded before this file, and if the clip doesn't tell it.
alter table public.media
  add column width integer check (width > 0),
  add column height integer check (height > 0);
