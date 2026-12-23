import type { MetadataRoute } from "next";

/**
 * PWA manifest. `display: standalone` plus viewport-fit=cover is what makes a
 * home-screen install feel like an app rather than a bookmark.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cliq — Find Your Cliq",
    short_name: "Cliq",
    description: "Share photos, videos and thoughts, and find people who match your vibe.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0B0C0E",
    theme_color: "#0B0C0E",
    categories: ["social", "photo", "video"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
