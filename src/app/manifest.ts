import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mo Padel — padel tournaments",
    short_name: "Mo Padel",
    description: "Padel tournaments and open matches in Dubai. Sign up with your phone.",
    start_url: "/",
    display: "standalone",
    dir: "ltr",
    lang: "en",
    background_color: "#F4F7FF",
    theme_color: "#1638E8",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png", purpose: "any" },
    ],
  };
}
