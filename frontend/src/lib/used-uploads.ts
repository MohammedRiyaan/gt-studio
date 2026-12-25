import "server-only";
import { isId } from "./event-rules";
import { deleteFolder, measureStorage } from "./storage";
import type { createClient } from "./supabase/server";

// Photos and clips that have done their job: their video is finished and approved. The admin can delete them before the
// 30 days are over, when the storage is nearly full. The finished videos are somewhere else and stay.

type Database = Awaited<ReturnType<typeof createClient>>;
type StoredUploads = Awaited<ReturnType<typeof measureStorage>>["uploads"];

type Row = {
  id: string;
  title: string;
  event_id: string;
  jobs: { created_at: string; approved_at: string | null }[];
  video_media: { media: { created_at: string } }[];
};

/** The videos whose uploads aren't needed any more, with the space these take up */
export async function findUsed(supabase: Database, uploads: StoredUploads) {
  const { data, error } = await supabase
    .from("videos")
    .select("id, title, event_id, jobs(created_at, approved_at), video_media(media(created_at))")
    .in("id", [...uploads.keys()].filter(isId));
  if (error) throw new Error(`The approved videos can't be read: ${error.message}`);
  return (data as unknown as Row[]).filter(isFinished).map(({ id, title, event_id }) => ({
    id,
    title,
    eventId: event_id,
    bytes: uploads.get(id)!,
  }));
}

/** Not if a newer render or newer files show that somebody is still working on the video */
function isFinished({ jobs, video_media }: Row) {
  const time = (row: { created_at: string }) => Date.parse(row.created_at);
  const newest = jobs.toSorted((a, b) => time(b) - time(a))[0];
  return !!newest?.approved_at && video_media.every(({ media }) => time(media) < time(newest));
}

/** Deletes the uploads of these videos, but only where they really aren't needed. Doing this twice is harmless. */
export async function deleteUsed(supabase: Database, videoIds: string[]) {
  const { uploads } = await measureStorage();
  const videos = (await findUsed(supabase, uploads)).filter(({ id }) => videoIds.includes(id));
  await Promise.all(
    videos.map(async ({ id, eventId }) => {
      const folder = `uploads/${eventId}/${id}/`;
      // The database first, so the website never shows a picture that isn't there any more
      const { error } = await supabase
        .from("media")
        .update({ status: "deleted" })
        .like("storage_key", `${folder}%`);
      if (error) throw new Error(`The files can't be marked: ${error.message}`);
      await deleteFolder(folder);
    }),
  );
}
