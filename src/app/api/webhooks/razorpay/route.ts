import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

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

          revalidatePath("/admin/orders");
          revalidatePath("/admin");
        }

        return NextResponse.json({
          received: true,
          status: "existing_order_updated",
          orderNumber: existingOrder.order_number,
        });
      }

      // If order was NOT yet recorded (e.g., customer closed tab right after bank debit):
      // Recover customer and address details from order notes or payment entity
      const notes = order?.notes || payment?.notes || {};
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

      const currentYear = new Date().getFullYear();
      const orderNumber = `AJV-${currentYear}-${Date.now().toString().slice(-6)}`;

      const { data: newOrder, error: insertErr } = await supabase
        .from("orders")
        .insert({
          order_number: orderNumber,
          customer_name: notes.customer_name || payment?.email || "Valued Customer",
          customer_phone: notes.customer_phone || payment?.contact || "",
          customer_email: notes.customer_email || payment?.email || null,
          shipping_address_line1:
            notes.shipping_address ||
            (notes.shipping_city ? `${notes.shipping_city}, ${notes.shipping_state || ""}` : "Address provided on payment"),
          shipping_city: notes.shipping_city || "",
          shipping_state: notes.shipping_state || "",
          shipping_district: notes.shipping_district || notes.shipping_city || notes.shipping_state || "",
          shipping_pincode: notes.shipping_pincode || "",
          subtotal: amountInRupees,
          discount_amount: 0,
          shipping_amount: 0,
          total_amount: amountInRupees,
          currency: "INR",
          order_status: "processing",
          payment_status: "paid",
          payment_provider: "razorpay",
          razorpay_order_id: orderId || null,
          razorpay_payment_id: paymentId || null,
          payment_method: payment?.method || "online",
          package_weight_grams: 500,
          placed_at: new Date().toISOString(),
        })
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
            return NextResponse.json({
              received: true,
              status: "existing_order_updated",
              orderNumber: racedOrder.order_number,
            });
          }
        }

        console.error("[Razorpay Webhook] Failed to auto-create order:", insertErr);
        return NextResponse.json({ error: "Order auto-create failed" }, { status: 500 });
      }

      if (!newOrder) {
        console.error("[Razorpay Webhook] Failed to auto-create order: empty insert response");
        return NextResponse.json({ error: "Order auto-create failed" }, { status: 500 });
      }

      await supabase.from("order_status_history").insert({
        order_id: newOrder.id,
        status: "processing",
        note: `Order auto-created and paid via Razorpay Webhook (${event}, ID: ${paymentId || orderId})`,
      });

      revalidatePath("/admin/orders");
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
