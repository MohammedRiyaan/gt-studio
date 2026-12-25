import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

// /api/health says whether the website can reach the database. Everybody may open it,
// so it never shows details. Those are only in the server's log.
export async function GET() {
  await connection(); // Check again for every visitor, instead of once when the website is built.
  try {
    await readHealth();
    return answer("connected", 200);
  } catch (error) {
    console.error("Health check failed:", error);
    return answer("not connected", 503);
  }
}

async function readHealth() {
  const supabase = await createClient();
  const { error } = await supabase
    .from("health")
    .select("status")
    .eq("status", "ok")
    .abortSignal(AbortSignal.timeout(8000))
    .single();
  if (error) throw new Error(error.message);
}

function answer(database: string, status: number) {
  return Response.json({ database }, { status, headers: { "Cache-Control": "no-store" } });
}
