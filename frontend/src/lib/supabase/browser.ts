import { createBrowserClient } from "@supabase/ssr";

// The only connection that goes from the phone or laptop straight to Supabase. It stays open, and Supabase uses it to
// say that something has changed. Everything else goes through our server.
// It uses the login cookie of the person, so the access rules in database/ decide what they are told about.

let nextNumber = 1;

/** Calls "onChange" when a render of this video changes. Gives back a function that ends it. */
export async function watchRenders(videoId: string, onChange: () => void) {
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: { secure: process.env.NODE_ENV === "production" },
      auth: { detectSessionInUrl: false },
    },
  );
  // Read the login first. Otherwise the connection can be ready sooner than the login: then Supabase treats us as a
  // signed-out visitor and never tells us anything.
  await supabase.realtime.setAuth();
  const channel = supabase
    // A new name every time: the old one may not be quite closed yet when somebody comes back to the page.
    .channel(`renders-${videoId}-${nextNumber++}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "jobs",
        filter: `video_id=eq.${videoId}`,
        select: ["status"], // Without this, the whole summary would come along
      },
      onChange,
    )
    // Also after a lost connection is back, because something may have changed in between
    .subscribe((state) => {
      if (state === "SUBSCRIBED") onChange();
    });
  return () => void supabase.removeChannel(channel);
}
