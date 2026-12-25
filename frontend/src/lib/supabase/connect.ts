import { type CookieMethodsServer, createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";

const LONGEST_WAIT = 5000; // milliseconds. A working database answers in a fraction of a second.

/** The one place that knows the settings of our Supabase connection. Pages use server.ts, proxy.ts uses it directly. */
export function connect(cookies: CookieMethodsServer) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("The two Supabase values in frontend/.env.local are missing.");
  }

  return createServerClient(url, key, {
    cookies,
    // On the live site, the login cookie only travels over https.
    cookieOptions: { secure: process.env.NODE_ENV === "production" },
    // Don't repeat failed requests in the background: a clear message soon is better than a long wait.
    db: { retry: false },
    global: {
      fetch: (address, options) =>
        fetch(address, {
          ...options,
          signal: options?.signal ?? AbortSignal.timeout(LONGEST_WAIT),
        }),
    },
  });
}

type Login = { state: "logged in"; email: string } | { state: "logged out" } | { state: "unknown" }; // Supabase didn't answer, so we can't tell

/**
 * Who sent this request? Anybody can write a cookie, so getClaims() checks Supabase's signature on it.
 * It also renews a login that is older than an hour, which is what keeps the admin logged in.
 */
export async function readLogin(supabase: ReturnType<typeof connect>): Promise<Login> {
  // Without a connection, Supabase's library keeps trying for up to 30 seconds. That is too long for a page.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), LONGEST_WAIT);
  });
  const answer = await Promise.race([supabase.auth.getClaims(), tooLate]);
  clearTimeout(timer);

  if (!answer || isAuthRetryableFetchError(answer.error)) return { state: "unknown" };
  if (!answer.data) return { state: "logged out" };
  return { state: "logged in", email: answer.data.claims.email ?? "" };
}
