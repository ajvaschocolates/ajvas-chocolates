import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter, Dancing_Script } from "next/font/google";
import { CartProvider } from "@/context/cart-context";
import { BackToTop } from "@/components/ui/back-to-top";
import {
  SITE_URL,
  BRAND_NAME,
  DEFAULT_OG_IMAGE,
  BRAND_LOGO_URL,
  BUSINESS_INFO,
  PRIMARY_SEO_KEYWORDS,
} from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const dancingScript = Dancing_Script({
  subsets: ["latin"],
  variable: "--font-dancing-script",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#120805",
};

const googleSiteVerification =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() || undefined;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "AJVAS Chocolates | Chocolate Shop in Kerala & Online Sweet Gifting",
    template: "%s | AJVAS Chocolates",
  },
  description:
    "Kerala's luxury chocolate shop & online sweet gifting store in India. Order handcrafted chocolate gift hampers from anywhere in the world for fast Kerala & pan-India delivery.",
  keywords: PRIMARY_SEO_KEYWORDS,
  authors: [{ name: BRAND_NAME, url: SITE_URL }],
  creator: BRAND_NAME,
  publisher: BRAND_NAME,
  category: "Food & Drink",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  ...(googleSiteVerification
    ? {
        verification: {
          google: googleSiteVerification,
        },
      }
    : {}),
  alternates: {
    canonical: "./",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: BRAND_NAME,
    title: "AJVAS Chocolates | Chocolate Shop in Kerala & Online Sweet Gifting",
    description:
      "Kerala's luxury chocolate shop & online sweet gifting store. Order personalized chocolate gift hampers from anywhere in the world for fast delivery across Kerala & India.",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "AJVAS Chocolates — Chocolate Shop in Kerala & Online Sweet Gifting Store in India",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AJVAS Chocolates | Chocolate Shop in Kerala & Online Sweet Gifting",
    description:
      "Kerala's luxury chocolate shop & online sweet gifting store. Order personalized chocolate gift hampers from anywhere in the world for fast delivery across Kerala & India.",
    images: [DEFAULT_OG_IMAGE],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const organizationSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: BRAND_NAME,
    alternateName: BUSINESS_INFO.alternateName,
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: BRAND_LOGO_URL,
    },
    image: DEFAULT_OG_IMAGE,
    description:
      "AJVAS Chocolates is a luxury chocolate shop in Kerala (Vengara, Malappuram) and online sweet gifting store in India. Malayalis worldwide order handcrafted chocolate gift hampers for delivery across Kerala and India.",
    ...(BUSINESS_INFO.email ? { email: BUSINESS_INFO.email } : {}),
    ...(BUSINESS_INFO.telephone ? { telephone: BUSINESS_INFO.telephone } : {}),
    ...(BUSINESS_INFO.socialProfiles.length > 0
      ? { sameAs: BUSINESS_INFO.socialProfiles }
      : {}),
  };

  const localStoreSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Store",
    "@id": `${SITE_URL}/#store`,
    name: BRAND_NAME,
    alternateName: [
      "AJVAS Chocolates Shop Kerala",
      "AJVAS Chocolates Shop Vengara",
      "AJVAS Sweet Gifting Store India",
    ],
    url: SITE_URL,
    image: DEFAULT_OG_IMAGE,
    logo: BRAND_LOGO_URL,
    description:
      "Kerala's handcrafted chocolate shop & online sweet gifting destination in Vengara, Malappuram. Order luxury chocolate gift hampers, keepsake boxes, and sweet giftings from anywhere in the world for delivery across Kerala and India.",
    priceRange: BUSINESS_INFO.priceRange,
    currenciesAccepted: BUSINESS_INFO.currenciesAccepted,
    paymentAccepted: BUSINESS_INFO.paymentAccepted,
    address: {
      "@type": "PostalAddress",
      ...(BUSINESS_INFO.streetAddress
        ? { streetAddress: BUSINESS_INFO.streetAddress }
        : {}),
      addressLocality: BUSINESS_INFO.locality,
      addressRegion: BUSINESS_INFO.region,
      postalCode: BUSINESS_INFO.postalCode,
      addressCountry: BUSINESS_INFO.country,
    },
    areaServed: [
      { "@type": "City", name: "Vengara" },
      { "@type": "City", name: "Malappuram" },
      { "@type": "City", name: "Kottakkal" },
      { "@type": "City", name: "Kozhikode" },
      { "@type": "City", name: "Kochi" },
      { "@type": "City", name: "Thrissur" },
      { "@type": "City", name: "Kannur" },
      { "@type": "City", name: "Thiruvananthapuram" },
      { "@type": "City", name: "Kottayam" },
      { "@type": "State", name: "Kerala" },
      { "@type": "Country", name: "India" },
    ],
    ...(BUSINESS_INFO.telephone ? { telephone: BUSINESS_INFO.telephone } : {}),
    ...(BUSINESS_INFO.email ? { email: BUSINESS_INFO.email } : {}),
    ...(BUSINESS_INFO.socialProfiles.length > 0
      ? { sameAs: BUSINESS_INFO.socialProfiles }
      : {}),
  };

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: BRAND_NAME,
    alternateName: "AJVAS Chocolates Online Store",
    url: SITE_URL,
    inLanguage: "en-IN",
    publisher: {
      "@id": `${SITE_URL}/#organization`,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/shop?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <html
      lang="en-IN"
      suppressHydrationWarning
      className={`${cormorant.variable} ${inter.variable} ${dancingScript.variable}`}
    >
      <head>
        <JsonLd data={[organizationSchema, localStoreSchema, websiteSchema]} />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#120805] text-[#faf4f0] font-sans antialiased selection:bg-[#fb0b88] selection:text-white"
      >
        <CartProvider>
          {children}
          <BackToTop />
        </CartProvider>
      </body>
    </html>
  );
}


