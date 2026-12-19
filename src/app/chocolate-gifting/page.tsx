import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Gift, Heart, PartyPopper, Briefcase } from "lucide-react";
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

const PAGE_URL = `${SITE_URL}/chocolate-gifting`;

export const metadata: Metadata = {
  title: "Online Chocolate & Sweet Gifting — Luxury Gift Hampers in Kerala & India",
  description:
    "Send luxury chocolate & sweet gift hampers across Kerala and India from anywhere in the world. Personalized sweet gifting for birthdays, weddings, Eid, Onam, Christmas & corporate events.",
  keywords: [
    "chocolate gifting",
    "online chocolate gifting",
    "sweet gifting",
    "online sweet gifting Kerala",
    "sweet gift hampers India",
    "all sweet giftings",
    "chocolate gift hampers",
    "luxury gift hampers Kerala",
    "send sweet gifts to Kerala from abroad",
    "personalized chocolate gifts",
    "birthday chocolate gift hampers",
    "wedding chocolate favours Kerala",
    "Eid Onam Christmas gift hampers Kerala",
    "corporate chocolate gifting India",
    "send chocolates online India",
  ],
  alternates: {
    canonical: PAGE_URL,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: PAGE_URL,
    siteName: BRAND_NAME,
    title: `Online Chocolate & Sweet Gifting — Luxury Gift Hampers | ${BRAND_NAME}`,
    description:
      "Send personalized chocolate & sweet gift hampers, keepsake boxes, and curated confections across Kerala and India from anywhere in the world.",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "AJVAS Chocolates — Online Chocolate & Sweet Gifting Hampers in Kerala & India",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `Online Chocolate & Sweet Gifting — Luxury Gift Hampers | ${BRAND_NAME}`,
    description:
      "Send personalized chocolate & sweet gift hampers across Kerala and India from anywhere in the world.",
    images: [DEFAULT_OG_IMAGE],
  },
};

const giftingOccasions = [
  {
    icon: PartyPopper,
    title: "Birthday & Milestone Hampers",
    description:
      "Surprise loved ones with keepsake chocolate gift boxes and customized birthday messages delivered right to their doorstep.",
  },
  {
    icon: Heart,
    title: "Wedding, Nikah & Anniversary Gifts",
    description:
      "Elegant ribboned chocolate hampers and return favours curated for engagements, weddings, and romantic milestones.",
  },
  {
    icon: Gift,
    title: "Festive Gift Hampers",
    description:
      "Celebrate Eid, Onam, Diwali, Christmas, and New Year with handcrafted chocolate assortments packed for memorable unboxing.",
  },
  {
    icon: Briefcase,
    title: "Corporate Chocolate Gifting",
    description:
      "Impress clients, partners, and teams with premium chocolate hampers and custom gifting solutions across India.",
  },
];

const giftingFaqs = [
  {
    question: "How does online chocolate & sweet gifting work at AJVAS Chocolates?",
    answer:
      "Choose your favourite chocolate or sweet gift hamper from our online store, add an optional personalized gift message and occasion on the product page, enter the recipient's shipping address anywhere in Kerala or India, and pay securely online from anywhere in the world.",
  },
  {
    question: "Can I order sweet gift hampers from abroad (UAE, UK, USA, Qatar, Saudi) for family in Kerala?",
    answer:
      "Yes! Malayalis and families living anywhere in the world can easily place sweet gifting orders online on AJVAS Chocolates for direct doorstep delivery across all 14 districts of Kerala and pan-India.",
  },
  {
    question: "Can I personalize my chocolate gift hamper with a custom message?",
    answer:
      "Yes! Every product supports a personalized gift note, and you can choose your gifting occasion (such as Birthday, Anniversary, Wedding, Eid, Onam, or Custom Occasion) so your hamper arrives feeling genuinely thoughtful.",
  },
  {
    question: "Do you deliver chocolate & sweet gift hampers all over Kerala and India?",
    answer:
      "Yes. Dispatched from our chocolate studio in Vengara, Malappuram, Kerala, we deliver across all 14 Kerala districts (typically 1–5 working days), Tamil Nadu, Karnataka, and all serviceable Indian PIN codes (2–7 working days).",
  },
];

export default async function ChocolateGiftingPage() {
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
        name: "Online Chocolate Gifting & Gift Hampers",
        item: PAGE_URL,
      },
    ],
  };

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Online Chocolate Gifting & Luxury Gift Hampers",
    url: PAGE_URL,
    description:
      "Explore personalized chocolate gift hampers, keepsake boxes, and curated confections for online chocolate gifting across India.",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: products.length,
      itemListElement: products.map((product, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${SITE_URL}/products/${product.slug}`,
        name: product.name,
      })),
    },
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: giftingFaqs.map((item) => ({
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
      <JsonLd data={[breadcrumbSchema, collectionSchema, faqSchema]} />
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
                Online Chocolate Gifting
              </li>
            </ol>
          </nav>

          {/* Hero */}
          <section className="rounded-sm bg-gradient-to-br from-[#2a100b] via-[#1b0d09] to-[#120805] border border-amber-200/10 p-6 sm:p-10 lg:p-12 mb-12 sm:mb-16">
            <span className="font-sans text-xs uppercase tracking-widest font-semibold text-[#fb0b88] block mb-3">
              All Sweet Giftings • Order Worldwide, Deliver Across Kerala &amp; India
            </span>
            <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl text-[#faf4f0] leading-tight mb-4 max-w-3xl">
              Online Chocolate &amp; Sweet Gifting{" "}
              <span className="text-amber-200 font-normal">
                Gift Hampers
              </span>
            </h1>
            <p className="font-sans text-sm sm:text-base text-[#d0c4b8]/90 leading-relaxed max-w-2xl mb-7">
              Gifting is at the heart of <strong>AJVAS Chocolates</strong>. Our{" "}
              <strong>chocolate shop in Kerala</strong> and{" "}
              <strong>online store in India</strong> curates all items of{" "}
              <strong>sweet gifting</strong> — handcrafted chocolates, luxury
              presentation boxes, and personalized{" "}
              <strong>gift hampers</strong> packed in Vengara, Malappuram and
              delivered across Kerala and India for customers ordering locally or
              from anywhere in the world.
            </p>
            <div className="flex flex-wrap items-center gap-3.5">
              <Link
                href="/shop"
                className="inline-flex items-center justify-center rounded-sm bg-[#fb0b88] hover:bg-[#d90974] px-7 py-3 font-sans text-xs font-bold uppercase tracking-[0.16em] text-white transition-colors"
              >
                Explore All Sweet Gift Hampers
              </Link>
              <Link
                href="/chocolate-shop-kerala"
                className="inline-flex items-center justify-center rounded-sm border border-amber-200/30 hover:border-[#fb0b88] px-6 py-3 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-amber-200 hover:text-white transition-colors"
              >
                Kerala &amp; Worldwide Delivery
              </Link>
              <Link
                href="/chocolate-shop-vengara"
                className="inline-flex items-center justify-center rounded-sm border border-white/15 hover:border-[#fb0b88] px-6 py-3 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-[#d0c4b8] hover:text-white transition-colors"
              >
                Vengara Flagship Store
              </Link>
            </div>
          </section>

          {/* Occasions Grid */}
          <section className="mb-14 sm:mb-16">
            <h2 className="font-heading text-2xl sm:text-3xl text-[#faf4f0] mb-6">
              Chocolate Gift Hampers for Every Occasion
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {giftingOccasions.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="rounded-sm bg-[#1f110c] p-6">
                    <Icon className="w-6 h-6 text-[#fb0b88] mb-3" />
                    <h3 className="font-pally text-base text-[#faf4f0] mb-2">
                      {item.title}
                    </h3>
                    <p className="font-sans text-xs text-[#d0c4b8]/80 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Category Shortcuts */}
          {categories.length > 0 && (
            <section className="mb-12">
              <h2 className="font-heading text-2xl sm:text-3xl text-[#faf4f0] mb-4">
                Shop Gift Hampers by Category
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
              </div>
            </section>
          )}

          {/* Live Products */}
          {products.length > 0 && (
            <section className="mb-16">
              <div className="flex items-end justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-heading text-2xl sm:text-3xl text-[#faf4f0]">
                    Bestselling Chocolate Gift Hampers
                  </h2>
                  <p className="font-sans text-xs sm:text-sm text-[#d0c4b8]/80 mt-1">
                    Personalize with your message and occasion directly on any product page.
                  </p>
                </div>
                <Link
                  href="/shop"
                  className="font-sans text-xs uppercase tracking-wider font-semibold text-[#fb0b88] hover:underline shrink-0"
                >
                  Shop Full Catalog
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          )}

          {/* Gifting FAQs */}
          <section className="max-w-3xl">
            <h2 className="font-heading text-2xl sm:text-3xl text-[#faf4f0] mb-6">
              Online Chocolate Gifting — FAQs
            </h2>
            <div className="space-y-3">
              {giftingFaqs.map((faq) => (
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
