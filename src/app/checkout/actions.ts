"use server";

import {
  calculateStateShippingServer,
  getProductUnitShippingCharge,
  resolveShippingZone,
  StateShippingItemInput,
  resolvePincode,
  getCouriersForPincode,
  calculateShippingRateServer,
} from "@/lib/supabase/shipping";
import { INDIA_STATES_DISTRICTS } from "@/data/india-states-districts";
import { lookupPincode, PincodeLookupResult } from "@/lib/supabase/pincode";
import { AvailableCourier, PincodeResolution, ShippingCalculationResult } from "@/types/checkout";

export interface CheckoutProductMeta {
  weightGrams: number;
  showWeight: boolean;
  /** IDs of currently in-stock gift boxes assigned to this product */
  availableGiftBoxIds: string[];
}

export interface SyncCheckoutMetaResult {
  success: boolean;
  products: Record<string, CheckoutProductMeta>;
}

/**
 * Server Action: Fetches live weight visibility (`show_weight`), `weight_grams`,
 * and currently in-stock assigned gift box IDs for the items in checkout.
 * Ensures Order Summary weight and gift box availability are always authoritative.
 */
export async function syncCheckoutItemsMetaAction(
  productIds: string[]
): Promise<SyncCheckoutMetaResult> {
  try {
    const uniqueIds = Array.from(
      new Set((productIds || []).filter((id) => typeof id === "string" && id.trim().length > 0))
    );
    if (uniqueIds.length === 0) {
      return { success: true, products: {} };
    }

    const supabase = createServiceRoleClient();
    const { data: prodRows, error: prodErr } = await supabase
      .from("products")
      .select("id, weight_grams, show_weight")
      .in("id", uniqueIds);

    if (prodErr || !prodRows) {
      return { success: false, products: {} };
    }

    // Fetch in-stock product gift boxes (gracefully returns empty map if migration 006 not applied)
    const boxesByProduct = new Map<string, string[]>();
    try {
      const { data: boxLinks, error: boxErr } = await supabase
        .from("product_gift_boxes")
        .select(`
          product_id,
          gift_box_id,
          gift_box:gift_boxes!inner (
            id,
            is_in_stock
          )
        `)
        .in("product_id", uniqueIds)
        .eq("gift_box.is_in_stock", true);

      if (!boxErr && Array.isArray(boxLinks)) {
        for (const row of boxLinks as Array<{ product_id: string; gift_box_id: string }>) {
          const list = boxesByProduct.get(row.product_id) || [];
          list.push(row.gift_box_id);
          boxesByProduct.set(row.product_id, list);
        }
      }
    } catch {
      // Ignore if gift_boxes tables don't exist yet
    }

    const products: Record<string, CheckoutProductMeta> = {};
    for (const p of prodRows) {
      products[p.id] = {
        weightGrams: Number(p.weight_grams) || 0,
        showWeight: p.show_weight !== false,
        availableGiftBoxIds: boxesByProduct.get(p.id) || [],
      };
    }

    return { success: true, products };
  } catch (err) {
    console.warn("[Checkout] Failed to sync product metadata:", err);
    return { success: false, products: {} };
  }
}

/**
 * Server Action: Calculates state-based shipping amount for checkout (Rule A - PER_UNIT).
 */
export async function calculateStateShippingAction(
  stateName: string,
  items: StateShippingItemInput[]
): Promise<ShippingCalculationResult> {
  return await calculateStateShippingServer(stateName, items);
}

/* Legacy Server Actions (Preserved for compatibility) */

export async function resolvePincodeAction(pincode: string): Promise<PincodeResolution> {
  return await resolvePincode(pincode);
}

export async function lookupPincodeAction(pincode: string): Promise<PincodeLookupResult> {
  return await lookupPincode(pincode);
}

export async function getCouriersForPincodeAction(pincodeId: string): Promise<AvailableCourier[]> {
  return await getCouriersForPincode(pincodeId);
}

export async function calculateShippingRateAction(
  pincodeId: string,
  courierId: string,
  totalWeightGrams: number
): Promise<ShippingCalculationResult> {
  return await calculateShippingRateServer(pincodeId, courierId, totalWeightGrams);
}

/* =========================================================================
   RAZORPAY ORDER CREATION & PAYMENT VERIFICATION ACTIONS
   ========================================================================= */

import crypto from "crypto";
import { createRazorpayServerClient } from "@/lib/razorpay/client";
import {
  encodeOrderItemsForRazorpayNotes,
  encodePricingForRazorpayNote,
} from "@/lib/razorpay/order-notes";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { GuestCustomerFormData } from "@/types/checkout";
import { CartItem } from "@/types/cart";
import { revalidatePath } from "next/cache";

import {
  getGiftPurposeConfig,
  validateGiftPurposeSelection,
} from "@/lib/supabase/gift-purposes";

export interface CreateRazorpayOrderResult {
  success: boolean;
  orderId?: string;
  amount?: number;
  currency?: string;
  keyId?: string;
  error?: string;
}

export interface VerifyOrderInput {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  customerData: GuestCustomerFormData;
  items: CartItem[];
  subtotal: number;
  shippingAmount: number;
  giftPurpose?: string;
  giftPurposeFee?: number;
  customGiftPurposeDescription?: string;
  giftPurposeDescription?: string;
  totalAmount: number;
}

export interface VerifyOrderResult {
  success: boolean;
  orderId?: string;
  orderNumber?: string;
  error?: string;
}

export interface CreateRazorpayOrderInput {
  amount?: number;
  items?: CartItem[];
  shippingAmount?: number;
  customerData?: GuestCustomerFormData;
  giftPurpose?: string;
  giftPurposeFee?: number;
  customGiftPurposeDescription?: string;
  giftPurposeDescription?: string;
}

const SAFE_RZP_ID_RE = /^[a-zA-Z0-9_]+$/;

function verifyRazorpayPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  receivedSignature: string,
  keySecret: string
): boolean {
  if (
    !razorpayOrderId ||
    !razorpayPaymentId ||
    !receivedSignature ||
    !keySecret ||
    !/^[0-9a-f]+$/i.test(receivedSignature)
  ) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "hex");
  const receivedBuf = Buffer.from(receivedSignature, "hex");

  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

interface ResolvedOrderItemPricing {
  productId: string;
  name: string;
  slug: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  weightGrams: number;
  customization: string | null;
  giftBoxId: string | null;
  giftBoxName: string | null;
  giftBoxImageUrl: string | null;
}

interface AuthoritativeOrderTotalsSuccess {
  ok: true;
  subtotal: number;
  shippingAmount: number;
  giftPurposeFee: number;
  normalizedGiftPurpose: string | null;
  normalizedGiftDescription: string | null;
  totalAmount: number;
  totalWeightGrams: number;
  resolvedItems: ResolvedOrderItemPricing[];
}

interface AuthoritativeOrderTotalsFailure {
  ok: false;
  error: string;
}

async function calculateAuthoritativeOrderTotals(params: {
  items: CartItem[];
  stateName: string;
  giftPurpose?: string;
  customGiftPurposeDescription?: string;
  enforceAvailability: boolean;
}): Promise<AuthoritativeOrderTotalsSuccess | AuthoritativeOrderTotalsFailure> {
  const {
    items,
    stateName,
    giftPurpose,
    customGiftPurposeDescription,
    enforceAvailability,
  } = params;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return { ok: false, error: "Your order must contain at least one item." };
  }

  const cleanState = stateName?.trim() || "";
  const validStateEntry = INDIA_STATES_DISTRICTS.find(
    (s) => s.state.toLowerCase() === cleanState.toLowerCase()
  );
  if (!validStateEntry) {
    return { ok: false, error: "Please select a valid Indian State or Union Territory." };
  }

  // Validate gift purpose & custom fee server-side
  const giftConfig = await getGiftPurposeConfig();
  const giftValidation = validateGiftPurposeSelection(
    giftPurpose,
    giftConfig,
    customGiftPurposeDescription
  );
  if (!giftValidation.isValid) {
    return { ok: false, error: giftValidation.error || "Invalid gift purpose selection." };
  }
  const giftPurposeFee = giftValidation.fee;

  // Validate quantities and collect unique product IDs
  const aggregatedQty = new Map<string, number>();
  for (const item of items) {
    if (!item.productId || typeof item.productId !== "string") {
      return { ok: false, error: "Invalid product identifier in cart." };
    }
    const qty = item.quantity;
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty <= 0 || qty > 99) {
      return { ok: false, error: "Invalid product quantity requested." };
    }
    const combined = (aggregatedQty.get(item.productId) || 0) + qty;
    if (combined > 99) {
      return { ok: false, error: "Combined item quantity exceeds maximum limit of 99." };
    }
    aggregatedQty.set(item.productId, combined);
  }

  const uniqueProductIds = Array.from(aggregatedQty.keys());
  const supabase = createServiceRoleClient();
  const { data: dbProducts, error: dbErr } = await supabase
    .from("products")
    .select(
      "id, name, slug, price, discount_type, discount_value, status, availability, weight_grams, shipping_kerala, shipping_tn_kar, shipping_other"
    )
    .in("id", uniqueProductIds);

  if (dbErr || !dbProducts) {
    return { ok: false, error: "Failed to verify product pricing from catalog." };
  }

  const productMap = new Map(dbProducts.map((p) => [p.id, p]));
  const zone = resolveShippingZone(validStateEntry.state);

  // Verify selected gift boxes against live inventory & product assignments
  const requestedBoxIds = Array.from(
    new Set(
      items
        .map((i) => i.giftBox?.id?.trim())
        .filter((id): id is string => Boolean(id))
    )
  );
  const giftBoxMap = new Map<
    string,
    { id: string; name: string; image_url: string; is_in_stock: boolean }
  >();
  const productGiftBoxPairs = new Set<string>();

  if (requestedBoxIds.length > 0) {
    try {
      const [{ data: dbBoxes }, { data: dbLinks }] = await Promise.all([
        supabase
          .from("gift_boxes")
          .select("id, name, image_url, is_in_stock")
          .in("id", requestedBoxIds),
        supabase
          .from("product_gift_boxes")
          .select("product_id, gift_box_id")
          .in("product_id", uniqueProductIds)
          .in("gift_box_id", requestedBoxIds),
      ]);

      for (const b of dbBoxes || []) {
        giftBoxMap.set(b.id, b);
      }
      for (const link of dbLinks || []) {
        productGiftBoxPairs.add(`${link.product_id}:${link.gift_box_id}`);
      }
    } catch {
      // Ignore if gift_boxes tables don't exist yet
    }
  }

  let subtotal = 0;
  let shippingAmount = 0;
  let totalWeightGrams = 0;
  const resolvedItems: ResolvedOrderItemPricing[] = [];

  for (const item of items) {
    const dbProduct = productMap.get(item.productId);
    if (!dbProduct) {
      return {
        ok: false,
        error: "One or more items in your cart could not be verified in the product catalog.",
      };
    }

    if (enforceAvailability) {
      if (dbProduct.status !== "active") {
        return {
          ok: false,
          error: `Product "${dbProduct.name}" is currently unavailable for purchase.`,
        };
      }
      if (dbProduct.availability === "out_of_stock") {
        return {
          ok: false,
          error: `Product "${dbProduct.name}" is currently out of stock.`,
        };
      }
    }

    let resolvedGiftBoxId: string | null = null;
    let resolvedGiftBoxName: string | null = null;
    let resolvedGiftBoxImageUrl: string | null = null;

    if (item.giftBox?.id) {
      const boxId = item.giftBox.id.trim();
      const dbBox = giftBoxMap.get(boxId);
      const isLinked = productGiftBoxPairs.has(`${dbProduct.id}:${boxId}`);

      if (enforceAvailability) {
        if (!dbBox || !dbBox.is_in_stock || !isLinked) {
          const boxLabel = dbBox?.name || item.giftBox.name || "selected box";
          return {
            ok: false,
            error: `The gift box "${boxLabel}" for "${dbProduct.name}" is currently out of stock or unavailable. Please return to the product page to choose another box.`,
          };
        }
      }

      resolvedGiftBoxId = dbBox?.id || boxId;
      resolvedGiftBoxName = dbBox?.name || item.giftBox.name || null;
      resolvedGiftBoxImageUrl = dbBox?.image_url || item.giftBox.imageUrl || null;
    }

    let unitPrice = Number(dbProduct.price);
    if (dbProduct.discount_type === "percentage" && Number(dbProduct.discount_value) > 0) {
      unitPrice = Math.max(0, Math.round(unitPrice * (1 - Number(dbProduct.discount_value) / 100)));
    } else if (dbProduct.discount_type === "fixed" && Number(dbProduct.discount_value) > 0) {
      unitPrice = Math.max(0, unitPrice - Number(dbProduct.discount_value));
    }

    const rateValidation = getProductUnitShippingCharge(dbProduct, zone);
    if (!rateValidation.valid) {
      return {
        ok: false,
        error: `Unable to calculate shipping for "${dbProduct.name}": ${rateValidation.error}`,
      };
    }

    const quantity = item.quantity;
    const lineTotal = unitPrice * quantity;
    const weightGrams = Number(dbProduct.weight_grams) || item.weightGrams || 500;

    subtotal += lineTotal;
    shippingAmount += rateValidation.charge * quantity;
    totalWeightGrams += weightGrams * quantity;

    resolvedItems.push({
      productId: dbProduct.id,
      name: dbProduct.name || item.name,
      slug: dbProduct.slug || item.slug || null,
      quantity,
      unitPrice,
      lineTotal,
      weightGrams,
      customization: item.customization ? item.customization.trim().slice(0, 500) : null,
      giftBoxId: resolvedGiftBoxId,
      giftBoxName: resolvedGiftBoxName,
      giftBoxImageUrl: resolvedGiftBoxImageUrl,
    });
  }

  const totalAmount = subtotal + shippingAmount + giftPurposeFee;
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    return { ok: false, error: "Invalid calculated order total." };
  }

  return {
    ok: true,
    subtotal,
    shippingAmount,
    giftPurposeFee,
    normalizedGiftPurpose: giftValidation.normalizedPurpose,
    normalizedGiftDescription: giftValidation.normalizedDescription || null,
    totalAmount,
    totalWeightGrams,
    resolvedItems,
  };
}

/**
 * Server Action: Creates a Razorpay Order with server-side validated product prices,
 * regional shipping, gift purpose fee, and customer notes.
 */
export async function createRazorpayOrderAction(
  input: number | CreateRazorpayOrderInput
): Promise<CreateRazorpayOrderResult> {
  try {
    const items = typeof input === "object" ? input.items : undefined;
    const customer = typeof input === "object" ? input.customerData : undefined;

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim();
    if (!keyId) {
      return { success: false, error: "Razorpay Key ID is not configured on server." };
    }

    if (!items || items.length === 0) {
      return { success: false, error: "Cannot create payment order without checkout items." };
    }

    if (!customer?.state?.trim()) {
      return { success: false, error: "Delivery state is required before starting payment." };
    }

    const rawGiftPurpose = typeof input === "object" ? input.giftPurpose : undefined;
    const rawGiftDesc =
      typeof input === "object"
        ? (input.customGiftPurposeDescription ?? input.giftPurposeDescription)
        : undefined;

    const totals = await calculateAuthoritativeOrderTotals({
      items,
      stateName: customer.state,
      giftPurpose: rawGiftPurpose,
      customGiftPurposeDescription: rawGiftDesc,
      enforceAvailability: true,
    });

    if (!totals.ok) {
      return { success: false, error: totals.error };
    }

    const razorpay = createRazorpayServerClient();
    const amountInPaise = Math.round(totals.totalAmount * 100);

    const addressSummary = [customer.addressLine1?.trim(), customer.addressLine2?.trim()]
      .filter(Boolean)
      .join(", ")
      .slice(0, 200);

    const encodedItemNotes = encodeOrderItemsForRazorpayNotes(
      totals.resolvedItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        giftBoxId: item.giftBoxId || undefined,
      }))
    );

    const notesPayload: Record<string, string> = {
      customer_name: customer.fullName?.trim().slice(0, 40) || "",
      customer_phone: customer.phone?.trim().slice(0, 15) || "",
      customer_email: customer.email?.trim().slice(0, 50) || "",
      shipping_address: addressSummary,
      shipping_city: customer.city?.trim().slice(0, 30) || "",
      shipping_district: customer.district?.trim().slice(0, 30) || "",
      shipping_state: customer.state.trim().slice(0, 30),
      shipping_pincode: customer.pincode?.trim().slice(0, 10) || "",
      items_count: String(items.length),
      gift_purpose: totals.normalizedGiftPurpose?.slice(0, 40) || "None",
      pricing: encodePricingForRazorpayNote({
        subtotal: totals.subtotal,
        shippingAmount: totals.shippingAmount,
        giftPurposeFee: totals.giftPurposeFee,
        totalWeightGrams: totals.totalWeightGrams,
      }),
      ...encodedItemNotes,
    };

    if (totals.normalizedGiftDescription) {
      notesPayload.gift_desc = totals.normalizedGiftDescription.slice(0, 240);
    }

    const order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: `rcpt_${Date.now()}`,
      notes: notesPayload,
    });

    return {
      success: true,
      orderId: order.id,
      amount: Number(order.amount),
      currency: order.currency,
      keyId,
    };
  } catch (err) {
    console.error("[Razorpay] Order creation failed:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create payment order.",
    };
  }
}

type ServiceSupabaseClient = ReturnType<typeof createServiceRoleClient>;

/**
 * Inserts authoritative `order_items` for an order if none exist yet, and backfills
 * item customizations if the webhook inserted items earlier without customization text.
 */
async function ensureOrderItemsPersisted(
  supabase: ServiceSupabaseClient,
  orderId: string,
  resolvedItems: ResolvedOrderItemPricing[]
): Promise<void> {
  if (!orderId || resolvedItems.length === 0) return;

  const { data: existingItems } = await supabase
    .from("order_items")
    .select("id, product_id, customization, gift_box_id")
    .eq("order_id", orderId);

  if (existingItems && existingItems.length > 0) {
    // If items were created by webhook without customer customization or gift box snapshots, backfill them
    const detailsByProduct = new Map<
      string,
      { customization?: string; giftBoxId?: string; giftBoxName?: string; giftBoxImageUrl?: string }
    >();
    for (const item of resolvedItems) {
      if (item.customization?.trim() || item.giftBoxId) {
        detailsByProduct.set(item.productId, {
          customization: item.customization?.trim() || undefined,
          giftBoxId: item.giftBoxId || undefined,
          giftBoxName: item.giftBoxName || undefined,
          giftBoxImageUrl: item.giftBoxImageUrl || undefined,
        });
      }
    }
    if (detailsByProduct.size > 0) {
      for (const existing of existingItems) {
        const info = existing.product_id
          ? detailsByProduct.get(existing.product_id)
          : undefined;
        if (!info) continue;
        const patch: Record<string, unknown> = {};
        if (info.customization && !existing.customization) {
          patch.customization = info.customization;
        }
        if (info.giftBoxId && !existing.gift_box_id) {
          patch.gift_box_id = info.giftBoxId;
          patch.gift_box_name = info.giftBoxName || null;
          patch.gift_box_image_url = info.giftBoxImageUrl || null;
        }
        if (Object.keys(patch).length > 0) {
          await supabase.from("order_items").update(patch).eq("id", existing.id);
        }
      }
    }
    return;
  }

  const itemsToInsert = resolvedItems.map((item) => ({
    order_id: orderId,
    product_id: item.productId,
    product_name: item.name,
    product_slug: item.slug,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    discount_amount: 0,
    line_total: item.lineTotal,
    weight_grams: item.weightGrams,
    customization: item.customization,
    gift_box_id: item.giftBoxId,
    gift_box_name: item.giftBoxName,
    gift_box_image_url: item.giftBoxImageUrl,
  }));

  const { error: itemsErr } = await supabase
    .from("order_items")
    .insert(itemsToInsert);

  if (itemsErr) {
    console.warn("[Orders] Order items insert warning:", itemsErr.message);
    if (
      itemsErr.code === "PGRST204" ||
      itemsErr.message?.includes("customization") ||
      itemsErr.message?.includes("gift_box_")
    ) {
      const fallbackItems = itemsToInsert.map((item) => {
        const { ...copy } = item;
        if (itemsErr.message?.includes("gift_box_") || itemsErr.code === "PGRST204") {
          delete (copy as { gift_box_id?: unknown }).gift_box_id;
          delete (copy as { gift_box_name?: unknown }).gift_box_name;
          delete (copy as { gift_box_image_url?: unknown }).gift_box_image_url;
        }
        if (itemsErr.message?.includes("customization")) {
          delete (copy as { customization?: unknown }).customization;
        }
        return copy;
      });
      const { error: retryErr } = await supabase
        .from("order_items")
        .insert(fallbackItems);
      if (retryErr) {
        console.error("[Orders] Fallback items insert failed:", retryErr.message);
      }
    }
  }
}

/**
 * When the Razorpay webhook beats the browser callback and creates a bare order row first,
 * backfill the full authoritative order metadata and `order_items` so photos, items,
 * shipping breakdown, and gift personalization are never missing.
 */
async function backfillExistingOrderIfNeeded(
  supabase: ServiceSupabaseClient,
  orderId: string,
  input: VerifyOrderInput,
  razorpayPaymentId: string,
  razorpaySignature: string
): Promise<void> {
  try {
    const rawGiftDesc = input.customGiftPurposeDescription ?? input.giftPurposeDescription;
    const totals = await calculateAuthoritativeOrderTotals({
      items: input.items,
      stateName: input.customerData?.state || "",
      giftPurpose: input.giftPurpose,
      customGiftPurposeDescription: rawGiftDesc,
      enforceAvailability: false,
    });

    if (!totals.ok) return;

    await ensureOrderItemsPersisted(supabase, orderId, totals.resolvedItems);

    const updatePayload = {
      subtotal: totals.subtotal,
      shipping_amount: totals.shippingAmount,
      total_amount: totals.totalAmount,
      gift_purpose: totals.normalizedGiftPurpose,
      gift_purpose_fee: totals.giftPurposeFee,
      custom_gift_purpose_description: totals.normalizedGiftDescription,
      package_weight_grams: totals.totalWeightGrams,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
    };

    const { error: updateErr } = await supabase
      .from("orders")
      .update(updatePayload)
      .eq("id", orderId);

    if (
      updateErr &&
      (updateErr.code === "PGRST204" ||
        updateErr.message?.includes("gift_purpose") ||
        updateErr.message?.includes("custom_gift_purpose_description"))
    ) {
      await supabase
        .from("orders")
        .update({
          subtotal: totals.subtotal,
          shipping_amount: totals.shippingAmount,
          total_amount: totals.totalAmount,
          package_weight_grams: totals.totalWeightGrams,
          razorpay_payment_id: razorpayPaymentId,
          razorpay_signature: razorpaySignature,
        })
        .eq("id", orderId);
    }

    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath("/admin");
  } catch (err) {
    console.warn("[Orders] Backfill existing order warning:", err);
  }
}

/**
 * Server Action: Verifies Razorpay payment signature, confirms captured/authorized
 * status and exact paid amount via Razorpay API (fail-closed), prevents duplicate orders,
 * and creates the order record in database using authoritative server-side totals.
 */
export async function verifyAndCreateOrderAction(
  input: VerifyOrderInput
): Promise<VerifyOrderResult> {
  try {
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keySecret) {
      return { success: false, error: "Razorpay Key Secret is missing on server." };
    }

    const razorpayOrderId = input.razorpayOrderId?.trim();
    const razorpayPaymentId = input.razorpayPaymentId?.trim();
    const razorpaySignature = input.razorpaySignature?.trim();

    if (
      !razorpayOrderId ||
      !razorpayPaymentId ||
      !razorpaySignature ||
      !SAFE_RZP_ID_RE.test(razorpayOrderId) ||
      !SAFE_RZP_ID_RE.test(razorpayPaymentId)
    ) {
      return { success: false, error: "Missing or malformed Razorpay payment details." };
    }

    // 1. Verify Razorpay HMAC-SHA256 cryptographic signature FIRST (before any DB reads)
    if (
      !verifyRazorpayPaymentSignature(
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        keySecret
      )
    ) {
      console.error("[Razorpay] Signature mismatch for order:", razorpayOrderId);
      return { success: false, error: "Payment verification failed. Invalid signature." };
    }

    const supabase = createServiceRoleClient();
    const lookupFilter = `razorpay_payment_id.eq.${razorpayPaymentId},razorpay_order_id.eq.${razorpayOrderId}`;

    // 2. Idempotency Check: Prevent duplicate orders if webhook or retry already processed it
    const { data: existingOrder } = await supabase
      .from("orders")
      .select("id, order_number, payment_status")
      .or(lookupFilter)
      .maybeSingle();

    if (existingOrder) {
      // If webhook created the order row before this callback arrived, ensure order_items
      // and authoritative pricing/gift details are backfilled so nothing is missing.
      await backfillExistingOrderIfNeeded(
        supabase,
        existingOrder.id,
        input,
        razorpayPaymentId,
        razorpaySignature
      );

      return {
        success: true,
        orderId: existingOrder.id,
        orderNumber: existingOrder.order_number,
      };
    }

    // 3. Authoritative Server-Side Price, Shipping, and Gift Purpose Recalculation
    const rawGiftDesc = input.customGiftPurposeDescription ?? input.giftPurposeDescription;
    const totals = await calculateAuthoritativeOrderTotals({
      items: input.items,
      stateName: input.customerData?.state || "",
      giftPurpose: input.giftPurpose,
      customGiftPurposeDescription: rawGiftDesc,
      enforceAvailability: false,
    });

    if (!totals.ok) {
      return { success: false, error: totals.error };
    }

    // 4. Direct Razorpay REST API Status & Amount Check (fail-closed)
    let verifiedPaymentMethod = "online";
    try {
      const razorpay = createRazorpayServerClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const payment: any = await razorpay.payments.fetch(razorpayPaymentId);

      if (!payment) {
        return {
          success: false,
          error: "Could not retrieve payment record from Razorpay.",
        };
      }

      if (payment.status !== "captured" && payment.status !== "authorized") {
        return {
          success: false,
          error: `Payment is not confirmed. Current status: ${payment.status}`,
        };
      }

      if (!payment.order_id || payment.order_id !== razorpayOrderId) {
        return {
          success: false,
          error: "Payment does not match the expected Razorpay order.",
        };
      }

      if ((payment.currency || "").toUpperCase() !== "INR") {
        return {
          success: false,
          error: "Unexpected payment currency.",
        };
      }

      const expectedAmountInPaise = Math.round(totals.totalAmount * 100);
      if (Number(payment.amount) !== expectedAmountInPaise) {
        console.error("[Razorpay] Paid amount mismatch:", {
          razorpayOrderId,
          razorpayPaymentId,
          paidPaise: payment.amount,
          expectedPaise: expectedAmountInPaise,
        });
        return {
          success: false,
          error: "Paid amount does not match the verified order total.",
        };
      }

      if (typeof payment.method === "string" && payment.method.trim()) {
        verifiedPaymentMethod = payment.method.trim();
      }
    } catch (apiErr) {
      console.error("[Razorpay API] Payment verification fetch failed:", apiErr);
      return {
        success: false,
        error:
          "Unable to verify payment status with Razorpay right now. If your amount was debited, your order will be confirmed automatically via webhook.",
      };
    }

    // 5. Insert order using privileged Service Role client and server-verified totals
    const currentYear = new Date().getFullYear();
    const orderNumber = `AJV-${currentYear}-${Date.now().toString().slice(-6)}`;

    const orderPayload = {
      order_number: orderNumber,
      customer_name: input.customerData.fullName.trim(),
      customer_phone: input.customerData.phone.trim(),
      customer_email: input.customerData.email?.trim() || null,
      shipping_address_line1: input.customerData.addressLine1.trim(),
      shipping_address_line2: input.customerData.addressLine2?.trim() || null,
      shipping_city: input.customerData.city?.trim() || input.customerData.district.trim(),
      shipping_state: input.customerData.state.trim(),
      shipping_district: input.customerData.district.trim(),
      shipping_pincode: input.customerData.pincode.trim(),
      subtotal: totals.subtotal,
      discount_amount: 0,
      shipping_amount: totals.shippingAmount,
      total_amount: totals.totalAmount,
      gift_purpose: totals.normalizedGiftPurpose,
      gift_purpose_fee: totals.giftPurposeFee,
      custom_gift_purpose_description: totals.normalizedGiftDescription,
      currency: "INR",
      order_status: "processing" as const,
      payment_status: "paid" as const,
      payment_provider: "razorpay",
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
      payment_method: verifiedPaymentMethod,
      package_weight_grams: totals.totalWeightGrams,
      placed_at: new Date().toISOString(),
    };

    let order: { id: string; order_number: string } | null = null;
    const { data: insertedOrder, error: orderErr } = await supabase
      .from("orders")
      .insert(orderPayload)
      .select("id, order_number")
      .single();

    if (orderErr) {
      // Handle concurrent race with webhook delivery
      if (orderErr.code === "23505") {
        const { data: racedOrder } = await supabase
          .from("orders")
          .select("id, order_number")
          .or(lookupFilter)
          .maybeSingle();

        if (racedOrder) {
          await backfillExistingOrderIfNeeded(
            supabase,
            racedOrder.id,
            input,
            razorpayPaymentId,
            razorpaySignature
          );

          return {
            success: true,
            orderId: racedOrder.id,
            orderNumber: racedOrder.order_number,
          };
        }
      }

      // Resilient fallback: if the database schema does not yet have 'gift_purpose' or description columns,
      // retry insert without those columns so the payment and order are never lost
      if (
        orderErr.code === "PGRST204" ||
        orderErr.message?.includes("gift_purpose") ||
        orderErr.message?.includes("custom_gift_purpose_description")
      ) {
        const fallbackPayload = { ...orderPayload };
        delete (fallbackPayload as { custom_gift_purpose_description?: unknown }).custom_gift_purpose_description;
        delete (fallbackPayload as { gift_purpose?: unknown }).gift_purpose;
        delete (fallbackPayload as { gift_purpose_fee?: unknown }).gift_purpose_fee;
        const { data: retryOrder, error: retryErr } = await supabase
          .from("orders")
          .insert(fallbackPayload)
          .select("id, order_number")
          .single();

        if (retryErr || !retryOrder) {
          console.error("[Orders] Fallback order insert failed:", retryErr);
          return {
            success: false,
            error: retryErr?.message || "Failed to record order in database.",
          };
        }
        order = retryOrder;
      } else {
        console.error("[Orders] Database order insert failed:", orderErr);
        return {
          success: false,
          error: orderErr?.message || "Failed to record order in database.",
        };
      }
    } else {
      order = insertedOrder;
    }

    if (!order) {
      return { success: false, error: "Failed to record order in database." };
    }

    // 6. Insert order items using authoritative server-verified unit prices & weights
    await ensureOrderItemsPersisted(supabase, order.id, totals.resolvedItems);

    // 7. Log initial order timeline status (including customer gift request audit snapshot)
    const customizedItems = totals.resolvedItems.filter((i) => i.customization?.trim());
    let statusNote = `Online payment of ₹${totals.totalAmount} confirmed via Razorpay (ID: ${razorpayPaymentId})`;
    if (totals.normalizedGiftPurpose) {
      statusNote += ` | Gift Purpose: "${totals.normalizedGiftPurpose}" (Fee: ₹${totals.giftPurposeFee})`;
      if (totals.normalizedGiftDescription) {
        statusNote += ` - "${totals.normalizedGiftDescription}"`;
      }
    }
    if (customizedItems.length > 0) {
      const giftNotes = customizedItems
        .map((i) => `${i.name}: "${i.customization!.trim().slice(0, 150)}"`)
        .join("; ");
      statusNote += ` | Item Gift Requests: ${giftNotes}`;
    }

    await supabase.from("order_status_history").insert({
      order_id: order.id,
      status: "processing",
      note: statusNote.slice(0, 1000),
    });

    revalidatePath("/admin/orders");
    revalidatePath("/admin");

    return {
      success: true,
      orderId: order.id,
      orderNumber: order.order_number,
    };
  } catch (err) {
    console.error("[Orders] Unexpected error creating order:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected payment processing error.",
    };
  }
}
