import { explainIfNotAdmin } from "@/lib/account";
import { formatDay } from "@/lib/dates";
import { countDownload } from "@/lib/download-check";
import { isId, VIDEO_TYPE_NAMES, type VideoType } from "@/lib/event-rules";
import { downloadLink, readStart } from "@/lib/storage";
import { LimitReached } from "@/lib/storage-limit";
import { createClient } from "@/lib/supabase/server";

/** Gives the admin a short-lived link that saves an approved video on the phone or laptop. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/videos/[videoId]/renders/[renderId]/download">,
) {
  try {
    const problem = await explainIfNotAdmin();
    if (problem) return answer({ problem }, 403);
    const { videoId, renderId } = await params;
    if (!isId(videoId) || !isId(renderId)) return answer({ problem: IS_GONE }, 404);

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("jobs")
      .select("result_key, approved_at, videos(type, title, events(event_date))")
      .match({ id: renderId, video_id: videoId })
      .maybeSingle();
    if (error) throw new Error(`The render can't be read: ${error.message}`);
    if (!data?.result_key) return answer({ problem: IS_GONE }, 404);
    if (!data.approved_at) {
      return answer(
        { problem: "This video isn't approved yet. Watch it and approve it first." },
        403,
      );
    }
    // Asked first, because the browser would show the storage's own error on an empty page.
    const file = await readStart(data.result_key, 1);
    if (!file) return answer({ problem: IS_GONE }, 404);
    await countDownload(supabase, file.size);

    // Without a description of our tables, Supabase's library guesses this type wrong.
    const video = data.videos as unknown as Video;
    return answer({ link: await downloadLink(data.result_key, fileName(video)) });
  } catch (error) {
    console.error("The download can't be prepared:", error);
    if (error instanceof LimitReached) return answer({ problem: error.message }, 503);
    return answer(
      { problem: "The website couldn't reach the database or the storage. Try again in a moment." },
      503,
    );
  }
}

const IS_GONE = "This video no longer exists. Reload the page to see what is there.";

type Video = { type: VideoType; title: string; events: { event_date: string } };

/** "Sports Day - Reel - 20 Dec 2026.mp4". Windows and phones don't allow some characters in a file's name. */
function fileName({ type, title, events }: Video) {
  const allowed = title
    .replace(/[<>:"/\\|?*\p{Cc}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const parts = [allowed, VIDEO_TYPE_NAMES[type], formatDay(events.event_date)];
  return `${parts.filter(Boolean).join(" - ")}.mp4`;
}

const answer = (data: object, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
