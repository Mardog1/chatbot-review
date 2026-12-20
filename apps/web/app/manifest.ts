import type { MetadataRoute } from "next";

// PWA / "Нүүр дэлгэцэнд нэмэх" үед харагдах нэр, icon (робот-од лого, docs/brand/).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ойрхон",
    short_name: "Ойрхон",
    description: "Ойрхон газар, бараа, бодит review-г chat-аар",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f4f5",
    theme_color: "#0f766e",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
