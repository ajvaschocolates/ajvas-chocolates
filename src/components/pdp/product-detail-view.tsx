"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Product } from "@/types/catalog";
import { Container } from "@/components/ui/container";
import { ProductGallery } from "./product-gallery";
import { ProductInfo } from "./product-info";
import { ProductActions } from "./product-actions";
import { ProductPackageSpecs } from "./product-package-specs";
import { ProductDeliveryEstimate } from "./product-delivery-estimate";

import { RelatedProductsSection } from "./related-products-section";
import { HomeReveal, HomeStagger, HomeStaggerItem } from "@/components/home/home-motion";
import { slugifyCategoryName } from "@/lib/seo";
import { GiftPurposeConfig } from "@/types/gift-purpose";

interface ProductDetailViewProps {
  product: Product;
  relatedProducts?: Product[];
  giftPurposeConfig?: GiftPurposeConfig;
}

const crumbLink =
  "hover:text-[#fb0b88] transition-colors focus-visible:outline-none rounded-sm";

const sectionLabel =
  "mb-2 font-pally text-[11px] font-semibold uppercase tracking-[0.2em] text-[#d9b8ab]/70";

export function ProductDetailView({
  product,
  relatedProducts,
  giftPurposeConfig,
}: ProductDetailViewProps) {
  return (
    <>
      <section className="relative w-full overflow-hidden [&_*]:!border-0 [&_*]:!ring-0 bg-[#260403] pt-24 sm:pt-28 lg:pt-32 pb-12 sm:pb-16 text-[#faf4f0]">
        {/* Background: deep maroon with a soft warm glow behind the product image */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_28%_55%,#5a1a10_0%,#3a0b07_35%,#260403_65%,#190201_100%)]"
        />

        <Container>
          <div className="relative">
            {/* Breadcrumbs - hidden on mobile */}
            <HomeReveal immediate distance={10} duration={0.45}>
            <nav aria-label="Breadcrumb" className="hidden sm:block mb-6 sm:mb-8">
              <ol className="flex flex-wrap items-center gap-1.5 sm:gap-2 font-sans text-[10px] uppercase tracking-[0.16em] text-[#d9b8ab]/70">
                <li>
                  <Link href="/" className={crumbLink}>
                    Home
                  </Link>
                </li>
                <li aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5 text-[#7a3a2c]" />
                </li>
                <li>
                  <Link href="/shop" className={crumbLink}>
                    Shop
                  </Link>
                </li>
                {product.category && (
                  <>
                    <li aria-hidden="true">
                      <ChevronRight className="h-3.5 w-3.5 text-[#7a3a2c]" />
                    </li>
                    <li>
                      <Link
                        href={`/shop/${slugifyCategoryName(product.category.name)}`}
                        className={crumbLink}
                      >
                        {product.category.name}
                      </Link>
                    </li>
                  </>
                )}
                <li aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5 text-[#7a3a2c]" />
                </li>
                <li
                  className="max-w-[200px] truncate font-semibold text-[#faf4f0] sm:max-w-xs"
                  aria-current="page"
                >
                  {product.name}
                </li>
              </ol>
            </nav>
            </HomeReveal>

            {/* Two columns: image left (col-span-7), compact details right (col-span-5) */}
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
              {/* Left: Product Image Gallery */}
              <div className="lg:col-span-7">
                <div className="overflow-hidden rounded-sm">
                  <ProductGallery images={product.images} productName={product.name} />
                </div>
              </div>

              {/* Right: Info, specs, quantity + buttons, delivery */}
              <HomeStagger
                immediate
                staggerDelay={0.07}
                delayChildren={0.05}
                className="flex flex-col gap-4 lg:col-span-5 lg:max-w-md"
              >
                <HomeStaggerItem distance={14} duration={0.5}>
                  <ProductInfo product={product} />
                </HomeStaggerItem>

                {Boolean(
                  (product.length_cm && product.width_cm && product.height_cm) ||
                  (product.show_weight !== false && product.weight_grams && product.weight_grams > 0)
                ) && (
                  <HomeStaggerItem distance={12} duration={0.5}>
                    <h2 className={sectionLabel}>Product Specifications</h2>
                    <ProductPackageSpecs
                      weightGrams={product.weight_grams}
                      showWeight={product.show_weight}
                      lengthCm={product.length_cm}
                      widthCm={product.width_cm}
                      heightCm={product.height_cm}
                    />
                  </HomeStaggerItem>
                )}
                <HomeStaggerItem distance={12} duration={0.5}>
                  <h2 className={sectionLabel}>Delivery</h2>
                  <ProductDeliveryEstimate />
                </HomeStaggerItem>
                <HomeStaggerItem distance={12} duration={0.5}>
                  <ProductActions
                    product={product}
                    giftPurposeConfig={giftPurposeConfig}
                  />
                </HomeStaggerItem>

                {/* Helpful Internal Information & Navigation Links */}
                <HomeStaggerItem distance={10} duration={0.45}>
                <div className="pt-4 border-t border-[#3d1c12]/70 flex flex-col gap-2.5 font-sans text-xs text-[#d0c4b8]/80">
                  {product.category && (
                    <Link
                      href={`/shop/${slugifyCategoryName(product.category.name)}`}
                      className="inline-flex items-center gap-1.5 text-[#fb0b88] hover:underline focus-visible:outline-none"
                    >
                      <span>Explore all confections in <strong className="font-semibold text-white">{product.category.name}</strong></span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 text-[#d0c4b8]/70 pt-1">
                    <Link
                      href="/care-instructions"
                      className="hover:text-[#fb0b88] transition-colors underline-offset-4 hover:underline"
                    >
                      Storage & Care Guide
                    </Link>
                    <span aria-hidden="true">•</span>
                    <Link
                      href="/shipping-delivery"
                      className="hover:text-[#fb0b88] transition-colors underline-offset-4 hover:underline"
                    >
                      Courier Policy
                    </Link>
                    <span aria-hidden="true">•</span>
                    <Link
                      href="/shop"
                      className="hover:text-[#fb0b88] transition-colors underline-offset-4 hover:underline"
                    >
                      Full Catalog
                    </Link>
                  </div>
                </div>
                </HomeStaggerItem>
              </HomeStagger>
            </div>
          </div>
        </Container>
      </section>

      {/* Related Products Section */}
      <RelatedProductsSection products={relatedProducts} />
    </>
  );
}
