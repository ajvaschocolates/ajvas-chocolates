import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { ShopCollectionsClient } from "@/components/shop/shop-collections-client";
import { JsonLd } from "@/components/seo/json-ld";
import {
  getActiveCategoriesResult,
  getActiveProductsResult,
} from "@/lib/supabase/catalog";
import { SITE_URL, BRAND_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Chocolates Online Store & Sweet Gift Hampers — Kerala & India",
  description:
    "Shop Kerala's luxury chocolate store online for sweet giftings, chocolate gift hampers & keepsake boxes. Order from anywhere in the world for fast Kerala & pan-India delivery.",
  alternates: {
    canonical: `${SITE_URL}/shop`,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: `${SITE_URL}/shop`,
    siteName: BRAND_NAME,
    title: "Chocolates Online Store & Sweet Gift Hampers — Kerala & India | AJVAS Chocolates",
    description:
      "Shop Kerala's luxury chocolate store online for sweet giftings, chocolate gift hampers & keepsake boxes. Order from anywhere in the world for fast Kerala & pan-India delivery.",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Shop AJVAS Chocolates Online Store & Sweet Gift Hampers in Kerala & India",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Chocolates Online Store & Sweet Gift Hampers — Kerala & India | AJVAS Chocolates",
    description:
      "Shop Kerala's luxury chocolate store online for sweet giftings, chocolate gift hampers & keepsake boxes. Order from anywhere in the world for fast Kerala & pan-India delivery.",
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams?: Promise<{ category?: string; q?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const initialCategory = resolvedParams?.category || null;
  const initialQuery = resolvedParams?.q?.trim() || "";

  const [categoriesRes, productsRes] = await Promise.all([
    getActiveCategoriesResult(),
    getActiveProductsResult(100),
  ]);

  const queryError =
    !categoriesRes.success || !productsRes.success
      ? categoriesRes.error || productsRes.error || "Failed to load catalog records"
      : null;

  const shopUrl = `${SITE_URL}/shop`;

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Shop Chocolates & Gift Hampers",
        item: shopUrl,
      },
    ],
  };

  const collectionPageSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "AJVAS Chocolates Online Store & Gift Hampers",
    url: shopUrl,
    description:
      "Shop luxury chocolate gift hampers, keepsake boxes, and handcrafted chocolates online with Kerala and pan-India courier delivery.",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: productsRes.data.length,
      itemListElement: productsRes.data.slice(0, 30).map((product, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${SITE_URL}/products/${product.slug}`,
        name: product.name,
      })),
    },
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#120805] text-[#faf4f0]">
      <JsonLd data={[breadcrumbSchema, collectionPageSchema]} />
      <Header />
      <main id="main-content" className="flex-1">
        <ShopCollectionsClient
          initialCategories={categoriesRes.data}
          initialProducts={productsRes.data}
          initialCategory={initialCategory}
          initialQuery={initialQuery}
          error={queryError}
        />
      </main>
      <Footer categories={categoriesRes.data} />
    </div>
  );
}
