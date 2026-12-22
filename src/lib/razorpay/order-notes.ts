/**
 * Compact serializer/parser for storing order item & pricing snapshots inside
 * Razorpay order `notes` (limit: max 15 keys, max 256 chars per value).
 *
 * This guarantees that even when the Razorpay server-to-server webhook arrives
 * before the browser callback—or if the customer closes their browser right after
 * paying—the webhook still has the exact product IDs, quantities, prices,
 * shipping, and gift personalization details needed to create `order_items`.
 */

export interface CompactOrderItemNote {
  productId: string;
  quantity: number;
  unitPrice: number;
  giftBoxId?: string;
}

export interface CompactPricingNote {
  subtotal: number;
  shippingAmount: number;
  giftPurposeFee: number;
  totalWeightGrams: number;
}

const MAX_NOTE_VALUE_LEN = 250;
const ITEM_NOTE_KEYS = ["items_0", "items_1"] as const;

/**
 * Encodes resolved checkout items into at most two Razorpay note entries (`items_0`, `items_1`).
 * Format per item: `<productId>~<quantity>~<unitPrice>` separated by `;`.
 */
export function encodeOrderItemsForRazorpayNotes(
  items: CompactOrderItemNote[]
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!Array.isArray(items) || items.length === 0) return result;

  let chunkIdx = 0;
  let current = "";

  for (const item of items) {
    if (chunkIdx >= ITEM_NOTE_KEYS.length) break;
    const productId = (item.productId || "").trim();
    if (!productId) continue;
    const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
    const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
    const giftBoxId = (item.giftBoxId || "").trim();
    const token = giftBoxId
      ? `${productId}~${qty}~${unitPrice}~${giftBoxId}`
      : `${productId}~${qty}~${unitPrice}`;

    if (token.length > MAX_NOTE_VALUE_LEN) continue;

    const candidate = current ? `${current};${token}` : token;
    if (candidate.length <= MAX_NOTE_VALUE_LEN) {
      current = candidate;
    } else {
      if (current) {
        result[ITEM_NOTE_KEYS[chunkIdx]] = current;
        chunkIdx++;
      }
      if (chunkIdx < ITEM_NOTE_KEYS.length) {
        current = token;
      } else {
        current = "";
      }
    }
  }

  if (current && chunkIdx < ITEM_NOTE_KEYS.length) {
    result[ITEM_NOTE_KEYS[chunkIdx]] = current;
  }

  return result;
}

/**
 * Parses `items_0` / `items_1` entries from Razorpay order/payment notes back into items.
 */
export function parseOrderItemsFromRazorpayNotes(
  notes: Record<string, unknown> | null | undefined
): CompactOrderItemNote[] {
  if (!notes || typeof notes !== "object") return [];

  const parsed: CompactOrderItemNote[] = [];

  for (const key of ITEM_NOTE_KEYS) {
    const raw = notes[key];
    if (typeof raw !== "string" || !raw.trim()) continue;

    const entries = raw.split(";").filter(Boolean);
    for (const entry of entries) {
      const parts = entry.split("~");
      if (parts.length < 2) continue;

      const productId = parts[0].trim();
      const quantity = parseInt(parts[1], 10);
      const unitPrice = parts.length >= 3 ? parseFloat(parts[2]) : NaN;
      const giftBoxId = parts.length >= 4 && parts[3].trim() ? parts[3].trim() : undefined;

      if (!productId || !Number.isInteger(quantity) || quantity <= 0 || quantity > 99) {
        continue;
      }

      parsed.push({
        productId,
        quantity,
        unitPrice: Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0,
        ...(giftBoxId ? { giftBoxId } : {}),
      });
    }
  }

  return parsed;
}

/**
 * Encodes subtotal, shipping, gift fee, and total weight into a single compact Razorpay note value.
 */
export function encodePricingForRazorpayNote(pricing: CompactPricingNote): string {
  const s = Number.isFinite(pricing.subtotal) ? pricing.subtotal : 0;
  const sh = Number.isFinite(pricing.shippingAmount) ? pricing.shippingAmount : 0;
  const f = Number.isFinite(pricing.giftPurposeFee) ? pricing.giftPurposeFee : 0;
  const w = Number.isFinite(pricing.totalWeightGrams) ? Math.round(pricing.totalWeightGrams) : 500;
  return `${s}|${sh}|${f}|${w}`;
}

/**
 * Parses compact pricing string (`subtotal|shipping|fee|weight`) from Razorpay notes.
 */
export function parsePricingFromRazorpayNote(
  notes: Record<string, unknown> | null | undefined
): CompactPricingNote | null {
  if (!notes || typeof notes !== "object") return null;
  const raw = notes.pricing;
  if (typeof raw !== "string" || !raw.trim()) return null;

  const parts = raw.split("|");
  if (parts.length < 4) return null;

  const subtotal = parseFloat(parts[0]);
  const shippingAmount = parseFloat(parts[1]);
  const giftPurposeFee = parseFloat(parts[2]);
  const totalWeightGrams = parseInt(parts[3], 10);

  if (
    !Number.isFinite(subtotal) ||
    !Number.isFinite(shippingAmount) ||
    !Number.isFinite(giftPurposeFee) ||
    !Number.isFinite(totalWeightGrams)
  ) {
    return null;
  }

  return {
    subtotal: Math.max(0, subtotal),
    shippingAmount: Math.max(0, shippingAmount),
    giftPurposeFee: Math.max(0, giftPurposeFee),
    totalWeightGrams: Math.max(1, totalWeightGrams),
  };
}
