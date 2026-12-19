import { generateSlug } from "@/lib/utils/slugify";

const rawSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://www.ajvaschocolates.in";

export const SITE_URL = rawSiteUrl.replace(/\/+$/, "");
export const BRAND_NAME = "AJVAS Chocolates";
export const BRAND_TAGLINE =
  "Kerala's Luxury Chocolate Shop & Online Sweet Gifting Store in India";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/opengraph-image`;
export const BRAND_LOGO_URL = `${SITE_URL}/ajvaslogo-png.png`;

export const BUSINESS_INFO = {
  name: BRAND_NAME,
  alternateName: [
    "AJVAS Chocolates Kerala",
    "AJVAS Chocolates Vengara",
    "AJVAS Chocolates Online Store India",
    "AJVAS Sweet Gifting & Chocolate Gift Hampers",
  ],
  locality: "Vengara",
  district: "Malappuram",
  region: "Kerala",
  country: "IN",
  countryName: "India",
  priceRange: "₹₹",
  currenciesAccepted: "INR",
  paymentAccepted: "UPI, Credit Card, Debit Card, International Cards, Net Banking, Razorpay",
  telephone: process.env.NEXT_PUBLIC_BUSINESS_PHONE?.trim() || undefined,
  email: process.env.NEXT_PUBLIC_BUSINESS_EMAIL?.trim() || undefined,
  streetAddress: process.env.NEXT_PUBLIC_BUSINESS_STREET?.trim() || undefined,
  postalCode: process.env.NEXT_PUBLIC_BUSINESS_PINCODE?.trim() || "676304",
  socialProfiles: [
    process.env.NEXT_PUBLIC_INSTAGRAM_URL?.trim(),
    process.env.NEXT_PUBLIC_FACEBOOK_URL?.trim(),
    process.env.NEXT_PUBLIC_YOUTUBE_URL?.trim(),
  ].filter((url): url is string => Boolean(url)),
} as const;

export const PRIMARY_SEO_KEYWORDS = [
  "AJVAS Chocolates",
  "chocolate shop in Kerala",
  "best chocolate shop in Kerala",
  "online chocolate shop Kerala",
  "chocolate shop in India",
  "chocolates online store",
  "online chocolate store India",
  "chocolates shop in Vengara",
  "chocolate shop in Malappuram",
  "chocolate gifting",
  "online chocolate gifting",
  "sweet gifting",
  "online sweet gifting Kerala",
  "sweet gift hampers India",
  "chocolate gift hampers",
  "luxury gift hampers Kerala",
  "send chocolates to Kerala",
  "send gift hampers to Kerala",
  "send sweet gifts to Kerala from abroad",
  "send gifts to Kerala from UAE Dubai UK USA",
  "NRI gift delivery Kerala",
  "custom chocolate hampers",
  "personalized chocolate gifts",
  "birthday chocolate hampers Kerala",
  "wedding chocolate favours Kerala",
  "Eid Onam Christmas gift hampers Kerala",
  "corporate chocolate gifting India",
  "handcrafted chocolates India",
];

/**
 * Truncates a description string cleanly without breaking mid-word or leaving dangling punctuation.
 */
export function truncateDescription(
  text: string | null | undefined,
  maxLength: number = 155
): string {
  if (!text) {
    return "Kerala's luxury chocolate shop & online sweet gifting store. Order handcrafted chocolate gift hampers from anywhere in the world for fast Kerala & pan-India delivery.";
  }

  // Clean newlines, tabs, multiple spaces, and quotes
  const cleaned = text
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= maxLength) {
    return cleaned;
  }

  const sub = cleaned.slice(0, maxLength);
  const lastSpaceIndex = sub.lastIndexOf(" ");

  if (lastSpaceIndex > 60) {
    return sub.slice(0, lastSpaceIndex).replace(/[.,;:!?\s]+$/, "") + "...";
  }

  return sub.replace(/[.,;:!?\s]+$/, "") + "...";
}

/**
 * Safely serializes an object into a JSON string suitable for inline JSON-LD script tags,
 * escaping any HTML tag opening characters to prevent XSS / script breakage.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/**
 * Deterministically converts a category name into a clean URL slug.
 * e.g., "Box Hampers" -> "box-hampers", "Trolly Hampers" -> "trolly-hampers"
 */
export function slugifyCategoryName(name: string): string {
  return generateSlug(name);
}

/**
 * Returns a date string (YYYY-MM-DD) 1 year from now for Schema.org Offer priceValidUntil.
 */
export function getPriceValidUntilDate(): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  return date.toISOString().split("T")[0];
}


