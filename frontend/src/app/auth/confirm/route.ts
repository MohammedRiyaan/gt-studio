import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// The link in the "Reset password" email ends here, with a code in the address that works once.
// The code is swapped for a login, and then a new password can be chosen.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  return NextResponse.redirect(new URL(await nextPage(code), request.url));
}

async function nextPage(code: string | null) {
  // Without a code, Supabase refused the link: it is older than an hour, or was used before.
  if (!code) return "/forgot-password?message=link-expired";

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (!error) return "/new-password";
  if (isAuthRetryableFetchError(error)) return "/forgot-password?message=no-answer";
  // The code only works together with a cookie in the browser that asked for the email.
  // That stops somebody else who gets hold of the link.
  if (error.name === "AuthPKCECodeVerifierMissingError") {
    return "/forgot-password?message=other-browser";
  }
  console.error("The reset link was refused:", error.code, error.message);
  return "/forgot-password?message=link-expired";
}
