import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Free Unsplash photos (see src/lib/data/photos.ts). Organizer uploads move to Supabase Storage later.
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
};

export default nextConfig;
