import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite ships WebAssembly + data files; load it from node_modules instead of bundling
  serverExternalPackages: ["@electric-sql/pglite"],
  // keep pages you just visited in the browser for 30s, so going back and forth is instant
  // (server actions still clear it with revalidatePath, so edits show right away)
  experimental: { staleTimes: { dynamic: 30, static: 180 } },
  images: {
    // Free Unsplash photos (see src/lib/data/photos.ts). Organizer uploads move to Supabase Storage later.
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
};

export default nextConfig;
