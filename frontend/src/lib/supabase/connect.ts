import { type CookieMethodsServer, createServerClient } from "@supabase/ssr";
import { createClient, isAuthRetryableFetchError } from "@supabase/supabase-js";

const LONGEST_WAIT = 5000; // milliseconds. A working database answers in a fraction of a second.

/** What every connection to our Supabase project has in common. */
function settings() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("The two Supabase values in frontend/.env.local are missing.");
  }
  const options = {
    // Don't repeat failed requests in the background: a clear message soon is better than a long wait.
    db: { retry: false },
    global: {
      fetch: (address: RequestInfo | URL, init?: RequestInit) =>
        fetch(address, { ...init, signal: init?.signal ?? AbortSignal.timeout(LONGEST_WAIT) }),
    },
  };
  return { url, key, options };
}

/** The connection of the person who sent a request. Pages use server.ts, proxy.ts uses it directly. */
export function connect(cookies: CookieMethodsServer) {
  const { url, key, options } = settings();
  return createServerClient(url, key, {
    ...options,
    cookies,
    // On the live site, the login cookie only travels over https.
    cookieOptions: { secure: process.env.NODE_ENV === "production" },
  });
}

/**
 * Only for sending the "Reset password" email. With "implicit", the link in it works in every browser.
 * Supabase's usual kind (PKCE) only works in the browser that asked for it. That fails too easily:
 * many email apps on phones open links in a browser of their own.
 */
export function connectForResetEmail() {
  const { url, key, options } = settings();
  return createClient(url, key, {
    ...options,
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
}

// "unknown" means that Supabase didn't answer, so we can't tell.
type Login = { state: "logged in"; email: string } | { state: "logged out" } | { state: "unknown" };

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
