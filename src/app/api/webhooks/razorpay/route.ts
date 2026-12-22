import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { createRazorpayServerClient } from "@/lib/razorpay/client";
import {
  parseOrderItemsFromRazorpayNotes,
  parsePricingFromRazorpayNote,
} from "@/lib/razorpay/order-notes";

type ServiceSupabaseClient = ReturnType<typeof createServiceRoleClient>;

/**
 * Reconstructs and inserts `order_items` from Razorpay order/payment `notes` if the order
 * currently has no items (e.g., webhook arrived first or customer closed browser tab).
 */
async function persistWebhookOrderItems(
  supabase: ServiceSupabaseClient,
  orderId: string,
  notes: Record<string, unknown>
): Promise<void> {
  try {
    const parsedItems = parseOrderItemsFromRazorpayNotes(notes);
    if (parsedItems.length === 0) return;

    const { data: existingItems } = await supabase
      .from("order_items")
      .select("id")
      .eq("order_id", orderId)
      .limit(1);

    if (existingItems && existingItems.length > 0) return;

    const uniqueIds = Array.from(new Set(parsedItems.map((i) => i.productId)));
    const uniqueBoxIds = Array.from(
      new Set(
        parsedItems
          .map((i) => i.giftBoxId)
          .filter((id): id is string => Boolean(id))
      )
    );

    const { data: dbProducts } = await supabase
      .from("products")
      .select("id, name, slug, price, discount_type, discount_value, weight_grams")
      .in("id", uniqueIds);

    const giftBoxMap = new Map<string, { id: string; name: string; image_url: string }>();
    if (uniqueBoxIds.length > 0) {
      try {
        const { data: dbBoxes } = await supabase
          .from("gift_boxes")
          .select("id, name, image_url")
          .in("id", uniqueBoxIds);
        for (const b of dbBoxes || []) {
          giftBoxMap.set(b.id, b);
        }
      } catch {
        // Ignore if gift_boxes table does not exist yet
      }
    }

    const productMap = new Map((dbProducts || []).map((p) => [p.id, p]));

    const itemsToInsert = parsedItems.map((entry) => {
      const prod = productMap.get(entry.productId);
      const box = entry.giftBoxId ? giftBoxMap.get(entry.giftBoxId) : undefined;
      let resolvedUnitPrice = entry.unitPrice;
      if (resolvedUnitPrice <= 0 && prod) {
        let price = Number(prod.price) || 0;
        if (prod.discount_type === "percentage" && Number(prod.discount_value) > 0) {
          price = Math.max(0, Math.round(price * (1 - Number(prod.discount_value) / 100)));
        } else if (prod.discount_type === "fixed" && Number(prod.discount_value) > 0) {
          price = Math.max(0, price - Number(prod.discount_value));
        }
        resolvedUnitPrice = price;
      }

      return {
        order_id: orderId,
        product_id: prod ? prod.id : entry.productId,
        product_name: prod?.name || "Artisanal Chocolate",
        product_slug: prod?.slug || null,
        quantity: entry.quantity,
        unit_price: resolvedUnitPrice,
        discount_amount: 0,
        line_total: resolvedUnitPrice * entry.quantity,
        weight_grams: Number(prod?.weight_grams) || 500,
        ...(box
          ? {
              gift_box_id: box.id,
              gift_box_name: box.name,
              gift_box_image_url: box.image_url,
            }
          : {}),
      };
    });

    const { error: itemsErr } = await supabase
      .from("order_items")
      .insert(itemsToInsert);

    if (itemsErr) {
      if (itemsErr.code === "PGRST204" || itemsErr.message?.includes("gift_box_")) {
        const fallbackItems = itemsToInsert.map((item) => {
          const copy = { ...item } as Record<string, unknown>;
          delete copy.gift_box_id;
          delete copy.gift_box_name;
          delete copy.gift_box_image_url;
          return copy;
        });
        const { error: retryErr } = await supabase
          .from("order_items")
          .insert(fallbackItems);
        if (retryErr) {
          console.error("[Razorpay Webhook] Failed fallback insert order_items:", retryErr.message);
        }
      } else {
        console.error("[Razorpay Webhook] Failed to insert recovered order_items:", itemsErr.message);
      }
    }
  } catch (err) {
    console.warn("[Razorpay Webhook] Order items recovery warning:", err);
  }
}

const SAFE_RZP_ID_RE = /^[a-zA-Z0-9_]+$/;

function verifyWebhookSignature(
  rawBody: string,
  secret: string,
  receivedSignature: string
): boolean {
  if (!secret || !receivedSignature || !/^[0-9a-f]+$/i.test(receivedSignature)) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "hex");
  const receivedBuf = Buffer.from(receivedSignature, "hex");

  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

function buildOrderLookupFilter(paymentId?: string, orderId?: string): string | null {
  const filters: string[] = [];
  if (paymentId && SAFE_RZP_ID_RE.test(paymentId)) {
    filters.push(`razorpay_payment_id.eq.${paymentId}`);
  }
  if (orderId && SAFE_RZP_ID_RE.test(orderId)) {
    filters.push(`razorpay_order_id.eq.${orderId}`);
  }
  return filters.length > 0 ? filters.join(",") : null;
}

/**
 * Razorpay Webhook Handler
 * Route: POST /api/webhooks/razorpay
 *
 * Automatically confirms and records orders when Razorpay sends server-to-server
 * notifications (payment.captured, order.paid), protecting against network drops,
 * mobile app switching, and browser tab closing.
 *
 * SECURITY: Fail-closed — both RAZORPAY_WEBHOOK_SECRET and a valid
 * `x-razorpay-signature` HMAC-SHA256 header are strictly required.
 */
export async function POST(req: NextRequest) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      console.error("[Razorpay Webhook] RAZORPAY_WEBHOOK_SECRET is not configured.");
      return NextResponse.json(
        { error: "Webhook secret is not configured" },
        { status: 500 }
      );
    }

    const signature = req.headers.get("x-razorpay-signature")?.trim();
    if (!signature) {
      console.error("[Razorpay Webhook] Missing x-razorpay-signature header.");
      return NextResponse.json(
        { error: "Missing webhook signature" },
        { status: 400 }
      );
    }

    const rawBody = await req.text();

    // Strict constant-time cryptographic signature verification
    if (!verifyWebhookSignature(rawBody, webhookSecret, signature)) {
      console.error("[Razorpay Webhook] Invalid webhook signature detected.");
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    const payload = JSON.parse(rawBody);
    const event = payload?.event;

    console.log(`[Razorpay Webhook] Processing verified event: ${event}`);

    // Handle payment.captured or order.paid
    if (event === "payment.captured" || event === "order.paid") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const payment: any = payload.payload?.payment?.entity;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const order: any = payload.payload?.order?.entity;

      // Verify entity status actually reflects a completed payment
      if (event === "payment.captured" && payment?.status !== "captured") {
        return NextResponse.json({
          received: true,
          ignored: true,
          note: `Ignored payment.captured with non-captured status: ${payment?.status}`,
        });
      }

      if (event === "order.paid") {
        if (order?.status && order.status !== "paid") {
          return NextResponse.json({
            received: true,
            ignored: true,
            note: `Ignored order.paid with non-paid order status: ${order.status}`,
          });
        }
        if (payment?.status && payment.status !== "captured") {
          return NextResponse.json({
            received: true,
            ignored: true,
            note: `Ignored order.paid with non-captured payment status: ${payment.status}`,
          });
        }
      }

      const paymentId: string | undefined = typeof payment?.id === "string" ? payment.id : undefined;
      const orderId: string | undefined =
        typeof order?.id === "string"
          ? order.id
          : typeof payment?.order_id === "string"
            ? payment.order_id
            : undefined;

      const lookupFilter = buildOrderLookupFilter(paymentId, orderId);
      if (!lookupFilter) {
        return NextResponse.json({ received: true, note: "No valid payment or order identifier" });
      }

      const supabase = createServiceRoleClient();

      // Check if order was already recorded by the frontend redirect callback
      const { data: existingOrder } = await supabase
        .from("orders")
        .select("id, payment_status, order_number")
        .or(lookupFilter)
        .maybeSingle();

      let notes: Record<string, unknown> =
        (order?.notes && typeof order.notes === "object" && Object.keys(order.notes).length > 0
          ? order.notes
          : payment?.notes) || {};

      // `payment.captured` webhooks don't include `payload.order.entity`, so fetch the Razorpay
      // order's notes directly if item snapshots aren't present on the payment payload.
      if (!notes.items_0 && orderId && SAFE_RZP_ID_RE.test(orderId)) {
        try {
          const razorpay = createRazorpayServerClient();
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const fetchedRzpOrder: any = await razorpay.orders.fetch(orderId);
          if (
            fetchedRzpOrder?.notes &&
            typeof fetchedRzpOrder.notes === "object" &&
            Object.keys(fetchedRzpOrder.notes).length > 0
          ) {
            notes = { ...notes, ...fetchedRzpOrder.notes };
          }
        } catch (fetchErr) {
          console.warn("[Razorpay Webhook] Could not fetch order notes fallback:", fetchErr);
        }
      }

      if (existingOrder) {
        // Ensure marked as paid
        if (existingOrder.payment_status !== "paid") {
          await supabase
            .from("orders")
            .update({
              payment_status: "paid",
              order_status: "processing",
              ...(paymentId ? { razorpay_payment_id: paymentId } : {}),
            })
            .eq("id", existingOrder.id);

          await supabase.from("order_status_history").insert({
            order_id: existingOrder.id,
            status: "processing",
            note: `Payment status confirmed via Razorpay Webhook (${event}, ID: ${paymentId || orderId})`,
          });
        }

        // If existing order somehow lacks order_items, recover them from notes
        await persistWebhookOrderItems(supabase, existingOrder.id, notes);

        revalidatePath("/admin/orders");
        revalidatePath(`/admin/orders/${existingOrder.id}`);
        revalidatePath("/admin");

        return NextResponse.json({
          received: true,
          status: "existing_order_updated",
          orderNumber: existingOrder.order_number,
        });
      }

      // If order was NOT yet recorded (e.g., customer closed tab right after bank debit,
      // or webhook arrived before frontend callback):
      // Recover customer, pricing, gift purpose, and item details from Razorpay notes
      const amountInPaise = Number(payment?.amount ?? order?.amount_paid ?? order?.amount ?? 0);
      const amountInRupees = Number.isFinite(amountInPaise) ? amountInPaise / 100 : 0;

      if (amountInRupees <= 0) {
        console.error("[Razorpay Webhook] Ignoring event with non-positive amount:", {
          event,
          orderId,
          paymentId,
          amountInPaise,
        });
        return NextResponse.json({ received: true, ignored: true, note: "Invalid payment amount" });
      }

      const parsedPricing = parsePricingFromRazorpayNote(notes);
      const rawGiftPurpose = typeof notes.gift_purpose === "string" ? notes.gift_purpose.trim() : "";
      const giftPurpose = rawGiftPurpose && rawGiftPurpose !== "None" ? rawGiftPurpose : null;
      const giftDesc =
        typeof notes.gift_desc === "string" && notes.gift_desc.trim()
          ? notes.gift_desc.trim()
          : null;
      const fallbackCustomFee =
        typeof notes.custom_fee === "string" ? parseFloat(notes.custom_fee) : 0;
      const giftPurposeFee = parsedPricing
        ? parsedPricing.giftPurposeFee
        : Number.isFinite(fallbackCustomFee) && fallbackCustomFee > 0
          ? fallbackCustomFee
          : 0;

      const currentYear = new Date().getFullYear();
      const orderNumber = `AJV-${currentYear}-${Date.now().toString().slice(-6)}`;

      const baseOrderPayload = {
        order_number: orderNumber,
        customer_name:
          (typeof notes.customer_name === "string" && notes.customer_name) ||
          payment?.email ||
          "Valued Customer",
        customer_phone:
          (typeof notes.customer_phone === "string" && notes.customer_phone) ||
          payment?.contact ||
          "",
        customer_email:
          (typeof notes.customer_email === "string" && notes.customer_email) ||
          payment?.email ||
          null,
        shipping_address_line1:
          (typeof notes.shipping_address === "string" && notes.shipping_address) ||
          (typeof notes.shipping_city === "string" && notes.shipping_city
            ? `${notes.shipping_city}, ${typeof notes.shipping_state === "string" ? notes.shipping_state : ""}`
            : "Address provided on payment"),
        shipping_city: typeof notes.shipping_city === "string" ? notes.shipping_city : "",
        shipping_state: typeof notes.shipping_state === "string" ? notes.shipping_state : "",
        shipping_district:
          (typeof notes.shipping_district === "string" && notes.shipping_district) ||
          (typeof notes.shipping_city === "string" && notes.shipping_city) ||
          (typeof notes.shipping_state === "string" && notes.shipping_state) ||
          "",
        shipping_pincode: typeof notes.shipping_pincode === "string" ? notes.shipping_pincode : "",
        subtotal: parsedPricing ? parsedPricing.subtotal : amountInRupees,
        discount_amount: 0,
        shipping_amount: parsedPricing ? parsedPricing.shippingAmount : 0,
        total_amount: amountInRupees,
        currency: "INR",
        order_status: "processing",
        payment_status: "paid",
        payment_provider: "razorpay",
        razorpay_order_id: orderId || null,
        razorpay_payment_id: paymentId || null,
        payment_method: payment?.method || "online",
        package_weight_grams: parsedPricing ? parsedPricing.totalWeightGrams : 500,
        placed_at: new Date().toISOString(),
      };

      const fullOrderPayload = {
        ...baseOrderPayload,
        gift_purpose: giftPurpose,
        gift_purpose_fee: giftPurposeFee,
        custom_gift_purpose_description: giftDesc,
      };

      let newOrder: { id: string; order_number: string } | null = null;
      const { data: insertedOrder, error: insertErr } = await supabase
        .from("orders")
        .insert(fullOrderPayload)
        .select("id, order_number")
        .single();

      if (insertErr) {
        // Handle concurrent race with frontend callback or duplicate webhook delivery
        if (insertErr.code === "23505") {
          const { data: racedOrder } = await supabase
            .from("orders")
            .select("id, order_number")
            .or(lookupFilter)
            .maybeSingle();

          if (racedOrder) {
            await persistWebhookOrderItems(supabase, racedOrder.id, notes);
            return NextResponse.json({
              received: true,
              status: "existing_order_updated",
              orderNumber: racedOrder.order_number,
            });
          }
        }

        if (
          insertErr.code === "PGRST204" ||
          insertErr.message?.includes("gift_purpose") ||
          insertErr.message?.includes("custom_gift_purpose_description")
        ) {
          const { data: retryOrder, error: retryErr } = await supabase
            .from("orders")
            .insert(baseOrderPayload)
            .select("id, order_number")
            .single();

          if (retryErr || !retryOrder) {
            console.error("[Razorpay Webhook] Fallback order insert failed:", retryErr);
            return NextResponse.json({ error: "Order auto-create failed" }, { status: 500 });
          }
          newOrder = retryOrder;
        } else {
          console.error("[Razorpay Webhook] Failed to auto-create order:", insertErr);
          return NextResponse.json({ error: "Order auto-create failed" }, { status: 500 });
        }
      } else {
        newOrder = insertedOrder;
      }

      if (!newOrder) {
        console.error("[Razorpay Webhook] Failed to auto-create order: empty insert response");
        return NextResponse.json({ error: "Order auto-create failed" }, { status: 500 });
      }

      // Recover and persist order_items from Razorpay notes immediately
      await persistWebhookOrderItems(supabase, newOrder.id, notes);

      await supabase.from("order_status_history").insert({
        order_id: newOrder.id,
        status: "processing",
        note: `Order auto-created and paid via Razorpay Webhook (${event}, ID: ${paymentId || orderId})`,
      });

      revalidatePath("/admin/orders");
      revalidatePath(`/admin/orders/${newOrder.id}`);
      revalidatePath("/admin");

      return NextResponse.json({
        received: true,
        status: "new_order_created",
        orderNumber: newOrder.order_number,
      });
    }

    return NextResponse.json({ received: true, event });
  } catch (err) {
    console.error("[Razorpay Webhook] Unexpected error:", err);
    return NextResponse.json({ error: "Internal webhook error" }, { status: 500 });
  }
}
