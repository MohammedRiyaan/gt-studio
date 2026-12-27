import "server-only";
import { formatSize, GB } from "./file-size";
import { readStart } from "./storage";
import { LimitReached } from "./storage-limit";
import { createClient } from "./supabase/server";
import { isGone } from "./upload-age";

// Estimates how much of Backblaze's free downloads of the day is needed (docs/storage.md). The
// storage doesn't tell how much was downloaded today. So this adds up the photos and clips of today's renders, and what
// the admin watched and downloaded today (the table "downloads"). Small pictures are left out.

const FREE_A_DAY = 1 * GB; // measured on 26 December 2026
const DAY = 24 * 60 * 60 * 1000; // milliseconds

type Database = Awaited<ReturnType<typeof createClient>>;
type Media = {
  id: string;
  size_bytes: number;
  created_at: string;
  status: string;
  thumbnail_key: string;
};
type Row = {
  video_id: string;
  status: "queued" | "rendering" | "done" | "failed";
  started_at: string | null;
  files: { id: string }[] | null;
  videos: { video_media: Link[] };
};
type Link = { is_removed: boolean; media: Media };

const LINKS = "video_media(is_removed, media(id, size_bytes, created_at, status, thumbnail_key))";

/** Undefined if it can't be found out. Then the page simply doesn't show it. */
export async function checkDownloads(videoId: string) {
  try {
    const supabase = await createClient();
    const [video, today] = await Promise.all([
      supabase.from("videos").select(LINKS).eq("id", videoId).single(),
      sumToday(supabase),
    ]);
    if (video.error) throw new Error(video.error.message);

    const media = used((video.data as unknown as { video_media: Link[] }).video_media);
    const needed = sum(media);
    return {
      needed: formatSize(needed),
      today: today > 0 ? formatSize(today) : undefined,
      free: formatSize(FREE_A_DAY),
      state: (await isLimitReached(media))
        ? ("reached" as const)
        : needed > FREE_A_DAY
          ? ("never" as const) // Not even a whole day is enough
          : needed + today > FREE_A_DAY
            ? ("tomorrow" as const)
            : ("fine" as const),
    };
  } catch (error) {
    console.error("Today's downloads can't be estimated:", error);
  }
}

/** For the page with all events: what was downloaded today, ready to show. Undefined if it can't be found out. */
export async function getDownloadsToday() {
  try {
    const supabase = await createClient();
    const [today, newest] = await Promise.all([
      sumToday(supabase),
      // Any small picture will do, to ask the storage whether the limit is reached.
      supabase
        .from("media")
        .select("thumbnail_key")
        .eq("status", "ready")
        .not("thumbnail_key", "is", null)
        .order("created_at", { ascending: false })
        .limit(1),
    ]);
    if (newest.error) throw new Error(newest.error.message);
    const isReached = await isLimitReached(newest.data);
    return {
      today: formatSize(today),
      free: formatSize(FREE_A_DAY),
      percent: isReached ? 100 : Math.min(100, (today / FREE_A_DAY) * 100),
      isReached,
    };
  } catch (error) {
    console.error("Today's downloads can't be estimated:", error);
  }
}

/** Remembers that the admin watched or downloaded this much. A mistake here must never stop the download itself. */
export async function countDownload(supabase: Database, bytes: number) {
  const rounded = Math.round(bytes);
  if (rounded < 1) return;
  const { error } = await supabase.from("downloads").insert({ bytes: rounded });
  if (error) console.error("A download can't be counted:", error.message);
}

/** The free downloads start again at midnight GMT. */
const startOfToday = () => new Date().setUTCHours(0, 0, 0, 0);

/** Everything that was downloaded today, or that waiting renders will still download, in bytes */
async function sumToday(supabase: Database) {
  const [renders, watched] = await Promise.all([sumRenders(supabase), sumWatched(supabase)]);
  return renders + watched;
}

/** What the admin watched and downloaded today */
async function sumWatched(supabase: Database) {
  const { data, error } = await supabase
    .from("downloads")
    .select("bytes")
    .gte("created_at", new Date(startOfToday()).toISOString());
  if (error) throw new Error(error.message);
  return data.reduce((total, { bytes }) => total + bytes, 0);
}

/** What all renders of today downloaded, or will still download */
async function sumRenders(supabase: Database) {
  const { data, error } = await supabase
    .from("jobs")
    .select(`video_id, status, started_at, files:summary->files, videos(${LINKS})`)
    // A render can wait in the queue for days, until the laptop is on.
    .gt("created_at", new Date(Date.now() - 7 * DAY).toISOString());
  if (error) throw new Error(error.message);
  return (data as unknown as Row[]).reduce((total, job) => total + bytesToday(job), 0);
}

/** What one render downloaded since the limit began again, or will still download */
function bytesToday({ status, started_at, files, videos }: Row) {
  const links = videos.video_media;
  if (status === "queued") return sum(used(links));
  if (!started_at || Date.parse(started_at) < startOfToday()) return 0;
  if (status === "rendering") return sum(used(links));
  // The finished render knows its files. Photos may have been added or removed since then.
  const ids = new Set(files?.map(({ id }) => id));
  return sum(links.map(({ media }) => media).filter(({ id }) => ids.has(id)));
}

/** The photos and clips that a render would use now */
const used = (links: Link[]) =>
  links.filter(({ is_removed, media }) => !is_removed && !isGone(media)).map(({ media }) => media);

const sum = (media: Media[]) => media.reduce((total, { size_bytes }) => total + size_bytes, 0);

/** Asks the storage for a single byte. */
async function isLimitReached(media: Pick<Media, "thumbnail_key">[]) {
  const key = media.find(({ thumbnail_key }) => thumbnail_key)?.thumbnail_key;
  if (!key) return false;
  try {
    await readStart(key, 1);
    return false;
  } catch (error) {
    if (error instanceof LimitReached) return true;
    throw error;
  }
}
