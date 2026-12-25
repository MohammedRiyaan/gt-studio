import "server-only";
import { isId, type VideoType } from "./event-rules";
import { formatSize } from "./file-size";
import { readStorage } from "./storage-space";
import { deleteFolder, measureStorage, type VideoBytes, viewLink } from "./storage";
import { createClient } from "./supabase/server";
import { isGone } from "./upload-age";

// Photos and clips that have done their job: their video is finished and approved. The admin can delete them before the
// 30 days are over, on the page "Free up space". The finished videos are somewhere else and stay.

type Database = Awaited<ReturnType<typeof createClient>>;

type Job = { created_at: string; approved_at: string | null; status: string; quality: string };
type File = {
  id: string;
  kind: "photo" | "clip";
  file_name: string;
  size_bytes: number;
  thumbnail_key: string | null;
  created_at: string;
  status: string;
};
type Row = {
  id: string;
  type: VideoType;
  title: string;
  event_id: string;
  events: { name: string };
  jobs: Job[];
  video_media: { media: File }[];
};

/** All videos that still have uploads in the storage, the largest first */
async function readVideos(supabase: Database, stored: Map<string, VideoBytes>) {
  const ids = [...stored].filter(([id, { uploads }]) => isId(id) && uploads > 0).map(([id]) => id);
  const { data, error } = await supabase
    .from("videos")
    .select(
      `id, type, title, event_id, events(name), jobs(created_at, approved_at, status, quality),
       video_media(media(id, kind, file_name, size_bytes, thumbnail_key, created_at, status))`,
    )
    .in("id", ids);
  if (error) throw new Error(`The videos can't be read: ${error.message}`);
  return (data as unknown as Row[])
    .map((row) => ({ ...row, bytes: stored.get(row.id)!.uploads, reason: whyNeeded(row) }))
    .sort((a, b) => b.bytes - a.bytes);
}

/** Why the uploads of a video must stay, or undefined if they aren't needed any more */
function whyNeeded({ jobs, video_media }: Row) {
  const time = (row: { created_at: string }) => Date.parse(row.created_at);
  const newest = jobs.toSorted((a, b) => time(b) - time(a))[0];
  if (!newest) return "Not rendered yet";
  if (newest.status === "failed") return "The last render failed";
  if (newest.status !== "done") return "Waiting for its render";
  if (newest.quality !== "final") return "Only a preview so far";
  if (!newest.approved_at) return "Finished, but not approved yet";
  if (video_media.some(({ media }) => time(media) >= time(newest))) {
    return "New files were added after the last render";
  }
}

export type UsedVideo = {
  id: string;
  type: VideoType;
  title: string;
  eventName: string;
  bytes: number;
  size: string;
  files: { id: string; kind: "photo" | "clip"; name: string; size: string; thumbnail?: string }[];
  /** Small pictures and previews, which belong to no single file */
  otherSize?: string;
};
export type NeededVideo = {
  id: string;
  type: VideoType;
  title: string;
  eventId: string;
  eventName: string;
  size: string;
  reason: string;
};

/** For the page "Free up space": what can go, and what can't and why. Undefined if the storage doesn't answer. */
export async function getUploads() {
  const storage = await readStorage();
  if (!storage) return;
  const videos = await readVideos(await createClient(), storage.videos);
  const used: Promise<UsedVideo>[] = [];
  const needed: NeededVideo[] = [];
  for (const video of videos) {
    const { id, type, title, bytes, reason } = video;
    const shared = { id, type, title, eventName: video.events.name, size: formatSize(bytes) };
    if (reason) needed.push({ ...shared, eventId: video.event_id, reason });
    else used.push(withFiles({ ...shared, bytes }, video.video_media));
  }
  return { used: await Promise.all(used), needed };
}

async function withFiles(
  video: Omit<UsedVideo, "files" | "otherSize">,
  media: Row["video_media"],
): Promise<UsedVideo> {
  const files = media.map((one) => one.media).filter((file) => !isGone(file));
  const other = video.bytes - files.reduce((sum, file) => sum + file.size_bytes, 0);
  return {
    ...video,
    otherSize: other > 0 ? formatSize(other) : undefined,
    files: await Promise.all(
      files
        .sort((a, b) => b.size_bytes - a.size_bytes)
        .map(async (file) => ({
          id: file.id,
          kind: file.kind,
          name: file.file_name,
          size: formatSize(file.size_bytes),
          thumbnail: file.thumbnail_key ? await viewLink(file.thumbnail_key) : undefined,
        })),
    ),
  };
}

/**
 * Deletes the uploads of these videos, but only where they really aren't needed: that can have changed since the page
 * was opened. Gives back how many videos that was.
 */
export async function deleteUsed(supabase: Database, videoIds: string[]) {
  const all = await readVideos(supabase, (await measureStorage()).videos);
  const videos = all.filter(({ id, reason }) => videoIds.includes(id) && !reason);
  await Promise.all(
    videos.map(async ({ id, event_id }) => {
      const folder = `uploads/${event_id}/${id}/`;
      // The database first, so the website never shows a picture that isn't there any more
      const { error } = await supabase
        .from("media")
        .update({ status: "deleted" })
        .like("storage_key", `${folder}%`);
      if (error) throw new Error(`The files can't be marked: ${error.message}`);
      await deleteFolder(folder);
    }),
  );
  return videos.length;
}
