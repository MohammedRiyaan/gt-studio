import "server-only";
import { formatTime } from "./dates";
import type { Quality, RenderStatus } from "./render-rules";
import type { createClient } from "./supabase/server";

// Reads the state of a render and of the render laptop. The page and the live status both use it.

type Database = Awaited<ReturnType<typeof createClient>>;

/** One press of "Start render". "startedAt" is when that was, ready to show. */
export type Render = {
  status: RenderStatus;
  quality: Quality;
  startedAt: string;
  /** Why it failed, in plain words */
  error?: string;
};

/** "lastSeen" is ready to show. It is missing if the laptop was never online. */
export type Laptop = { isOnline: boolean; lastSeen?: string };

// The render laptop saves the time every minute (worker.py). One late sign is no reason to worry.
const OFFLINE_AFTER = 150_000; // milliseconds

export const RENDER_COLUMNS = "status, quality, error, created_at";
type Row = { status: RenderStatus; quality: Quality; error: string | null; created_at: string };

export const toRender = (row: Row): Render => ({
  status: row.status,
  quality: row.quality,
  startedAt: formatTime(row.created_at),
  error: row.error ?? undefined,
});

/** The newest render of a video, if there is one. */
export async function getRender(supabase: Database, videoId: string) {
  const { data, error } = await supabase
    .from("jobs")
    .select(RENDER_COLUMNS)
    .eq("video_id", videoId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`The render can't be read: ${error.message}`);
  return data ? toRender(data) : undefined;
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
