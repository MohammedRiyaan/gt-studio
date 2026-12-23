import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// This computer's own Wi-Fi/network addresses. During development, Next.js only accepts
// requests from "localhost" unless we list other addresses here. This lets you open the
// site on your phone (same Wi-Fi). It has no effect on the live website.
const localAddresses = Object.values(networkInterfaces())
  .flat()
  .filter((address) => address?.family === "IPv4" && !address.internal)
  .map((address) => address!.address);

const nextConfig: NextConfig = {
  allowedDevOrigins: localAddresses,
  // Moves the small Next.js development button away from the phone menu.
  devIndicators: { position: "top-right" },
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
