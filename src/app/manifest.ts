import { basePath } from "@/lib/paths";
import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: basePath + "/",
    name: "CourtSplit",
    short_name: "CourtSplit",
    description:
      "Split badminton court fees and shuttle costs with your group.",
    start_url: basePath + "/",
    scope: basePath + "/",
    display: "standalone",
    background_color: "#f5f8f6",
    theme_color: "#00654d",
    icons: [
      { src: basePath + "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: basePath + "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: basePath + "/maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
