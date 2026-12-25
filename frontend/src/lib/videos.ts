import "server-only";
import { notFound } from "next/navigation";
import { isId, type VideoType } from "./event-rules";
import { viewLink } from "./storage";
import { createClient } from "./supabase/server";

// Reads one video and its photos. The page calls requireAccount() first, and the rules in database/ also decide
// which videos a person can see.

export type Photo = {
  id: string;
  /** The name it had on the phone */
  name: string;
  size: number;
  /** A private link that stops working after a while. Missing if the phone couldn't make a small picture. */
  thumbnail?: string;
};

type Media = {
  id: string;
  kind: string;
  file_name: string;
  size_bytes: number;
  thumbnail_key: string | null;
  created_at: string;
};

/** One video with its photos, the newest first. Shows the "not found" page if there is no such video. */
export async function getVideo(eventId: string, videoId: string) {
  if (!isId(eventId) || !isId(videoId)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("videos")
    .select(
      `type, title, events(name, event_date),
       video_media(media(id, kind, file_name, size_bytes, thumbnail_key, created_at))`,
    )
    .eq("id", videoId)
    .eq("event_id", eventId)
    .eq("video_media.is_removed", false)
    .maybeSingle();
  if (error) throw new Error(`The video can't be read: ${error.message}`);
  if (!data) notFound();

  // Without a description of our tables, Supabase's library guesses these two types wrong.
  const event = data.events as unknown as { name: string; event_date: string };
  const media = data.video_media.map((row) => row.media as unknown as Media);

  const photos = media
    .filter(({ kind }) => kind === "photo")
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(async ({ id, file_name, size_bytes, thumbnail_key }): Promise<Photo> => {
      const thumbnail = thumbnail_key ? await viewLink(thumbnail_key) : undefined;
      return { id, name: file_name, size: size_bytes, thumbnail };
    });
  return {
    type: data.type as VideoType,
    title: data.title as string,
    event: { name: event.name, day: event.event_date },
    photos: await Promise.all(photos),
  };
}
