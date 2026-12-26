import "server-only";
import { createClient } from "./supabase/server";

export type MadeVideos = { reels: number; youtubeVideos: number };

/**
 * How many videos were made, for the login page. Visitors who aren't logged in can read nothing else: a function in the
 * database (0012_count_made_videos.sql) gives back only the two totals. Undefined if the database doesn't answer.
 */
export async function countMadeVideos(): Promise<MadeVideos | undefined> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("count_made_videos")
    .maybeSingle<{ reels: number; youtube_videos: number }>();
  if (error || !data) return;
  return { reels: data.reels, youtubeVideos: data.youtube_videos };
}
