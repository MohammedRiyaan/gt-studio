import "server-only";
import { notFound } from "next/navigation";
import { isId, type VideoType } from "./event-rules";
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
  /** A private link that stops working after a while. Missing if the phone couldn't make a small picture. */
  thumbnail?: string;
  /** Clips only: the length, and a private link to play it */
  seconds?: number;
  link?: string;
};

type Row = {
  id: string;
  kind: "photo" | "clip";
  file_name: string;
  size_bytes: number;
  duration_seconds: number | null;
  storage_key: string;
  thumbnail_key: string | null;
  created_at: string;
};

/** One video with its photos and clips, the newest first. Shows the "not found" page if there is no such video. */
export async function getVideo(eventId: string, videoId: string) {
  if (!isId(eventId) || !isId(videoId)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("videos")
    .select(
      `type, title, events(name, event_date),
       video_media(media(id, kind, file_name, size_bytes, duration_seconds, storage_key, thumbnail_key,
         created_at))`,
    )
    .eq("id", videoId)
    .eq("event_id", eventId)
    .eq("video_media.is_removed", false)
    .maybeSingle();
  if (error) throw new Error(`The video can't be read: ${error.message}`);
  if (!data) notFound();

  // Without a description of our tables, Supabase's library guesses these two types wrong.
  const event = data.events as unknown as { name: string; event_date: string };
  const rows = data.video_media.map((row) => row.media as unknown as Row);
  const media = rows
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(async (row): Promise<Media> => {
      const { id, kind, file_name: name, size_bytes: size } = row;
      const thumbnail = row.thumbnail_key ? await viewLink(row.thumbnail_key) : undefined;
      if (kind === "photo") return { id, kind, name, size, thumbnail };
      const seconds = Number(row.duration_seconds);
      return { id, kind, name, size, thumbnail, seconds, link: await viewLink(row.storage_key) };
    });
  return {
    type: data.type as VideoType,
    title: data.title as string,
    event: { name: event.name, day: event.event_date },
    media: await Promise.all(media),
  };
}
