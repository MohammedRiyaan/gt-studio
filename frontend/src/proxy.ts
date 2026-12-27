import { type NextRequest, NextResponse } from "next/server";
import { connect, readLogin } from "@/lib/supabase/connect";

// This runs on the server before every page. It renews the login and turns signed-out visitors away.
// New pages are closed by default. Only these are open to everybody:
const openPages = ["/login", "/forgot-password", "/auth/confirm"];
if (process.env.NODE_ENV === "development") openPages.push("/dev/ui"); // "not found" on the live site

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const hadLogin = request.cookies.getAll().some(({ name }) => /^sb-.+-auth-token/.test(name));

  const supabase = connect({
    getAll: () => request.cookies.getAll(),
    // Called when the login was renewed or has ended. The page (request) and the browser (response)
    // both need the new cookies.
    setAll(cookiesToSet, headers) {
      cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
      response = NextResponse.next({ request });
      cookiesToSet.forEach(({ name, value, options }) =>
        response.cookies.set(name, value, options),
      );
      Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
    },
  });
  const login = await readLogin(supabase);

  /** Goes to another page, and takes the changed cookies along. */
  function goTo(path: string) {
    const redirect = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }

  // Buttons and forms (server actions) check the login themselves, and answer with a message.
  if (request.method === "POST" && request.headers.has("next-action")) return response;

  const { pathname, searchParams } = request.nextUrl;
  // The upload requests check it themselves too. Their answer is read by a script, not shown as a page.
  if (pathname.startsWith("/api/")) return response;

  if (login.state === "logged out" && !openPages.includes(pathname)) {
    return goTo(hadLogin ? "/login?message=expired" : "/login");
  }
  if (login.state === "logged in" && pathname === "/login" && !searchParams.has("message")) {
    return goTo("/events");
  }
  // "unknown" goes on to the page. Its own check then shows an error instead of private data.
  return response;
}

export const config = {
  // Everything except Next.js' own files, pictures, the health check (which has no login), and the file that phones
  // read to install the app (manifest.ts).
  matcher: [
    "/((?!_next/static|_next/image|api/health|manifest\\.webmanifest$|.*\\.(?:ico|png|jpg|webp|svg|mp3)$).*)",
  ],
};
