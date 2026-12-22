/**
 * Shared weight calculation and formatting helpers for storefront & checkout.
 */

export interface WeightCalculableItem {
  productId: string;
  quantity: number;
  weightGrams?: number | null;
  showWeight?: boolean;
}

export interface ProductWeightOverride {
  weightGrams: number;
  showWeight: boolean;
}

/**
 * Computes the cumulative visible weight in grams across all order items.
 * - Excludes any product where weight display is disabled (`showWeight === false`).
 * - Sums `weightGrams * quantity` for all weight-enabled products with weight > 0.
 * - Returns `0` when no items have weight enabled (so the UI hides the weight badge).
 */
export function calculateCumulativeVisibleWeightGrams(
  items: WeightCalculableItem[],
  liveOverrides?: Record<string, ProductWeightOverride>
): number {
  if (!Array.isArray(items) || items.length === 0) return 0;

  return items.reduce((total, item) => {
    const qty = Number(item.quantity) || 0;
    if (qty <= 0) return total;

    const live = liveOverrides?.[item.productId];
    const isWeightVisible = live
      ? live.showWeight !== false
      : item.showWeight !== false;

    if (!isWeightVisible) {
      return total;
    }

    const rawWeight = live ? live.weightGrams : item.weightGrams;
    const unitWeight = Number(rawWeight);

    if (!Number.isFinite(unitWeight) || unitWeight <= 0) {
      return total;
    }

    return total + Math.round(unitWeight) * qty;
  }, 0);
}

/**
 * Formats a positive gram value cleanly for display:
 * - < 1000 g -> e.g. "500 g", "750 g"
 * - >= 1000 g -> e.g. "1 kg", "1.25 kg", "1.5 kg"
 */
export function formatWeightGrams(grams: number): string | null {
  if (!Number.isFinite(grams) || grams <= 0) return null;
  const rounded = Math.round(grams);
  if (rounded >= 1000) {
    const kg = parseFloat((rounded / 1000).toFixed(2));
    return `${kg} kg`;
  }
  return `${rounded} g`;
}
