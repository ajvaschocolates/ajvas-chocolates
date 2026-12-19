import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Container } from "@/components/ui/container";
import { getPageSections } from "@/lib/supabase/page-sections";
import { getActiveCategories } from "@/lib/supabase/catalog";
import { SITE_URL, BRAND_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "FAQ — Online Chocolate Delivery & Gift Hampers",
  description:
    "Frequently asked questions about ordering chocolates online from AJVAS Chocolates, Vengara, Malappuram — custom gift hampers, Kerala & pan-India courier delivery, and storage care.",
  alternates: {
    canonical: `${SITE_URL}/faq`,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: `${SITE_URL}/faq`,
    siteName: BRAND_NAME,
    title: `FAQ — Online Chocolate Delivery & Gift Hampers | ${BRAND_NAME}`,
    description:
      "Frequently asked questions about ordering chocolates online from AJVAS Chocolates, Vengara, Malappuram — custom gift hampers, Kerala & pan-India courier delivery, and storage care.",
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: `FAQ — Online Chocolate Delivery & Gift Hampers | ${BRAND_NAME}`,
    description:
      "Frequently asked questions about ordering chocolates online from AJVAS Chocolates, Vengara, Malappuram — custom gift hampers, Kerala & pan-India courier delivery, and storage care.",
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function FAQPage() {
  const [sections, categories] = await Promise.all([
    getPageSections("faq"),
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
        name: "Frequently Asked Questions",
        item: `${SITE_URL}/faq`,
      },
    ],
  };

  const faqSchema =
    sections.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: sections.map((item) => ({
            "@type": "Question",
            name: item.title,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.content,
            },
          })),
        }
      : null;

  const schemas: Array<Record<string, unknown>> = [breadcrumbSchema];
  if (faqSchema) schemas.push(faqSchema);

  return (
    <div className="flex min-h-screen flex-col bg-[#120805] text-[#faf4f0]">
      <JsonLd data={schemas} />
      <Header />
      <main className="flex-1 pt-24 sm:pt-28 pb-16 sm:pb-20">
        <Container>
          <div className="max-w-3xl mx-auto">
            <span className="font-sans text-xs uppercase tracking-widest font-semibold text-[#fb0b88] block mb-3">
              Help Centre
            </span>
            <h1 className="font-pally text-3xl sm:text-4xl text-[#faf4f0] leading-tight mb-4">
              Frequently Asked Questions
            </h1>
            <p className="font-sans text-sm text-[#d0c4b8]/80 leading-relaxed mb-10">
              Can&apos;t find an answer here? Reach out to us on{" "}
              <Link href="/contact" className="text-[#fb0b88] hover:underline">
                our contact page
              </Link>{" "}
              and we&apos;ll be happy to help.
            </p>

            {sections.length > 0 ? (
              <div className="space-y-3">
                {sections.map((item) => (
                  <div key={item.id} className="bg-[#1f110c] rounded-sm p-5">
                    <h2 className="font-pally text-base text-[#faf4f0] mb-2">
                      {item.title}
                    </h2>
                    <p className="font-sans text-xs text-[#d0c4b8]/80 leading-relaxed">
                      {item.content}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-sans text-sm text-[#d0c4b8]/60">
                Content coming soon.
              </p>
            )}
          </div>
        </Container>
      </main>
      <Footer categories={categories} />
    </div>
  );
}
