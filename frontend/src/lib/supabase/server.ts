import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * The connection to the database for code that runs on the server. Make a new one for every request,
 * because it acts as the person who sent that request (or as a signed-out visitor).
 * It uses the publishable key, so the access rules in database/ always apply.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("The two Supabase values in frontend/.env.local are missing.");
  }

  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Pages can only read cookies. Renewing the login is connected on Day 10.
        }
      },
    },
  });
}
