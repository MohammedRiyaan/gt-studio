-- Who may read and change what. There are two locks, and a request must pass both:
--   1. Grants: may this kind of visitor use the table at all, and for what?
--   2. Row Level Security: which rows of it?
--
-- The kinds of visitors (Supabase's names):
--   anon            signed out
--   authenticated   logged in: the admin, the demo account, or somebody without a row in "accounts"
--   service_role    the render laptop, with the secret key. It skips lock 2, so lock 1 is kept tight.
--
-- This file is lock 1. Lock 2 is in 0006_row_level_security.sql.

-- ---------- Start with everything closed ----------

-- Supabase gives new tables a few rights by itself. One of them empties a whole table, and lock 2 doesn't stop it.
revoke all on all tables in schema public from anon, authenticated, service_role;

-- The same for everything that is added later.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated, service_role;
alter default privileges for role postgres revoke execute on functions from public;

-- ---------- Open only what is needed ----------

grant select on public.health to anon, authenticated, service_role;

grant select on public.accounts, public.worker_status to authenticated;
grant select, insert, update, delete
  on public.events, public.media, public.videos, public.video_media, public.jobs
  to authenticated;

-- The render laptop reads what it needs and reports back. It can't add or delete anything.
grant select on public.events, public.media, public.videos, public.video_media to service_role;
grant select, update on public.jobs, public.worker_status to service_role;
