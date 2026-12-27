import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// This computer's own Wi-Fi/network addresses. During development, Next.js only accepts
// requests from "localhost" unless we list other addresses here. This lets you open the
// site on your phone (same Wi-Fi). It has no effect on the live website.
const localAddresses = Object.values(networkInterfaces())
  .flat()
  .filter((address) => address?.family === "IPv4" && !address.internal)
  .map((address) => address!.address);

// What the browser may load, and from where: only from this website, the database and the storage. If somebody managed
// to sneak a script into a page, this makes it much harder to load more or to send anything to another website.
function contentPolicy() {
  const isDevelopment = process.env.NODE_ENV === "development";
  const database = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const liveStatus = database.replace(/^http/, "ws");
  const endpoint = process.env.S3_ENDPOINT ?? "";
  const storage = endpoint && !endpoint.includes("://") ? `https://${endpoint}` : endpoint;
  return [
    "default-src 'self'",
    // Next.js puts small scripts into the page itself. "wasm" is for reading iPhone photos.
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "worker-src 'self' blob:",
    `img-src 'self' blob: data: ${storage}`,
    `media-src 'self' blob: ${storage}`,
    `connect-src 'self' blob: ${database} ${liveStatus} ${storage}${isDevelopment ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'", // No other website may show this one inside itself.
  ].join("; ");
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentPolicy() },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Other websites don't see which page somebody came from.
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  allowedDevOrigins: localAddresses,
  // No round Next.js button during development. On a phone it covers a button of the website, wherever it is.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  // Images are already made in the right sizes, so we skip Vercel's limited image service.
  images: { unoptimized: true },
  // The home address opens the login page.
  async redirects() {
    return [{ source: "/", destination: "/login", permanent: false }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
