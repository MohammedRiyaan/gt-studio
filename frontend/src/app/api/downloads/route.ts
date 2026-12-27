import { explainIfNotAdmin } from "@/lib/account";
import { countDownload } from "@/lib/download-check";
import { isId } from "@/lib/event-rules";
import { readStart } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

/**
 * The browser says which share of a file it has loaded (components/count-downloads.ts). The file's size comes from the
 * database, not from the browser. Nobody waits for the answer, so it never says what went wrong.
 */
export async function POST(request: Request) {
  try {
    // The demo account may not add anything to the database, so what it watches isn't counted.
    if (await explainIfNotAdmin()) return done();
    const { kind, id, share } = Object(await request.json().catch(() => null));
    if (!isId(id) || typeof share !== "number" || !(share > 0 && share <= 1)) return done();

    const supabase = await createClient();
    const isRender = kind === "render";
    const { data, error } = await supabase
      .from(isRender ? "jobs" : "media")
      .select(isRender ? "size_bytes, key:result_key" : "size_bytes, key:storage_key")
      .eq("id", id)
      .maybeSingle<{ size_bytes: number | null; key: string | null }>();
    if (error) throw new Error(error.message);
    if (!data?.key) return done();
    // Videos from before 26 December 2026 have no size in the database. Then the storage knows it.
    const size = data.size_bytes ?? (await readStart(data.key, 1))?.size ?? 0;
    await countDownload(supabase, size * share);
  } catch (error) {
    console.error("A download can't be counted:", error);
  }
  return done();
}

const done = () => new Response(null, { status: 204 });
