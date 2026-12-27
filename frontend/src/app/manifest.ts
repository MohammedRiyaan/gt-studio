import type { MetadataRoute } from "next";

// With this file, a phone can install the website as an app: it gets its own icon and opens without the browser's bars.
// Next.js serves it as /manifest.webmanifest. Phones read it without a login, so proxy.ts lets everybody have it.
const navy = "#031835";
const icon = { src: "/logo/app-512.png", sizes: "512x512", type: "image/png" };

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", // Phones recognise the app by this. Never change it, or they take the website for another app.
    name: "GT Studio",
    short_name: "GT Studio",
    description: "Turns school event photos and clips into finished videos.",
    lang: "en",
    start_url: "/events", // Somebody who is logged out is sent to the login page from there.
    scope: "/",
    display: "standalone",
    // What Android shows for a moment while the app starts: the icon on its own navy. After that, the page's colours
    // in layout.tsx count.
    background_color: navy,
    theme_color: navy,
    icons: [
      { src: "/logo/app-192.png", sizes: "192x192", type: "image/png" },
      icon,
      // "maskable": Android may cut this one into a circle. The letters stay well inside it.
      { ...icon, purpose: "maskable" },
    ],
  };
}
