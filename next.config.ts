import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite ships WebAssembly + data files; load it from node_modules instead of bundling
  serverExternalPackages: ["@electric-sql/pglite"],
  images: {
    // Free Unsplash photos (see src/lib/data/photos.ts). Organizer uploads move to Supabase Storage later.
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
};

export default nextConfig;
