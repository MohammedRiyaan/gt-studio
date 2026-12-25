import { explainIfNoAccount } from "@/lib/account";
import { isId } from "@/lib/event-rules";
import { createClient } from "@/lib/supabase/server";

/** What a render did with one photo or clip, and why. The render laptop writes this (worker.py, "summarize"). */
export type ReportFile = {
  id: string;
  name: string;
  kind: "photo" | "clip";
  result: "kept" | "removed";
  code: string;
  reason: string;
};

/** The list of what a render used and what not. It can be long, so the page asks for it only when somebody opens it. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/videos/[videoId]/renders/[renderId]/report">,
) {
  try {
    const problem = await explainIfNoAccount();
    if (problem) return answer({ problem }, 403);
    const { videoId, renderId } = await params;
    if (!isId(videoId) || !isId(renderId)) return answer({ problem: NO_LIST }, 404);

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("jobs")
      .select("files:summary->files")
      .match({ id: renderId, video_id: videoId })
      .maybeSingle();
    if (error) throw new Error(`The report can't be read: ${error.message}`);
    const files = data?.files as ReportFile[] | null | undefined;
    return files ? answer({ files }) : answer({ problem: NO_LIST }, 404);
  } catch (error) {
    console.error("The report can't be read:", error);
    return answer(
      { problem: "The website couldn't reach the database. Try again in a moment." },
      503,
    );
  }
}

const NO_LIST = "There is no list for this render.";

const answer = (data: object, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
