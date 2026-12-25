import "server-only";
import { notFound } from "next/navigation";
import { isId, type VideoType } from "./event-rules";
import type { Quality, RenderStatus } from "./render-rules";
import { viewLink } from "./storage";
import { createClient } from "./supabase/server";

// Reads one video with its photos and clips. The page calls requireAccount() first, and the rules in database/ also
// decide which videos a person can see.

export type Media = {
  id: string;
  kind: "photo" | "clip";
  /** The name it had on the phone */
  name: string;
  size: number;
  /** For example image/heic, which some browsers can't show */
  type: string;
  /** A private link to the whole file. It stops working after a while, like the one to the small picture. */
  link: string;
  /** Missing if the phone couldn't make a small picture */
  thumbnail?: string;
  /** The length of a clip */
  seconds?: number;
  /** Taken out on the review screen. It isn't used for the video, but can be restored. */
  isRemoved: boolean;
};

/** One press of "Start render". "startedAt" is when that was. */
export type Render = { status: RenderStatus; quality: Quality; startedAt: string };

type Row = {
  id: string;
  kind: "photo" | "clip";
  file_name: string;
  file_type: string;
  size_bytes: number;
  duration_seconds: number | null;
  storage_key: string;
  thumbnail_key: string | null;
  created_at: string;
};

/** One video with its newest render and its photos and clips, the newest first, also the removed ones. Shows the "not found" page if there is no such video. */
export async function getVideo(eventId: string, videoId: string) {
  if (!isId(eventId) || !isId(videoId)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("videos")
    .select(
      `type, title, events(name, event_date), jobs(status, quality, created_at),
       video_media(is_removed, media(id, kind, file_name, file_type, size_bytes, duration_seconds, storage_key,
         thumbnail_key, created_at))`,
    )
    .eq("id", videoId)
    .eq("event_id", eventId)
    .order("created_at", { referencedTable: "jobs", ascending: false })
    .limit(1, { referencedTable: "jobs" })
    .maybeSingle();
  if (error) throw new Error(`The video can't be read: ${error.message}`);
  if (!data) notFound();

  // Without a description of our tables, Supabase's library guesses these two types wrong.
  const event = data.events as unknown as { name: string; event_date: string };
  const rows = data.video_media.map(({ is_removed, media }) => ({
    ...(media as unknown as Row),
    isRemoved: is_removed as boolean,
  }));
  const media = rows
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(async (row): Promise<Media> => ({
      id: row.id,
      kind: row.kind,
      name: row.file_name,
      size: row.size_bytes,
      type: row.file_type,
      link: await viewLink(row.storage_key),
      thumbnail: row.thumbnail_key ? await viewLink(row.thumbnail_key) : undefined,
      seconds: row.kind === "clip" ? Number(row.duration_seconds) : undefined,
      isRemoved: row.isRemoved,
    }));
  const [job] = data.jobs;
  const render: Render | undefined = job && {
    status: job.status,
    quality: job.quality,
    startedAt: job.created_at,
  };
  return {
    render,
    type: data.type as VideoType,
    title: data.title as string,
    event: { name: event.name, day: event.event_date },
    media: await Promise.all(media),
  };
}
