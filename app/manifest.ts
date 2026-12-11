import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Kuyog Bohol",
    short_name: "Kuyog Bohol",
    description: "Rent cars and motorcycles in Bohol, or manage your rental business.",
    lang: "en-PH",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F3F9FF",
    theme_color: "#0A47B1",
    categories: ["travel", "business"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Browse cars", url: "/cars?source=pwa" },
      { name: "My bookings", url: "/account/bookings?source=pwa" },
      { name: "Owner dashboard", url: "/owner?source=pwa" },
    ],
  };
}
