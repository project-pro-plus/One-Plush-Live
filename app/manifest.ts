import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ONE PLUSH — Luxury Beauty",
    short_name: "ONE PLUSH",
    description: "Authentic luxury beauty, curated in Sri Lanka.",
    start_url: "/",
    id: "/",
    scope: "/",
    lang: "en-LK",
    categories: ["shopping", "beauty"],
    display: "standalone",
    background_color: "#faf7f2",
    theme_color: "#faf7f2",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
