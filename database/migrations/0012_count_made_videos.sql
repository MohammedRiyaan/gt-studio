-- The two numbers on the login page: how many reels and YouTube videos were made.
-- Visitors who aren't logged in can't read any table with school data. This function reads it for them, and gives back
-- nothing but the two totals. Demo events, previews and unfinished videos don't count.
create function public.count_made_videos()
returns table (reels bigint, youtube_videos bigint)
language sql stable security definer set search_path = ''
as $$
  select count(*) filter (where videos.type = 'reel'), count(*) filter (where videos.type = 'youtube')
  from public.videos join public.events on events.id = videos.event_id
  where not events.is_demo and exists (
    select 1 from public.jobs
    where jobs.video_id = videos.id and jobs.status = 'done' and jobs.quality = 'final'
  );
$$;

revoke execute on function public.count_made_videos() from public;
grant execute on function public.count_made_videos() to anon, authenticated;
