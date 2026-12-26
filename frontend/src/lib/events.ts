import "server-only";
import { notFound } from "next/navigation";
import { isId, type VideoType } from "./event-rules";
import { createClient } from "./supabase/server";
import { isGone, oldestUpload } from "./upload-age";

// Reads events from the database. Changing them is in event-actions.ts.
// Every page calls requireAccount() first. The rules in database/ also decide which events a person can see.

export type SchoolEvent = { id: string; name: string; day: string };
export type Counts = { photos: number; clips: number; videos: number };
/** How far a video is. "ready" waits for the admin, who has to watch and approve it. */
export type VideoStage = "started" | "ready" | "approved";
export type Video = { id: string; type: VideoType; title: string; stage: VideoStage };
/** How far a whole event is, worked out from what is in it. */
export type EventStage = "new" | VideoStage;
export type Overview = SchoolEvent & {
  counts: Counts;
  videos: Pick<Video, "type" | "stage">[];
  stage: EventStage;
};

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
type JobRow = { status: string; quality: string; approved_at: string | null; created_at: string };
type VideoRow = { id: string; type: VideoType; title: string; created_at: string; jobs: JobRow[] };
const VIDEO_COLUMNS =
  "videos(id, type, title, created_at, jobs(status, quality, approved_at, created_at))";
const toEvent = (row: Row): SchoolEvent => ({ id: row.id, name: row.name, day: row.event_date });
const countMedia = (row: Row) => ({ photos: row.photos[0].count, clips: row.clips[0].count });

/** The newest first */
const toVideos = (rows: VideoRow[]): Video[] =>
  [...rows]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(({ id, type, title, jobs }) => ({ id, type, title, stage: videoStage(jobs) }));

function videoStage(jobs: JobRow[]): VideoStage {
  if (jobs.some(({ approved_at }) => approved_at)) return "approved";
  // Previews are deleted after 30 days, like uploads. Then there is nothing left to check.
  const isThere = (job: JobRow) =>
    job.status === "done" && !(job.quality === "preview" && isGone({ created_at: job.created_at }));
  return jobs.some(isThere) ? "ready" : "started";
}

function eventStage({ photos, clips, videos: count }: Counts, videos: Video[]): EventStage {
  if (photos + clips + count === 0) return "new";
  if (videos.some(({ stage }) => stage === "ready")) return "ready";
  return count > 0 && videos.every(({ stage }) => stage === "approved") ? "approved" : "started";
}

function toOverview(row: Row, videos: Video[]) {
  const counts = { ...countMedia(row), videos: videos.length };
  return {
    ...toEvent(row),
    counts,
    videos,
    stage: eventStage(counts, videos),
  };
}

/** All events, the newest first. */
export async function getEvents(): Promise<Overview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select(`${COLUMNS}, ${VIDEO_COLUMNS}`)
    .match(WHAT_TO_COUNT)
    .gt("photos.created_at", oldestUpload())
    .gt("clips.created_at", oldestUpload())
    .order("event_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`The events can't be read: ${error.message}`);
  return data.map((row) => toOverview(row, toVideos(row.videos as VideoRow[])));
}

/** One event with its videos, the newest first. Shows the "not found" page if there is no such event. */
export async function getEvent(id: string): Promise<Overview & { videos: Video[] }> {
  if (!isId(id)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select(`${COLUMNS}, ${VIDEO_COLUMNS}`)
    .match(WHAT_TO_COUNT)
    .gt("photos.created_at", oldestUpload())
    .gt("clips.created_at", oldestUpload())
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`The event can't be read: ${error.message}`);
  if (!data) notFound();
  const videos = toVideos(data.videos as VideoRow[]);
  return { ...toOverview(data, videos), videos };
}
