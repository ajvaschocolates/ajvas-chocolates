import { createClient } from "./server";
import { Order } from "@/types/orders";
import { getStoreDayUtcRange } from "@/lib/orders/date-utils";

export interface DashboardMetrics {
  totalOrdersCount: number;
  totalRevenue: number;
  totalCompletedOrdersCount: number;
  totalPendingOrdersCount: number;
  ordersToProcessCount: number;
  awaitingDispatchCount: number;
  paymentIssuesCount: number;
  shippingHoldsCount: number;
  missingTrackingCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalProductsCount: number;
  activeProductsCount: number;
  ordersTodayCount: number;
  revenueToday: number;
  recentOrders: Order[];
  activeCouriersCount: number;
  totalCustomersCount: number;
}

/** Shared field projection for the Admin Orders list. */
const ADMIN_ORDER_LIST_SELECT = `
        id,
        order_number,
        customer_name,
        customer_phone,
        customer_email,
        shipping_address_line1,
        shipping_address_line2,
        shipping_city,
        shipping_district,
        shipping_state,
        shipping_pincode,
        total_amount,
        subtotal,
        shipping_amount,
        gift_purpose,
        gift_purpose_fee,
        custom_gift_purpose_description,
        order_status,
        payment_status,
        payment_provider,
        courier_partner,
        courier_service_name,
        awb_number,
        tracking_url,
        created_at,
        items:order_items (
          id,
          order_id,
          product_id,
          product_name,
          product_slug,
          quantity,
          unit_price,
          discount_amount,
          line_total,
          weight_grams,
          customization,
          product:products (
            id,
            name,
            weight_grams,
            length_cm,
            width_cm,
            height_cm,
            images:product_images (
              image_url,
              sort_order
            )
          )
        )
      `;

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Ensures every order item has its product + sorted `product_images` populated for
 * both the Admin Orders table and Order Details view (including slug fallback when
 * `product_id` join is empty).
 */
async function hydrateOrderProductImages(
  supabase: SupabaseServerClient,
  orders: Order[]
): Promise<Order[]> {
  if (!orders || orders.length === 0) return orders;

  const missingIds = new Set<string>();
  const missingSlugs = new Set<string>();

  for (const order of orders) {
    if (!order.items || !Array.isArray(order.items)) continue;
    for (const item of order.items) {
      const hasImages = Boolean(item.product?.images && item.product.images.length > 0);
      if (!item.product || !hasImages) {
        if (item.product_id) missingIds.add(item.product_id);
        if (item.product_slug) missingSlugs.add(item.product_slug);
      }
    }
  }

  if (missingIds.size > 0 || missingSlugs.size > 0) {
    try {
      const productById = new Map<string, NonNullable<Order["items"]>[number]["product"]>();
      const productBySlug = new Map<string, NonNullable<Order["items"]>[number]["product"]>();

      const productSelect = `
        id,
        name,
        slug,
        weight_grams,
        length_cm,
        width_cm,
        height_cm,
        images:product_images (
          image_url,
          sort_order
        )
      `;

      if (missingIds.size > 0) {
        const { data: byIds } = await supabase
          .from("products")
          .select(productSelect)
          .in("id", Array.from(missingIds));

        for (const p of byIds || []) {
          productById.set(p.id, p);
          if (p.slug) productBySlug.set(p.slug, p);
        }
      }

      const remainingSlugs = Array.from(missingSlugs).filter((s) => !productBySlug.has(s));
      if (remainingSlugs.length > 0) {
        const { data: bySlugs } = await supabase
          .from("products")
          .select(productSelect)
          .in("slug", remainingSlugs);

        for (const p of bySlugs || []) {
          if (p.slug) productBySlug.set(p.slug, p);
          productById.set(p.id, p);
        }
      }

      for (const order of orders) {
        if (!order.items || !Array.isArray(order.items)) continue;
        for (const item of order.items) {
          const hasImages = Boolean(item.product?.images && item.product.images.length > 0);
          if (!item.product || !hasImages) {
            const matched =
              (item.product_id && productById.get(item.product_id)) ||
              (item.product_slug && productBySlug.get(item.product_slug));
            if (matched) {
              item.product = matched;
            }
          }
        }
      }
    } catch (err) {
      console.warn("Order product image hydration warning:", err);
    }
  }

  for (const order of orders) {
    if (order.items && Array.isArray(order.items)) {
      for (const item of order.items) {
        if (item.product?.images && Array.isArray(item.product.images)) {
          item.product.images.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
        }
      }
    }
  }

  return orders;
}

/**
 * Fetches orders for Admin Order Management with optimized field projection.
 */
export async function getAllAdminOrders(limit = 100): Promise<Order[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("orders")
      .select(ADMIN_ORDER_LIST_SELECT)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.warn("Supabase admin orders query warning:", error.message);
      return [];
    }

    return await hydrateOrderProductImages(
      supabase,
      (data as unknown as Order[]) || []
    );
  } catch (err) {
    console.error("Error fetching admin orders:", err);
    return [];
  }
}

/**
 * Fetches every order placed on a given IST calendar day ("YYYY-MM-DD"),
 * filtering on `created_at` within the day's UTC instant range. This keeps the
 * Admin date filter correct for historical days outside the latest-N list.
 */
export async function getAdminOrdersForStoreDate(
  dateKey: string,
  limit = 500
): Promise<{ orders: Order[]; error?: string }> {
  const range = getStoreDayUtcRange(dateKey);
  if (!range) return { orders: [], error: "Invalid date." };

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("orders")
      .select(ADMIN_ORDER_LIST_SELECT)
      .gte("created_at", range.start)
      .lt("created_at", range.end)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.warn("Supabase admin orders by date warning:", error.message);
      return { orders: [], error: error.message };
    }

    return {
      orders: await hydrateOrderProductImages(
        supabase,
        (data as unknown as Order[]) || []
      ),
    };
  } catch (err) {
    console.error("Error fetching admin orders by date:", err);
    return {
      orders: [],
      error: err instanceof Error ? err.message : "Failed to load orders for date.",
    };
  }
}

/**
 * Fetches a single order by ID with complete order items and status history.
 */
export async function getAdminOrderById(id: string): Promise<Order | null> {
  try {
    if (!id) return null;

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("orders")
      .select(`
        *,
        items:order_items (
          *,
          product:products (
            id,
            name,
            weight_grams,
            length_cm,
            width_cm,
            height_cm,
            images:product_images (
              image_url,
              sort_order
            )
          )
        ),
        status_history:order_status_history (*)
      `)
      .eq("id", id)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    const order = data as Order;
    if (order.status_history && Array.isArray(order.status_history)) {
      order.status_history.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }

    // Hydrate product photos (including slug/ID fallback) and sort by sort_order
    await hydrateOrderProductImages(supabase, [order]);

    return order;
  } catch (err) {
    console.error("Error fetching admin order by ID:", err);
    return null;
  }
}

/**
 * Fetches multiple orders by their IDs for printing and bulk operations.
 */
export async function getAdminOrdersByIds(ids: string[]): Promise<Order[]> {
  if (!ids || ids.length === 0) return [];
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("orders")
      .select(`
        id,
        order_number,
        customer_name,
        customer_phone,
        customer_email,
        shipping_address_line1,
        shipping_address_line2,
        shipping_city,
        shipping_district,
        shipping_state,
        shipping_pincode,
        total_amount,
        subtotal,
        shipping_amount,
        order_status,
        payment_status,
        payment_provider,
        courier_partner,
        courier_service_name,
        awb_number,
        tracking_url,
        created_at
      `)
      .in("id", ids);

    if (error) {
      console.warn("Supabase admin orders by IDs warning:", error.message);
      return [];
    }

    const orderMap = new Map<string, Order>();
    ((data as unknown as Order[]) || []).forEach((o) => orderMap.set(o.id, o));

    // Preserve original ID order and deduplicate
    const result: Order[] = [];
    const seen = new Set<string>();
    for (const id of ids) {
      if (!seen.has(id) && orderMap.has(id)) {
        seen.add(id);
        result.push(orderMap.get(id)!);
      }
    }
    return result;
  } catch (err) {
    console.error("Error fetching admin orders by IDs:", err);
    return [];
  }
}


/**
 * Computes authoritative real-time metrics for the Admin Triage Dashboard from Supabase in parallel.
 */
export async function getAdminDashboardMetrics(): Promise<DashboardMetrics> {
  const fallback: DashboardMetrics = {
    totalOrdersCount: 0,
    totalRevenue: 0,
    totalCompletedOrdersCount: 0,
    totalPendingOrdersCount: 0,
    ordersToProcessCount: 0,
    awaitingDispatchCount: 0,
    paymentIssuesCount: 0,
    shippingHoldsCount: 0,
    missingTrackingCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    totalProductsCount: 0,
    activeProductsCount: 0,
    ordersTodayCount: 0,
    revenueToday: 0,
    recentOrders: [],
    activeCouriersCount: 0,
    totalCustomersCount: 0,
  };

  try {
    const supabase = await createClient();

    // Run all dashboard metric queries concurrently in parallel
    const [
      { data: orders, error: ordersErr },
      { data: products, error: prodsErr },
      { count: activeCouriers },
      { count: totalCustomers },
    ] = await Promise.all([
      supabase
        .from("orders")
        .select(`
          id,
          order_number,
          customer_name,
          customer_phone,
          customer_email,
          shipping_city,
          shipping_district,
          shipping_state,
          shipping_pincode,
          total_amount,
          payment_status,
          order_status,
          courier_partner,
          awb_number,
          created_at,
          items:order_items (
            id,
            product_id,
            product_name,
            product_slug,
            quantity,
            product:products (
              id,
              name,
              images:product_images (
                image_url,
                sort_order
              )
            )
          )
        `)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("products")
        .select("id, availability, status"),
      supabase
        .from("couriers")
        .select("*", { count: "exact", head: true })
        .eq("status", "active"),
      supabase
        .from("customers")
        .select("*", { count: "exact", head: true }),
    ]);

    if (ordersErr) console.warn("Dashboard orders metrics warning:", ordersErr.message);
    if (prodsErr) console.warn("Dashboard products metrics warning:", prodsErr.message);

    const allOrders = await hydrateOrderProductImages(
      supabase,
      (orders as unknown as Order[]) || []
    );
    const allProducts = products || [];

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    // Order metrics calculations
    const ordersToProcess = allOrders.filter(
      (o) => o.payment_status === "paid" && (o.order_status === "pending" || o.order_status === "processing")
    ).length;

    const awaitingDispatch = allOrders.filter(
      (o) => o.order_status === "processing"
    ).length;

    const paymentIssues = allOrders.filter(
      (o) => o.payment_status === "failed"
    ).length;

    const shippingHolds = allOrders.filter(
      (o) => o.order_status === "pending" && !o.courier_partner
    ).length;

    const missingTracking = allOrders.filter(
      (o) => (o.order_status === "processing" || o.order_status === "shipped") && !o.awb_number
    ).length;

    const ordersToday = allOrders.filter((o) => {
      const placed = new Date(o.created_at).getTime();
      return placed >= startOfToday;
    });

    const revenueToday = ordersToday
      .filter((o) => o.payment_status === "paid")
      .reduce((acc, o) => acc + Number(o.total_amount || 0), 0);

    // Total order metrics calculations
    const totalOrdersCount = allOrders.length;
    const totalRevenue = allOrders
      .filter((o) => o.payment_status === "paid")
      .reduce((acc, o) => acc + Number(o.total_amount || 0), 0);
    const totalCompletedOrdersCount = allOrders.filter(
      (o) => o.order_status === "delivered"
    ).length;
    const totalPendingOrdersCount = allOrders.filter(
      (o) => o.order_status === "pending"
    ).length;

    // Product inventory metrics
    const lowStockCount = allProducts.filter((p) => p.availability === "low_stock").length;
    const outOfStockCount = allProducts.filter((p) => p.availability === "out_of_stock").length;
    const totalProductsCount = allProducts.length;
    const activeProductsCount = allProducts.filter((p) => p.status === "active").length;

    return {
      totalOrdersCount,
      totalRevenue,
      totalCompletedOrdersCount,
      totalPendingOrdersCount,
      ordersToProcessCount: ordersToProcess,
      awaitingDispatchCount: awaitingDispatch,
      paymentIssuesCount: paymentIssues,
      shippingHoldsCount: shippingHolds,
      missingTrackingCount: missingTracking,
      lowStockCount,
      outOfStockCount,
      totalProductsCount,
      activeProductsCount,
      ordersTodayCount: ordersToday.length,
      revenueToday,
      recentOrders: allOrders.slice(0, 10),
      activeCouriersCount: activeCouriers || 0,
      totalCustomersCount: totalCustomers || 0,
    };
  } catch (err) {
    console.error("Error computing dashboard metrics:", err);
    return fallback;
  }
}
