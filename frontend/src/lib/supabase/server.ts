import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { connect } from "./connect";

/**
 * The connection to the database for code that runs on the server. Make a new one for every request,
 * because it acts as the person who sent that request (or as a signed-out visitor).
 * It uses the publishable key, so the access rules in database/ always apply.
 */
export async function createClient() {
  const cookieStore = await cookies();
  // Tells Next.js to run the rest fresh for every request and never prepare it ahead of time,
  // because Supabase's library looks at the clock (has the login expired?).
  await io();
  return connect({
    getAll: () => cookieStore.getAll(),
    setAll(cookiesToSet) {
      try {
        cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      } catch {
        // Pages can only read cookies. That is fine: proxy.ts has already renewed the login.
      }
    },
  });
}
