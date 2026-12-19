import type { MetadataRoute } from "next";
import { BRAND_NAME } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND_NAME} — Online Chocolate Store & Gift Hampers`,
    short_name: BRAND_NAME,
    description:
      "Shop handcrafted chocolates, luxury chocolate gift hampers, and personalized online chocolate gifting from AJVAS Chocolates, Vengara, Malappuram. Fast Kerala & pan-India delivery.",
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
