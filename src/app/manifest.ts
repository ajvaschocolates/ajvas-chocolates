import type { MetadataRoute } from "next";
import { BRAND_NAME } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND_NAME} — Chocolate Shop in Kerala & Online Sweet Gifting`,
    short_name: BRAND_NAME,
    description:
      "Kerala's luxury chocolate shop & online sweet gifting store in India. Order handcrafted chocolate gift hampers from anywhere in the world for fast Kerala & pan-India delivery.",
    start_url: "/",
    display: "standalone",
    background_color: "#120805",
    theme_color: "#120805",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
