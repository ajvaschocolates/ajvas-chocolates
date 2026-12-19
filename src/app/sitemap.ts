import type { MetadataRoute } from "next";
import { SITE_URL, slugifyCategoryName } from "@/lib/seo";
import { getActiveProducts, getActiveCategories } from "@/lib/supabase/catalog";

// Revalidate sitemap every 10 minutes so newly added products and categories appear quickly
export const revalidate = 600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/shop`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/chocolate-shop-kerala`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/chocolate-gifting`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/chocolate-shop-vengara`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/faq`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.65,
    },
    {
      url: `${SITE_URL}/care-instructions`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/shipping-delivery`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/refund-returns`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/privacy-policy`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/terms-conditions`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3,
    },
  ];

  try {
    const [products, categories] = await Promise.all([
      getActiveProducts(1000),
      getActiveCategories(),
    ]);

    const categoryRoutes: MetadataRoute.Sitemap = categories.map((category) => {
      const catImages = category.image_url?.trim()
        ? [category.image_url.trim()]
        : undefined;
      return {
        url: `${SITE_URL}/shop/${slugifyCategoryName(category.name)}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.85,
        ...(catImages ? { images: catImages } : {}),
      };
    });

    const productRoutes: MetadataRoute.Sitemap = products
      .filter((product) => Boolean(product.slug))
      .map((product) => {
        const rawDate = product.updated_at || product.created_at;
        const parsedDate = rawDate ? new Date(rawDate) : undefined;
        const validDate =
          parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate : undefined;

        const productImages = (product.images || [])
          .map((img) => img.image_url?.trim())
          .filter((url): url is string => Boolean(url && url.startsWith("http")));

        return {
          url: `${SITE_URL}/products/${product.slug}`,
          ...(validDate ? { lastModified: validDate } : {}),
          changeFrequency: "weekly",
          priority: 0.85,
          ...(productImages.length > 0 ? { images: productImages } : {}),
        };
      });

    return [...staticRoutes, ...categoryRoutes, ...productRoutes];
  } catch (error) {
    console.error("Error generating dynamic sitemap entries:", error);
    return staticRoutes;
  }
}
