import type { DiscountType } from "@/types/catalog";

/**
 * Computes the exact customer selling price from original price and discount rules.
 * - For "fixed": subtracts the exact rupee discount (clamped to [0, price]) with no rounding drift.
 * - For "percentage": applies the percentage discount (clamped to [0, 100]) and rounds to the nearest rupee.
 * - For "none" or non-positive discount values: returns the original price unchanged.
 */
export function calculateSellingPrice(
  price: number,
  discountType: DiscountType | string | null | undefined,
  discountValue: number | null | undefined
): number {
  const safePrice = Number(price);
  if (!Number.isFinite(safePrice) || safePrice <= 0) {
    return 0;
  }

  const safeDiscount = Number(discountValue) || 0;
  if (safeDiscount <= 0) {
    return safePrice;
  }

  if (discountType === "fixed") {
    const clamped = Math.min(safePrice, safeDiscount);
    return Math.max(0, Math.round((safePrice - clamped) * 100) / 100);
  }

  if (discountType === "percentage") {
    const clamped = Math.min(100, safeDiscount);
    return Math.max(0, Math.round(safePrice - (safePrice * clamped) / 100));
  }

  return safePrice;
}

/**
 * Returns true when a product has an active discount that lowers the selling price below its original price.
 */
export function hasActiveDiscount(
  price: number,
  discountType: DiscountType | string | null | undefined,
  discountValue: number | null | undefined
): boolean {
  const safePrice = Number(price);
  const safeDiscount = Number(discountValue) || 0;
  if (
    !Number.isFinite(safePrice) ||
    safePrice <= 0 ||
    !discountType ||
    discountType === "none" ||
    safeDiscount <= 0
  ) {
    return false;
  }

  return calculateSellingPrice(safePrice, discountType, safeDiscount) < safePrice;
}

/**
 * Returns the discounted unit price if an active discount exists, otherwise undefined.
 */
export function getDiscountedPriceOrUndefined(
  price: number,
  discountType: DiscountType | string | null | undefined,
  discountValue: number | null | undefined
): number | undefined {
  if (!hasActiveDiscount(price, discountType, discountValue)) {
    return undefined;
  }
  return calculateSellingPrice(price, discountType, discountValue);
}

/**
 * Computes the exact fixed-rupee discount needed to reach a target selling price from an original price.
 */
export function deriveFixedDiscountFromSellingPrice(
  originalPrice: number,
  targetSellingPrice: number
): { discountType: DiscountType; discountValue: number } {
  if (
    !Number.isFinite(originalPrice) ||
    originalPrice <= 0 ||
    !Number.isFinite(targetSellingPrice) ||
    targetSellingPrice < 0 ||
    targetSellingPrice >= originalPrice
  ) {
    return { discountType: "none", discountValue: 0 };
  }

  const diff = Math.round((originalPrice - targetSellingPrice) * 100) / 100;
  if (diff <= 0) {
    return { discountType: "none", discountValue: 0 };
  }

  return { discountType: "fixed", discountValue: diff };
}
