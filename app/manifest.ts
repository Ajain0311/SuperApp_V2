import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "SuperApp Inventory & Billing",
    short_name: "SuperApp",
    description: "Inventory and billing for your shop.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5f7f3",
    theme_color: "#18382c",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
