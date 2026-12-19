import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Gift, MapPin, Truck, Sparkles } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Container } from "@/components/ui/container";
import { ProductCard } from "@/components/ui/product-card";
import { JsonLd } from "@/components/seo/json-ld";
import { getActiveCategories, getActiveProducts } from "@/lib/supabase/catalog";
import {
  SITE_URL,
  BRAND_NAME,
  DEFAULT_OG_IMAGE,
  slugifyCategoryName,
} from "@/lib/seo";

export const revalidate = 60;

const PAGE_URL = `${SITE_URL}/chocolate-shop-vengara`;

export const metadata: Metadata = {
  title: "Chocolates Shop in Vengara, Malappuram, Kerala — Gift Hampers",
  description:
    "Looking for the best chocolate shop in Vengara, Malappuram? Shop handcrafted chocolates, luxury gift hampers & custom chocolate gifts online at AJVAS Chocolates.",
  keywords: [
    "chocolates shop in Vengara",
    "chocolate shop in Vengara",
    "chocolate gift hampers Vengara",
    "buy chocolates in Vengara",
    "best chocolate shop Malappuram",
    "gift shop Vengara Kerala",
    "online chocolate delivery Vengara",
    "AJVAS Chocolates Vengara",
  ],
  alternates: {
    canonical: PAGE_URL,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: PAGE_URL,
    siteName: BRAND_NAME,
    title: `Chocolates Shop in Vengara, Malappuram — Luxury Gift Hampers | ${BRAND_NAME}`,
    description:
      "Handcrafted chocolates, personalized gift boxes & luxury chocolate hampers from AJVAS Chocolates in Vengara, Malappuram, Kerala with fast Kerala & pan-India delivery.",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "AJVAS Chocolates — Chocolate Shop in Vengara, Malappuram, Kerala",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `Chocolates Shop in Vengara, Malappuram — Luxury Gift Hampers | ${BRAND_NAME}`,
    description:
      "Handcrafted chocolates, personalized gift boxes & luxury chocolate hampers from AJVAS Chocolates in Vengara, Malappuram, Kerala.",
    images: [DEFAULT_OG_IMAGE],
  },
};

const vengaraFaqs = [
  {
    question: "Where can I buy luxury chocolate gift hampers in Vengara, Malappuram?",
    answer:
      "You can order handcrafted chocolates, keepsake gift boxes, and luxury chocolate hampers online directly from AJVAS Chocolates, based in Vengara, Malappuram, Kerala. We offer fast delivery across Vengara, Kottakkal, Tirurangadi, Malappuram, all districts of Kerala, and pan-India.",
  },
  {
    question: "How fast is chocolate delivery in Vengara and across Kerala?",
    answer:
      "Orders placed with AJVAS Chocolates are carefully packed for freshness and dispatched promptly. Delivery across Vengara, Malappuram, and Kerala typically takes 1 to 5 working days, while pan-India courier deliveries arrive safely in 2 to 7 working days.",
  },
  {
    question: "Do you offer custom chocolate gifting for weddings and birthdays in Vengara?",
    answer:
      "Yes! Every AJVAS Chocolates hamper can be personalized with a custom celebration message and occasion selection at checkout—perfect for birthdays, engagements, nikah and wedding favours, anniversaries, Eid, Onam, Diwali, and corporate gifting in Vengara and across India.",
  },
  {
    question: "Can I order bulk chocolate hampers from Vengara for delivery anywhere in India?",
    answer:
      "Absolutely. Whether you are ordering from Vengara, Kottakkal, Malappuram, Tirur, Kozhikode, Kochi, or anywhere in India, we curate both single bespoke hampers and bulk festive or wedding chocolate gift orders with protective packaging.",
  },
];

export default async function VengaraChocolateShopPage() {
  const [products, categories] = await Promise.all([
    getActiveProducts(8),
    getActiveCategories(),
  ]);

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "Chocolate Shop in Vengara",
        item: PAGE_URL,
      },
    ],
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: vengaraFaqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#120805] text-[#faf4f0]">
      <JsonLd data={[breadcrumbSchema, faqSchema]} />
      <Header />

      <main id="main-content" className="flex-1 pt-24 sm:pt-28 pb-16 sm:pb-24">
        <Container>
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-6 sm:mb-8">
            <ol className="flex flex-wrap items-center gap-1.5 sm:gap-2 font-sans text-[10px] sm:text-xs uppercase tracking-[0.16em] text-[#d0c4b8]/70">
              <li>
                <Link href="/" className="hover:text-[#fb0b88] transition-colors">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-3.5 w-3.5 text-[#7a3a2c]" />
              </li>
              <li className="font-semibold text-[#faf4f0]" aria-current="page">
                Chocolate Shop in Vengara
              </li>
            </ol>
          </nav>

          {/* Hero Banner */}
          <section className="rounded-sm bg-gradient-to-br from-[#2a100b] via-[#1b0d09] to-[#120805] border border-amber-200/10 p-6 sm:p-10 lg:p-12 mb-12 sm:mb-16">
            <span className="inline-flex items-center gap-1.5 font-sans text-xs uppercase tracking-widest font-semibold text-[#fb0b88] mb-3">
              <MapPin className="w-3.5 h-3.5" />
              Vengara, Malappuram, Kerala
            </span>
            <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl text-[#faf4f0] leading-tight mb-4 max-w-3xl">
              Handcrafted Chocolates &amp; Luxury Gift Hampers in{" "}
              <span className="text-amber-200 font-normal">Vengara</span>
            </h1>
            <p className="font-sans text-sm sm:text-base text-[#d0c4b8]/90 leading-relaxed max-w-2xl mb-7">
              Welcome to <strong>AJVAS Chocolates</strong> — your trusted destination when
              searching for a premium <strong>chocolate shop in Vengara, Malappuram</strong> and
              a curated <strong>chocolates online store</strong>. We craft elegant box hampers,
              trolley hampers, and personalized chocolate gifts for celebrations across Malappuram,
              Kerala, and all over India.
            </p>
            <div className="flex flex-wrap items-center gap-3.5">
              <Link
                href="/shop"
                className="inline-flex items-center justify-center rounded-sm bg-[#fb0b88] hover:bg-[#d90974] px-7 py-3 font-sans text-xs font-bold uppercase tracking-[0.16em] text-white transition-colors"
              >
                Shop Chocolate Hampers
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center rounded-sm border border-amber-200/30 hover:border-[#fb0b88] px-6 py-3 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-amber-200 hover:text-white transition-colors"
              >
                Bulk &amp; Wedding Enquiries
              </Link>
            </div>
          </section>

          {/* Local Value Highlights */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-14 sm:mb-16">
            <div className="rounded-sm bg-[#1f110c] p-6">
              <Gift className="w-6 h-6 text-[#fb0b88] mb-3" />
              <h2 className="font-pally text-lg text-[#faf4f0] mb-2">
                Curated Gift Hampers in Vengara
              </h2>
              <p className="font-sans text-xs sm:text-sm text-[#d0c4b8]/80 leading-relaxed">
                From keepsake box hampers to grand trolley hampers, every gift is assembled with
                luxury ribbons, fresh confections, and optional personalized notes.
              </p>
            </div>
            <div className="rounded-sm bg-[#1f110c] p-6">
              <Truck className="w-6 h-6 text-amber-200 mb-3" />
              <h2 className="font-pally text-lg text-[#faf4f0] mb-2">
                Fast Kerala &amp; Pan-India Delivery
              </h2>
              <p className="font-sans text-xs sm:text-sm text-[#d0c4b8]/80 leading-relaxed">
                Serving Vengara, Kottakkal, Tirurangadi, Malappuram, Kondotty, Tirur, Kozhikode,
                Kochi, and every serviceable Indian PIN code with protective packaging and live
                order tracking.
              </p>
            </div>
            <div className="rounded-sm bg-[#1f110c] p-6">
              <Sparkles className="w-6 h-6 text-[#fb0b88] mb-3" />
              <h2 className="font-pally text-lg text-[#faf4f0] mb-2">
                Made for Every Celebration
              </h2>
              <p className="font-sans text-xs sm:text-sm text-[#d0c4b8]/80 leading-relaxed">
                Thoughtfully crafted for birthdays, anniversaries, weddings, engagements, Eid,
                Onam, Diwali, Christmas, and corporate gifting across Kerala.
              </p>
            </div>
          </section>

          {/* Categories Links */}
          {categories.length > 0 && (
            <section className="mb-12">
              <h2 className="font-heading text-2xl sm:text-3xl text-[#faf4f0] mb-4">
                Explore Our Collections
              </h2>
              <div className="flex flex-wrap gap-2.5">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/shop/${slugifyCategoryName(cat.name)}`}
                    className="rounded-sm bg-[#1f110c] hover:bg-[#fb0b88] border border-amber-200/15 px-4 py-2 font-sans text-xs uppercase tracking-wider font-semibold text-[#faf4f0] transition-colors"
                  >
                    {cat.name}
                  </Link>
                ))}
                <Link
                  href="/chocolate-shop-kerala"
                  className="rounded-sm bg-[#1f110c] hover:bg-[#fb0b88] border border-amber-200/15 px-4 py-2 font-sans text-xs uppercase tracking-wider font-semibold text-amber-200 hover:text-white transition-colors"
                >
                  Kerala &amp; Worldwide Delivery
                </Link>
                <Link
                  href="/chocolate-gifting"
                  className="rounded-sm bg-[#1f110c] hover:bg-[#fb0b88] border border-amber-200/15 px-4 py-2 font-sans text-xs uppercase tracking-wider font-semibold text-amber-200 hover:text-white transition-colors"
                >
                  Online Sweet Gifting Guide
                </Link>
              </div>
            </section>
          )}

          {/* Featured Products */}
          {products.length > 0 && (
            <section className="mb-16">
              <div className="flex items-end justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-heading text-2xl sm:text-3xl text-[#faf4f0]">
                    Popular Chocolate Gifts in Vengara
                  </h2>
                  <p className="font-sans text-xs sm:text-sm text-[#d0c4b8]/80 mt-1">
                    Order online for quick dispatch across Malappuram, Kerala, and India.
                  </p>
                </div>
                <Link
                  href="/shop"
                  className="font-sans text-xs uppercase tracking-wider font-semibold text-[#fb0b88] hover:underline shrink-0"
                >
                  View All
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          )}

          {/* Local FAQs */}
          <section className="max-w-3xl">
            <h2 className="font-heading text-2xl sm:text-3xl text-[#faf4f0] mb-6">
              Frequently Asked Questions — Vengara Chocolate Store
            </h2>
            <div className="space-y-3">
              {vengaraFaqs.map((faq) => (
                <div key={faq.question} className="rounded-sm bg-[#1f110c] p-5">
                  <h3 className="font-pally text-base text-[#faf4f0] mb-2">
                    {faq.question}
                  </h3>
                  <p className="font-sans text-xs sm:text-sm text-[#d0c4b8]/80 leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </Container>
      </main>

      <Footer categories={categories} />
    </div>
  );
}
