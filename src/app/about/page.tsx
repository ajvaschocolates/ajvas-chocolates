import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { JsonLd } from "@/components/seo/json-ld";
import { getPageSections } from "@/lib/supabase/page-sections";
import { getActiveCategories } from "@/lib/supabase/catalog";
import { SITE_URL, BRAND_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "About Us — Artisanal Chocolate Shop in Vengara, Kerala",
  description:
    "Discover the story behind AJVAS Chocolates in Vengara, Malappuram, Kerala — handcrafted chocolates, luxury gift hampers, and online chocolate gifting delivered across India.",
  alternates: {
    canonical: `${SITE_URL}/about`,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: `${SITE_URL}/about`,
    siteName: BRAND_NAME,
    title: `About Us — Artisanal Chocolate Shop in Vengara | ${BRAND_NAME}`,
    description:
      "Discover the story behind AJVAS Chocolates in Vengara, Malappuram, Kerala — handcrafted chocolates, luxury gift hampers, and online chocolate gifting delivered across India.",
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: `About Us — Artisanal Chocolate Shop in Vengara | ${BRAND_NAME}`,
    description:
      "Discover the story behind AJVAS Chocolates in Vengara, Malappuram, Kerala — handcrafted chocolates, luxury gift hampers, and online chocolate gifting delivered across India.",
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function AboutPage() {
  const [sections, categories] = await Promise.all([
    getPageSections("about"),
    getActiveCategories(),
  ]);

  const quoteSection = sections.find(
    (s) =>
      s.title.toLowerCase().includes("quote") ||
      s.title.toLowerCase().includes("philosophy")
  );
  const generalSections = sections.filter((s) => s.id !== quoteSection?.id);

  const aboutSchema = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: `About ${BRAND_NAME}`,
    url: `${SITE_URL}/about`,
    description:
      "Learn about AJVAS Chocolates, a handcrafted chocolate shop in Vengara, Malappuram, Kerala crafting luxury chocolate gift hampers for pan-India delivery.",
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "About Us", item: `${SITE_URL}/about` },
    ],
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#120805] text-[#faf4f0]">
      <JsonLd data={[aboutSchema, breadcrumbSchema]} />
      <Header />

      <main className="flex-1 pt-24 sm:pt-28 pb-16 sm:pb-20 lg:pb-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 space-y-16 lg:space-y-24">
          {/* 1. Hero (Hardcoded heading & description): text left, image right */}
          <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <span className="mb-3 block font-sans text-xs font-semibold uppercase tracking-widest text-[#fb0b88]">
                Our Story • Vengara, Kerala
              </span>
              <h1 className="mb-5 font-pally text-3xl sm:text-4xl leading-tight text-[#faf4f0]">
                About AJVAS Chocolates
              </h1>
              <p className="max-w-lg font-sans text-sm leading-relaxed text-[#d0c4b8]/80">
                Born in Vengara, Malappuram from a passion for artisanal craftsmanship and
                thoughtful gifting, AJVAS Chocolates crafts luxury chocolate gift hampers and
                handcrafted confections delivered across Kerala and India.
              </p>
            </div>

            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-sm bg-[#1f110c]">
              <Image
                src="/about-image.jpeg"
                alt="AJVAS Chocolates luxury gift hampers crafted in Vengara, Malappuram, Kerala"
                fill
                priority
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
          </section>

          {/* 2. Content Sections fetched from DB */}
          {generalSections.length > 0 ? (
            <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {generalSections.map((item) => (
                <div key={item.id} className="rounded-sm bg-[#1f110c] p-8 lg:p-10">
                  <span className="mb-3 block font-sans text-xs font-semibold uppercase tracking-widest text-[#fb0b88]">
                    {item.title}
                  </span>
                  <h2 className="mb-3 font-pally text-2xl text-[#faf4f0]">
                    {item.title}
                  </h2>
                  <p className="font-sans text-sm leading-relaxed text-[#d0c4b8]/80">
                    {item.content}
                  </p>
                </div>
              ))}
            </section>
          ) : null}

          {/* 3. Quote + Shop Now CTA */}
          <section className="rounded-sm bg-[#1f110c] px-6 py-12 text-center sm:py-16">
            {quoteSection ? (
              <blockquote className="mx-auto max-w-2xl font-pally text-base sm:text-lg italic leading-relaxed text-[#faf4f0]">
                &ldquo;{quoteSection.content}&rdquo;
              </blockquote>
            ) : null}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/shop"
                className="inline-block rounded-sm bg-[#fb0b88] px-8 py-3.5 font-sans text-xs font-bold uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#d90974]"
              >
                Shop Now
              </Link>
              <Link
                href="/chocolate-shop-vengara"
                className="inline-block rounded-sm border border-amber-200/30 px-7 py-3.5 font-sans text-xs font-semibold uppercase tracking-[0.16em] text-amber-200 transition-colors hover:border-[#fb0b88] hover:text-white"
              >
                Vengara Chocolate Shop
              </Link>
            </div>
          </section>
        </div>
      </main>

      <Footer categories={categories} />
    </div>
  );
}