import type { Metadata } from "next";
import { getActiveProducts } from "@/lib/supabase/catalog";
import {
  getActiveHeroBanners,
  getHomepageSections,
  getHomepageCategories,
} from "@/lib/supabase/cms";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { HeroSection } from "@/components/home/hero-section";
import { UspStrip } from "@/components/home/usp-strip";
import { ShopByOccasionSection } from "@/components/home/shop-by-occasion-section";
import { CuratedCollectionsSection } from "@/components/home/curated-collections-section";
import { GiftingExperienceSection } from "@/components/home/gifting-experience-section";
import { TestimonialsSection } from "@/components/home/testimonials-section";
import { GiftingCtaSection } from "@/components/home/gifting-cta-section";
import { SITE_URL, BRAND_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";

export const metadata: Metadata = {
  title: {
    absolute: "AJVAS Chocolates | Chocolate Shop in Kerala & Online Sweet Gifting",
  },
  description:
    "Kerala's luxury chocolate shop & online sweet gifting store in India. Order handcrafted chocolate gift hampers from anywhere in the world for fast Kerala & pan-India delivery.",
  alternates: {
    canonical: SITE_URL,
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
};

// Use Incremental Static Regeneration (ISR) with on-demand cache revalidation via CMS server actions
export const revalidate = 60;


export default async function HomePage() {
  const [products, heroBanners, sections, categories] = await Promise.all([
    getActiveProducts(12),
    getActiveHeroBanners(),
    getHomepageSections(),
    getHomepageCategories(),
  ]);

  const heroBanner = heroBanners[0] || null;
  const brandStorySection = sections["brand_story"] || null;
  const giftingExpSection = sections["gifting_experience"] || null;
  const giftingCtaSection = sections["gifting_cta"] || null;
  const testimonialsSection = sections["testimonials"] || null;

  const featuredListSchema =
    products.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Best Selling Chocolate Gift Hampers & Confections",
          url: SITE_URL,
          numberOfItems: Math.min(products.length, 8),
          itemListElement: products.slice(0, 8).map((product, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: `${SITE_URL}/products/${product.slug}`,
            name: product.name,
          })),
        }
      : null;

  return (
    <div className="flex flex-col min-h-screen bg-[#120805] text-[#faf4f0] selection:bg-[#fb0b88] selection:text-white">
      {featuredListSchema && <JsonLd data={featuredListSchema} />}
      {/* Header with Navigation & Announcement Bar */}
      <Header />

      {/* Main Homepage Flow */}
      <main className="flex-1 w-full">
        {/* 1. Hero Section */}
        <HeroSection banner={heroBanner} banners={heroBanners} />

        {/* 2. USP / Benefit Strip */}
        <UspStrip />

        {/* 3. Shop by Occasion */}
        <ShopByOccasionSection categories={categories} />

        {/* 4. Best Selling Products */}
        <CuratedCollectionsSection products={products} />

        {/* 5. Gifting & Brand Editorial Duo (Merged) */}
        <GiftingExperienceSection
          giftingSection={giftingExpSection}
          storySection={brandStorySection}
        />

        {/* 6. Loved by Chocolate Lovers (Testimonials) */}
        <TestimonialsSection section={testimonialsSection} />

        {/* 8. Final Gifting CTA Banner */}
        <GiftingCtaSection section={giftingCtaSection} />
      </main>

      {/* Footer with Mobile Accordion */}
      <Footer categories={categories} />
    </div>
  );
}
