import "server-only";
import { notFound } from "next/navigation";
import { isId, type VideoType } from "./event-rules";
import { createClient } from "./supabase/server";
import { oldestUpload } from "./upload-age";

// Reads events from the database. Changing them is in event-actions.ts.
// Every page calls requireAccount() first. The rules in database/ also decide which events a person can see.

export type SchoolEvent = { id: string; name: string; day: string };
export type Counts = { photos: number; clips: number; videos: number };
export type Video = { id: string; type: VideoType; title: string };

// "media" is counted twice: once only the photos, once only the clips. Files still uploading don't count,
// and neither do the ones that were deleted after 30 days.
const COLUMNS = "id, name, event_date, photos:media(count), clips:media(count)";
const WHAT_TO_COUNT = {
  "photos.kind": "photo",
  "photos.status": "ready",
  "clips.kind": "clip",
  "clips.status": "ready",
};

type Row = {
  id: string;
  name: string;
  event_date: string;
  photos: { count: number }[];
  clips: { count: number }[];
};
const toEvent = (row: Row): SchoolEvent => ({ id: row.id, name: row.name, day: row.event_date });
const countMedia = (row: Row) => ({ photos: row.photos[0].count, clips: row.clips[0].count });

/** All events, the newest first. */
export async function getEvents(): Promise<(SchoolEvent & { counts: Counts })[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select(`${COLUMNS}, videos(count)`)
    .match(WHAT_TO_COUNT)
    .gt("photos.created_at", oldestUpload())
    .gt("clips.created_at", oldestUpload())
    .order("event_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`The events can't be read: ${error.message}`);
  return data.map((row) => ({
    ...toEvent(row),
    counts: { ...countMedia(row), videos: row.videos[0].count },
  }));
}

/** One event with its videos, the newest first. Shows the "not found" page if there is no such event. */
export async function getEvent(
  id: string,
): Promise<SchoolEvent & { counts: Counts; videos: Video[] }> {
  if (!isId(id)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select(`${COLUMNS}, videos(id, type, title)`)
    .match(WHAT_TO_COUNT)
    .gt("photos.created_at", oldestUpload())
    .gt("clips.created_at", oldestUpload())
    .eq("id", id)
    .order("created_at", { referencedTable: "videos", ascending: false })
    .maybeSingle();
  if (error) throw new Error(`The event can't be read: ${error.message}`);
  if (!data) notFound();
  const videos = data.videos as Video[];
  return { ...toEvent(data), counts: { ...countMedia(data), videos: videos.length }, videos };
}
