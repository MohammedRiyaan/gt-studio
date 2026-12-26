import "server-only";
import { explainIfNotAdmin } from "./account";
import { isId, type VideoType } from "./event-rules";
import { LimitReached } from "./storage-limit";
import { forgetStorage } from "./storage-space";
import { createClient } from "./supabase/server";
import { oldestUpload } from "./upload-age";

// What the requests of an upload have in common (they are in app/api/videos/).
// 4xx answers mean "this will never work", so the browser stops. After 5xx it tries again by itself.

const VIDEO_IS_GONE = "This video no longer exists. Go back to Events to see the current list.";

type Database = Awaited<ReturnType<typeof createClient>>;
type Kind = "photo" | "clip";
type Video = { id: string; eventId: string; type: VideoType };
type Work = (supabase: Database, video: Video, body: Record<string, unknown>) => Promise<Response>;

/** Does the work only for the admin, and only for a video that exists and can use this kind of file. */
export async function forUploadsTo(videoId: string, kind: Kind, request: Request, work: Work) {
  try {
    const problem = await explainIfNotAdmin();
    if (problem) return refuse(problem, 403);
    if (!isId(videoId)) return refuse(VIDEO_IS_GONE, 404);

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("videos")
      .select("event_id, type")
      .eq("id", videoId)
      .maybeSingle();
    if (error) throw new Error(`The video can't be read: ${error.message}`);
    if (!data) return refuse(VIDEO_IS_GONE, 404);
    const video: Video = { id: videoId, eventId: data.event_id, type: data.type };
    if (kind === "photo" && video.type === "reel") {
      return refuse("A reel is made from clips, not from photos.");
    }

    const body = await request.json().catch(() => null);
    return await work(supabase, video, Object(body));
  } catch (error) {
    console.error("An upload request failed:", error);
    if (error instanceof LimitReached) return refuse(error.message, 503);
    return refuse("The website couldn't reach the database or the storage.", 503);
  }
}

export const refuse = (problem: string, status = 400) => Response.json({ problem }, { status });

export const isSize = (size: unknown, max: number): size is number =>
  Number.isInteger(size) && Number(size) > 0 && Number(size) <= max;

/** How many photos or clips the video uses, without removed or deleted ones and without the one with "exceptId". */
export async function countMedia(supabase: Database, videoId: string, kind: Kind, exceptId = "") {
  let question = supabase
    .from("video_media")
    .select("media_id, media!inner(kind)", { count: "exact", head: true })
    .eq("video_id", videoId)
    .eq("is_removed", false)
    .eq("media.kind", kind)
    .eq("media.status", "ready")
    .gt("media.created_at", oldestUpload());
  if (exceptId) question = question.neq("media_id", exceptId);
  const { count, error } = await question;
  if (error || count === null) throw new Error(`The files can't be counted: ${error?.message}`);
  return count;
}

type NewMedia = {
  id: string;
  kind: Kind;
  /** The name it had on the phone. It can be anything. */
  name: unknown;
  type: string;
  size: number;
  seconds?: number;
  width?: number;
  height?: number;
  key: string;
  thumbnailKey?: string;
};

/** Adds a file that has arrived in the storage to the video. Doing this twice is harmless. */
export async function addToVideo(supabase: Database, video: Video, media: NewMedia) {
  const once = { ignoreDuplicates: true };
  const { error: mediaError } = await supabase.from("media").upsert(
    {
      id: media.id,
      event_id: video.eventId,
      kind: media.kind,
      file_name: cleanName(media.name) || (media.kind === "photo" ? "Photo" : "Clip"),
      file_type: media.type,
      size_bytes: media.size,
      duration_seconds: media.seconds?.toFixed(2) ?? null,
      width: media.width ?? null,
      height: media.height ?? null,
      storage_key: media.key,
      thumbnail_key: media.thumbnailKey ?? null,
      status: "ready",
    },
    { ...once, onConflict: "id" },
  );
  const { error } = mediaError
    ? { error: mediaError }
    : await supabase
        .from("video_media")
        .upsert(
          { video_id: video.id, media_id: media.id, event_id: video.eventId },
          { ...once, onConflict: "video_id,media_id" },
        );
  // 23503: the event or video was deleted in the meantime
  if (error?.code === "23503") return refuse(VIDEO_IS_GONE, 404);
  if (error) throw new Error(`The file can't be saved: ${error.message}`);
  forgetStorage();
  return Response.json({ id: media.id });
}

/** The database can't store some invisible characters. */
function cleanName(name: unknown) {
  const visible = String(name ?? "").replace(/[\p{Cc}\p{Cs}]/gu, "");
  return [...visible].slice(0, 200).join("").trim();
}
