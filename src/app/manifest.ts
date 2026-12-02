import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "مو بدل — بطولات بادل",
    short_name: "مو بدل",
    description: "سجّل في بطولات البادل برقم موبايلك",
    start_url: "/",
    display: "standalone",
    dir: "rtl",
    lang: "ar",
    background_color: "#F4F7FF",
    theme_color: "#1638E8",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
