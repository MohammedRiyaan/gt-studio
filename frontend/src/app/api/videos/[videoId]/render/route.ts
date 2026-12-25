import { explainIfNotAdmin } from "@/lib/account";
import { isId } from "@/lib/event-rules";
import { getLaptop, getRenders } from "@/lib/renders";
import { createClient } from "@/lib/supabase/server";

/** The state of a video's renders and of the render laptop. An open video page asks this again and again. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/videos/[videoId]/render">,
) {
  try {
    const problem = await explainIfNotAdmin();
    if (problem) return answer({ problem }, 403);
    const { videoId } = await params;
    if (!isId(videoId)) return answer({ problem: "This video doesn't exist." }, 404);

    const supabase = await createClient();
    const [renders, laptop] = await Promise.all([
      getRenders(supabase, videoId),
      getLaptop(supabase),
    ]);
    return answer({ renders, laptop });
  } catch (error) {
    console.error("The live status can't be read:", error);
    return answer({ problem: "The website couldn't reach the database." }, 503);
  }
}

const answer = (data: object, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
