import "server-only";
import { formatTime } from "./dates";
import { MUSIC_CREDITS, type Quality, type RenderStatus } from "./render-rules";
import { viewLink } from "./storage";
import type { createClient } from "./supabase/server";
import { isGone } from "./upload-age";

// Reads the renders of a video and the state of the render laptop. The page and the live status both use it.

type Database = Awaited<ReturnType<typeof createClient>>;

/** How many photos and clips a render used, and how many it left out */
export type Counts = {
  kept: number;
  removed: number;
  /** Only if there was one file, as in a reel: what happened to it */
  reason?: string;
};

/** One press of "Start render". All times are ready to show. */
export type Render = {
  id: string;
  status: RenderStatus;
  quality: Quality;
  startedAt: string;
  /** Why it failed, in plain words */
  error?: string;
  counts?: Counts;
};

/** A video that is ready to watch */
export type Finished = {
  id: string;
  quality: Quality;
  finishedAt: string;
  /** Missing until the admin approves the video. Only then can it be downloaded. */
  approvedAt?: string;
  /** A private link for watching. It stops working after 30 to 60 minutes. */
  link: string;
  /** The same for its small picture. The first videos didn't get one. */
  picture?: string;
  /** There are older final versions. Approving this one deletes them. */
  hasOlder: boolean;
  /** What to write below a post. Missing for a video without music. */
  musicCredit?: string;
  counts?: Counts;
};

export type Renders = {
  newest?: Render;
  /** The newest one that is ready. While a new render waits or runs, or if it failed, this is an earlier one. */
  finished?: Finished;
  /** An older approved video, if "finished" isn't approved. It must not get lost because of a new render. */
  approvedBefore?: Pick<Finished, "id" | "finishedAt">;
};

/** "lastSeen" is ready to show. It is missing if the laptop was never online. */
export type Laptop = { isOnline: boolean; lastSeen?: string };

// The render laptop saves the time every minute (worker.py). One late sign is no reason to worry.
const OFFLINE_AFTER = 150_000; // milliseconds

// The whole summary can be long, so only the numbers in it are read here. report/route.ts reads the rest.
const COLUMNS = `id, status, quality, music, error, created_at, finished_at, approved_at, result_key, thumbnail_key,
  kept:summary->kept, removed:summary->removed, reason:summary->files->0->>reason`;

type Row = {
  id: string;
  status: RenderStatus;
  quality: Quality;
  music: string;
  error: string | null;
  created_at: string;
  finished_at: string | null;
  approved_at: string | null;
  result_key: string | null;
  thumbnail_key: string | null;
  kept: number | null;
  removed: number | null;
  reason: string | null;
};

export async function getRenders(supabase: Database, videoId: string): Promise<Renders> {
  const { data, error } = await supabase
    .from("jobs")
    .select(COLUMNS)
    .eq("video_id", videoId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`The renders can't be read: ${error.message}`);

  // Supabase's library can't read the names in COLUMNS. Previews are deleted after 30 days, like uploads.
  const rows = (data as unknown as Row[]).filter(
    ({ quality, status, created_at }) =>
      !(quality === "preview" && status === "done" && isGone({ created_at })),
  );
  const finished = rows.find(({ result_key }) => result_key);
  const approved = rows.find(({ approved_at }) => approved_at);
  return {
    newest: rows[0] && toRender(rows[0]),
    finished: finished && (await toFinished(finished, rows)),
    approvedBefore:
      approved && approved !== finished && !finished?.approved_at
        ? { id: approved.id, finishedAt: finishTime(approved) }
        : undefined,
  };
}

const toRender = (row: Row): Render => ({
  id: row.id,
  status: row.status,
  quality: row.quality,
  startedAt: formatTime(row.created_at),
  error: row.error ?? undefined,
  counts: toCounts(row),
});

const toFinished = async (row: Row, all: Row[]): Promise<Finished> => ({
  id: row.id,
  quality: row.quality,
  finishedAt: finishTime(row),
  approvedAt: row.approved_at ? formatTime(row.approved_at) : undefined,
  link: await viewLink(row.result_key!),
  picture: row.thumbnail_key ? await viewLink(row.thumbnail_key) : undefined,
  // The newest is the first.
  hasOlder: all
    .slice(all.indexOf(row) + 1)
    .some(({ quality, result_key }) => quality === "final" && !!result_key),
  musicCredit: MUSIC_CREDITS[row.music],
  counts: toCounts(row),
});

const finishTime = (row: Row) => formatTime(row.finished_at ?? row.created_at);

function toCounts({ kept, removed, reason }: Row): Counts | undefined {
  if (kept === null || removed === null) return;
  return { kept, removed, reason: kept + removed === 1 && reason ? reason : undefined };
}

/** Only the admin can see this. For the demo account the database gives back nothing. */
export async function getLaptop(supabase: Database): Promise<Laptop> {
  const { data, error } = await supabase.from("worker_status").select("last_seen_at").maybeSingle();
  if (error) throw new Error(`The render laptop's state can't be read: ${error.message}`);
  const lastSeen: string | null | undefined = data?.last_seen_at;
  if (!lastSeen) return { isOnline: false };
  return {
    isOnline: Date.now() - Date.parse(lastSeen) < OFFLINE_AFTER,
    lastSeen: formatTime(lastSeen),
  };
}
