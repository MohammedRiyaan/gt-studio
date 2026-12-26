import "server-only";
import { notFound } from "next/navigation";
import { formatLength, usedSeconds } from "./clip-rules";
import { isId, type VideoType } from "./event-rules";
import { formatSize } from "./file-size";
import type { RenderStatus } from "./render-rules";
import { viewLink } from "./storage";
import { createClient } from "./supabase/server";
import { isGone, oldestUpload } from "./upload-age";

// Reads events from the database. Changing them is in event-actions.ts.
// Every page calls requireAccount() first. The rules in database/ also decide which events a person can see.

export type SchoolEvent = { id: string; name: string; day: string };
export type Counts = { photos: number; clips: number; videos: number };
/** How far a video is. "ready" waits for the admin, who has to watch and approve it. */
export type VideoStage = "started" | "ready" | "approved";
export type Video = { id: string; type: VideoType; title: string; stage: VideoStage };
/** A video in the list of its event. What isn't known yet is missing. The texts are ready to show. */
export type ListedVideo = Video & {
  /** The state of a render that waits, runs or has failed */
  render?: Exclude<RenderStatus, "done">;
  /** A private link to a small picture: of the finished video, or else of something that was uploaded for it */
  picture?: string;
  /** True: the three details below are about the uploaded clips of a reel, all together, because no finished video has any yet. */
  isUpload: boolean;
  length?: string;
  resolution?: string;
  size?: string;
  /** How many photos and clips are used */
  photos: number;
  clips: number;
};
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
/** Only for the page of one event, which shows more about each video */
type ListedRow = Omit<VideoRow, "jobs"> & {
  jobs: (JobRow & {
    duration_seconds: number | null;
    width: number | null;
    height: number | null;
    size_bytes: number | null;
    thumbnail_key: string | null;
  })[];
  video_media: {
    trim_start: number | null;
    trim_end: number | null;
    media: {
      kind: "photo" | "clip";
      duration_seconds: number | null;
      width: number | null;
      height: number | null;
      size_bytes: number;
      thumbnail_key: string | null;
    };
  }[];
};
const LISTED_COLUMNS = `videos(id, type, title, created_at,
  jobs(status, quality, approved_at, created_at, duration_seconds, width, height, size_bytes, thumbnail_key),
  video_media(trim_start, trim_end, media!inner(kind, duration_seconds, width, height, size_bytes, thumbnail_key)))`;

const toEvent = (row: Row): SchoolEvent => ({ id: row.id, name: row.name, day: row.event_date });
const countMedia = (row: Row) => ({ photos: row.photos[0].count, clips: row.clips[0].count });

/** The newest first */
const toVideos = (rows: VideoRow[]): Video[] =>
  [...rows]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(({ id, type, title, jobs }) => ({ id, type, title, stage: videoStage(jobs) }));

function videoStage(jobs: JobRow[]): VideoStage {
  if (jobs.some(({ approved_at }) => approved_at)) return "approved";
  return jobs.some(isThere) ? "ready" : "started";
}

/** Previews are deleted after 30 days, like uploads. Then there is nothing left to check. */
const isThere = ({ status, quality, created_at }: JobRow) =>
  status === "done" && !(quality === "preview" && isGone({ created_at }));

async function toListedVideo(video: Video, row: ListedRow): Promise<ListedVideo> {
  const jobs = row.jobs.toSorted((a, b) => b.created_at.localeCompare(a.created_at));
  // The approved video counts, even if somebody has made a newer preview since then.
  const shown = jobs.find(({ approved_at }) => approved_at) ?? jobs.find(isThere);
  const files = row.video_media.map(({ media }) => media);
  const picture = shown?.thumbnail_key ?? files.find((file) => file.thumbnail_key)?.thumbnail_key;
  const isUpload = video.type === "reel" && files.length > 0 && !shown?.duration_seconds;
  const details = isUpload ? describeClips(row) : shown;
  const newest = jobs[0]?.status as RenderStatus | undefined;
  return {
    ...video,
    render: newest === "done" ? undefined : newest,
    picture: picture ? await viewLink(picture) : undefined,
    isUpload,
    length: details?.duration_seconds ? formatLength(Number(details.duration_seconds)) : undefined,
    resolution: details?.width ? `${details.width} × ${details.height}` : undefined,
    size: details?.size_bytes ? formatSize(details.size_bytes) : undefined,
    photos: files.filter(({ kind }) => kind === "photo").length,
    clips: files.filter(({ kind }) => kind === "clip").length,
  };
}

/** The clips of a reel together. They only have a resolution if it is the same for all of them. */
function describeClips({ video_media: clips }: ListedRow) {
  const [{ width, height }] = clips.map(({ media }) => media);
  const isSame = clips.every(({ media }) => media.width === width && media.height === height);
  return {
    duration_seconds: usedSeconds(
      clips.map(({ trim_start, trim_end, media }) => ({
        seconds: Number(media.duration_seconds),
        trim: trim_end ? { start: Number(trim_start), end: Number(trim_end) } : undefined,
      })),
    ),
    width: isSame ? width : null,
    height: isSame ? height : null,
    size_bytes: clips.reduce((sum, { media }) => sum + media.size_bytes, 0),
  };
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
export async function getEvent(id: string): Promise<Overview & { videos: ListedVideo[] }> {
  if (!isId(id)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select(`${COLUMNS}, ${LISTED_COLUMNS}`)
    .match(WHAT_TO_COUNT)
    .gt("photos.created_at", oldestUpload())
    .gt("clips.created_at", oldestUpload())
    // Only photos and clips that are used and still there
    .eq("videos.video_media.is_removed", false)
    .eq("videos.video_media.media.status", "ready")
    .gt("videos.video_media.media.created_at", oldestUpload())
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`The event can't be read: ${error.message}`);
  if (!data) notFound();
  const rows = data.videos as unknown as ListedRow[];
  const videos = toVideos(rows);
  const listed = videos.map((video) =>
    toListedVideo(
      video,
      rows.find((row) => row.id === video.id)!,
    ),
  );
  return { ...toOverview(data, videos), videos: await Promise.all(listed) };
}
