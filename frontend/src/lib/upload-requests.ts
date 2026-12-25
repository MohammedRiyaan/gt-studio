import "server-only";
import { explainIfNotAdmin } from "./account";
import { isId } from "./event-rules";
import { createClient } from "./supabase/server";

// What the two requests of an upload have in common (they are in app/api/videos/).
// 4xx answers mean "this will never work", so the browser stops. After 5xx it tries again by itself.

export const VIDEO_IS_GONE =
  "This video no longer exists. Go back to Events to see the current list.";

type Work = (
  supabase: Awaited<ReturnType<typeof createClient>>,
  video: { id: string; eventId: string },
  body: Record<string, unknown>,
) => Promise<Response>;

/** Does the work only for the admin, and only for a YouTube video that exists. */
export async function forPhotosOf(videoId: string, request: Request, work: Work) {
  try {
    const problem = await explainIfNotAdmin();
    if (problem) return refuse(problem, 403);
    if (!isId(videoId)) return refuse(VIDEO_IS_GONE, 404);

    const supabase = await createClient();
    const { data: video, error } = await supabase
      .from("videos")
      .select("event_id, type")
      .eq("id", videoId)
      .maybeSingle();
    if (error) throw new Error(`The video can't be read: ${error.message}`);
    if (!video) return refuse(VIDEO_IS_GONE, 404);
    if (video.type !== "youtube") return refuse("A reel is made from one clip, not from photos.");

    const body = await request.json().catch(() => null);
    return await work(supabase, { id: videoId, eventId: video.event_id }, Object(body));
  } catch (error) {
    console.error("An upload request failed:", error);
    return refuse("The website couldn't reach the database or the storage.", 503);
  }
}

export const refuse = (problem: string, status = 400) => Response.json({ problem }, { status });
