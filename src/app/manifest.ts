import type { MetadataRoute } from "next";
import { BRAND, ICON_VERSION } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND.name,
    short_name: BRAND.name,
    description: BRAND.description,
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: BRAND.color,
    icons: [
      { src: `/pwa-icon/192?v=${ICON_VERSION}`, sizes: "192x192", type: "image/png" },
      { src: `/pwa-icon/512?v=${ICON_VERSION}`, sizes: "512x512", type: "image/png" },
      { src: `/pwa-icon/512?v=${ICON_VERSION}`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
