import type { Metadata } from "next";
import Link from "next/link";
import {
  ChevronRight,
  Globe,
  Gift,
  MapPin,
  Truck,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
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

const PAGE_URL = `${SITE_URL}/chocolate-shop-kerala`;

export const metadata: Metadata = {
  title: "Chocolate Shop in Kerala & India — Send Sweet Gift Hampers Worldwide",
  description:
    "Order handcrafted chocolates & luxury sweet gift hampers from AJVAS Chocolates, Kerala. Malayalis worldwide (UAE, UK, USA, Qatar, Saudi, Canada) send personalized gifts across Kerala & India.",
  keywords: [
    "chocolate shop in Kerala",
    "best chocolate shop in Kerala",
    "online chocolate shop Kerala",
    "chocolate shop in India",
    "send chocolates to Kerala",
    "send sweet gift hampers to Kerala",
    "send gifts to Kerala from Dubai UAE",
    "send gifts to Kerala from UK USA Canada",
    "NRI gift delivery Kerala",
    "sweet gifting Kerala",
    "all sweet giftings Kerala",
    "chocolate gift hampers Malappuram Kochi Kozhikode Trivandrum",
    "AJVAS Chocolates Kerala",
  ],
  alternates: {
    canonical: PAGE_URL,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: PAGE_URL,
    siteName: BRAND_NAME,
    title: `Chocolate Shop in Kerala & India — Order Worldwide, Deliver Across Kerala | ${BRAND_NAME}`,
    description:
      "Kerala's luxury chocolate shop & online sweet gifting store. Order personalized chocolate gift hampers from anywhere in the world for delivery across all 14 Kerala districts & India.",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "AJVAS Chocolates — Best Chocolate Shop in Kerala & Online Sweet Gifting Store in India",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `Chocolate Shop in Kerala & India — Send Sweet Gift Hampers | ${BRAND_NAME}`,
    description:
      "Order luxury chocolate gift hampers & sweet giftings from anywhere in the world for fast delivery across Kerala & India.",
    images: [DEFAULT_OG_IMAGE],
  },
};

const keralaDistricts = [
  "Malappuram (Vengara, Kottakkal, Tirur, Manjeri)",
  "Kozhikode (Calicut)",
  "Ernakulam (Kochi)",
  "Thrissur",
  "Thiruvananthapuram (Trivandrum)",
  "Kannur",
  "Kottayam",
  "Palakkad",
  "Kollam",
  "Alappuzha",
  "Kasaragod",
  "Wayanad",
  "Pathanamthitta",
  "Idukki",
];

const globalSteps = [
  {
    step: "01",
    title: "Pick Your Sweet Gift Hamper",
    description:
      "Browse luxury chocolate boxes, trolley hampers, and sweet gifting collections from anywhere in the world — UAE, Saudi Arabia, Qatar, Oman, Kuwait, UK, USA, Canada, Europe, or Australia.",
  },
  {
    step: "02",
    title: "Personalize Your Message",
    description:
      "Select the celebration (Birthday, Wedding, Nikah, Anniversary, Eid, Onam, Christmas, or Custom) and add a heartfelt personal note packed right inside the gift box.",
  },
  {
    step: "03",
    title: "Fast Kerala & Pan-India Delivery",
    description:
      "Enter your family's Kerala or India delivery address, pay securely online, and receive live dispatch & courier tracking updates straight on WhatsApp.",
  },
];

const keralaFaqs = [
  {
    question:
      "Can Malayalis living abroad (UAE, Dubai, UK, USA, Qatar, Saudi, Canada) order chocolates for delivery in Kerala?",
    answer:
      "Yes! AJVAS Chocolates is built for Malayalis worldwide and families across India. You can order online from anywhere in the globe, add a personal celebration note, enter your loved one's address anywhere in Kerala or India, and we pack and deliver your sweet gift hamper safely to their doorstep.",
  },
  {
    question: "Which districts in Kerala and cities in India do you deliver to?",
    answer:
      "Dispatched from our chocolate studio in Vengara, Malappuram, we deliver across all 14 districts of Kerala — including Malappuram, Kozhikode, Kochi (Ernakulam), Thrissur, Kannur, Thiruvananthapuram, Kottayam, Palakkad, Kollam, Alappuzha, Kasaragod, Wayanad, Pathanamthitta, and Idukki — as well as Tamil Nadu, Karnataka, Bengaluru, Chennai, Mumbai, Delhi, Hyderabad, and serviceable PIN codes across India.",
  },
  {
    question: "What sweet gifting items and chocolate hampers do you offer?",
    answer:
      "Gifting is at the heart of AJVAS Chocolates. We curate luxury chocolate box hampers, grand trolley hampers, keepsake sweet gift boxes, assorted confections, and customized hampers for birthdays, weddings, nikah favours, engagements, anniversaries, Eid, Onam, Vishu, Christmas, Diwali, housewarmings, and corporate gifting.",
  },
  {
    question: "How long does online chocolate delivery take across Kerala and India?",
    answer:
      "Deliveries across Kerala typically arrive within 1 to 5 working days, while pan-India courier deliveries arrive safely in 2 to 7 working days with protective packaging and tracking updates.",
  },
];

export default async function KeralaChocolateShopPage() {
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
        name: "Chocolate Shop in Kerala",
        item: PAGE_URL,
      },
    ],
  };

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "AJVAS Chocolates — Chocolate Shop in Kerala & Online Sweet Gifting in India",
    url: PAGE_URL,
    description:
      "Order luxury chocolate gift hampers and sweet giftings online from anywhere in the world for delivery across all 14 districts of Kerala and pan-India.",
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
    mainEntity: keralaFaqs.map((item) => ({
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
                Chocolate Shop in Kerala
              </li>
            </ol>
          </nav>

          {/* Hero Banner */}
          <section className="rounded-sm bg-gradient-to-br from-[#2a100b] via-[#1b0d09] to-[#120805] border border-amber-200/10 p-6 sm:p-10 lg:p-12 mb-12 sm:mb-16">
            <span className="inline-flex items-center gap-1.5 font-sans text-xs uppercase tracking-widest font-semibold text-[#fb0b88] mb-3">
              <Globe className="w-3.5 h-3.5" />
              Kerala, India • Order Worldwide for Family Back Home
            </span>
            <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl text-[#faf4f0] leading-tight mb-4 max-w-4xl">
              Kerala&apos;s Luxury{" "}
              <span className="text-amber-200 font-normal">
                Chocolate Shop &amp; Sweet Gifting Store
              </span>
            </h1>
            <p className="font-sans text-sm sm:text-base text-[#d0c4b8]/90 leading-relaxed max-w-3xl mb-7">
              Searching for a trusted <strong>chocolate shop in Kerala</strong> or an{" "}
              <strong>online chocolate shop in India</strong> for unforgettable{" "}
              <strong>sweet gifting</strong>? Rooted in Vengara, Malappuram,{" "}
              <strong>AJVAS Chocolates</strong> helps families across India and{" "}
              <strong>Malayalis around the world</strong> (UAE, Dubai, Saudi Arabia,
              Qatar, Oman, Kuwait, UK, USA, Canada, Europe &amp; Australia) send
              handcrafted chocolate gift hampers and luxury sweet giftings straight to
              loved ones anywhere in Kerala and India.
            </p>
            <div className="flex flex-wrap items-center gap-3.5">
              <Link
                href="/shop"
                className="inline-flex items-center justify-center rounded-sm bg-[#fb0b88] hover:bg-[#d90974] px-7 py-3 font-sans text-xs font-bold uppercase tracking-[0.16em] text-white transition-colors"
              >
                Shop Sweet Gift Hampers
              </Link>
              <Link
                href="/chocolate-gifting"
                className="inline-flex items-center justify-center rounded-sm border border-amber-200/30 hover:border-[#fb0b88] px-6 py-3 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-amber-200 hover:text-white transition-colors"
              >
                Explore All Sweet Giftings
              </Link>
            </div>
          </section>

          {/* How Global Malayalis Order */}
          <section className="mb-14 sm:mb-16">
            <div className="max-w-2xl mb-6">
              <span className="font-sans text-xs uppercase tracking-widest font-semibold text-[#fb0b88] block mb-2">
                Send Sweet Gifts to Kerala From Anywhere
              </span>
              <h2 className="font-heading text-2xl sm:text-3xl text-[#faf4f0]">
                Order From Abroad, Delivered With Love Across Kerala &amp; India
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {globalSteps.map((item) => (
                <div key={item.step} className="rounded-sm bg-[#1f110c] p-6">
                  <span className="font-heading text-2xl text-amber-200 font-bold block mb-2">
                    {item.step}
                  </span>
                  <h3 className="font-pally text-lg text-[#faf4f0] mb-2">
                    {item.title}
                  </h3>
                  <p className="font-sans text-xs sm:text-sm text-[#d0c4b8]/80 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Why AJVAS for Sweet Gifting */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-14 sm:mb-16">
            <div className="rounded-sm bg-[#1f110c] p-6">
              <Gift className="w-6 h-6 text-[#fb0b88] mb-3" />
              <h2 className="font-pally text-lg text-[#faf4f0] mb-2">
                All Items of Sweet Gifting
              </h2>
              <p className="font-sans text-xs sm:text-sm text-[#d0c4b8]/80 leading-relaxed">
                Gifting is our specialty — luxury chocolate box hampers, grand trolley
                hampers, keepsake assortments, and customized celebration hampers for
                every joyful moment.
              </p>
            </div>
            <div className="rounded-sm bg-[#1f110c] p-6">
              <Sparkles className="w-6 h-6 text-amber-200 mb-3" />
              <h2 className="font-pally text-lg text-[#faf4f0] mb-2">
                Kerala Festivals &amp; Celebrations
              </h2>
              <p className="font-sans text-xs sm:text-sm text-[#d0c4b8]/80 leading-relaxed">
                Perfect for Eid, Onam, Vishu, Christmas, Diwali, birthdays, nikah &amp;
                wedding favours, anniversaries, housewarmings, and corporate gifting.
              </p>
            </div>
            <div className="rounded-sm bg-[#1f110c] p-6">
              <Truck className="w-6 h-6 text-[#fb0b88] mb-3" />
              <h2 className="font-pally text-lg text-[#faf4f0] mb-2">
                Pan-Kerala &amp; Pan-India Courier
              </h2>
              <p className="font-sans text-xs sm:text-sm text-[#d0c4b8]/80 leading-relaxed">
                Fast 1–5 working day delivery across Kerala and 2–7 working day shipping
                across India with protective packaging and WhatsApp dispatch updates.
              </p>
            </div>
          </section>

          {/* All 14 Districts Delivery Coverage */}
          <section className="rounded-sm bg-[#1f110c] p-6 sm:p-8 mb-14 sm:mb-16">
            <div className="flex items-center gap-2 text-[#fb0b88] mb-2">
              <MapPin className="w-4 h-4" />
              <span className="font-sans text-xs uppercase tracking-widest font-semibold">
                All-Kerala &amp; Pan-India Reach
              </span>
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl text-[#faf4f0] mb-3">
              Delivering Sweet Gift Hampers Across All 14 Districts of Kerala
            </h2>
            <p className="font-sans text-xs sm:text-sm text-[#d0c4b8]/80 mb-5 max-w-3xl leading-relaxed">
              Crafted at our flagship studio in{" "}
              <Link
                href="/chocolate-shop-vengara"
                className="text-amber-200 hover:text-[#fb0b88] underline underline-offset-4"
              >
                Vengara, Malappuram
              </Link>
              , our chocolate gift hampers reach every corner of Kerala and major cities
              across India including Bengaluru, Chennai, Mumbai, Delhi, Hyderabad, and Pune.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {keralaDistricts.map((district) => (
                <div
                  key={district}
                  className="flex items-center gap-2 rounded-sm bg-[#120805]/70 px-3.5 py-2.5 text-xs text-[#faf4f0]/90 font-sans"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                  <span>{district}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Categories Links */}
          {categories.length > 0 && (
            <section className="mb-12">
              <h2 className="font-heading text-2xl sm:text-3xl text-[#faf4f0] mb-4">
                Shop Sweet Gifting Collections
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
                  href="/chocolate-shop-vengara"
                  className="rounded-sm bg-[#1f110c] hover:bg-[#fb0b88] border border-amber-200/15 px-4 py-2 font-sans text-xs uppercase tracking-wider font-semibold text-amber-200 hover:text-white transition-colors"
                >
                  Vengara Flagship Store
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
                    Bestselling Sweet Gift Hampers in Kerala
                  </h2>
                  <p className="font-sans text-xs sm:text-sm text-[#d0c4b8]/80 mt-1">
                    Order online from anywhere in the world for Kerala &amp; India delivery.
                  </p>
                </div>
                <Link
                  href="/shop"
                  className="font-sans text-xs uppercase tracking-wider font-semibold text-[#fb0b88] hover:underline shrink-0"
                >
                  View Full Catalog
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          )}

          {/* FAQs */}
          <section className="max-w-3xl">
            <h2 className="font-heading text-2xl sm:text-3xl text-[#faf4f0] mb-6">
              Frequently Asked Questions — Ordering Chocolates in Kerala &amp; From Abroad
            </h2>
            <div className="space-y-3">
              {keralaFaqs.map((faq) => (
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
