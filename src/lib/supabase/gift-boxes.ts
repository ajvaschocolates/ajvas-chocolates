import { createClient as createPublicClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "./server";
import { getSupabaseEnv } from "./env";
import { GiftBox, GiftBoxWithUsage } from "@/types/gift-box";

function getAnonClient() {
  const { supabaseUrl, supabasePublishableKey } = getSupabaseEnv();
  return createPublicClient(supabaseUrl, supabasePublishableKey);
}

/**
 * Admin: Fetches all gift boxes (in-stock and out-of-stock) along with the
 * count of products currently linked to each box.
 */
export async function getAllAdminGiftBoxes(): Promise<GiftBoxWithUsage[]> {
  try {
    const supabase = await createServerClient();
    const { data, error } = await supabase
      .from("gift_boxes")
      .select(`
        id,
        name,
        image_url,
        image_public_id,
        is_in_stock,
        sort_order,
        created_at,
        updated_at,
        product_gift_boxes (
          product_id
        )
      `)
      .order("is_in_stock", { ascending: false })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("Supabase admin gift_boxes query warning:", error.message);
      return [];
    }

    const rows = (data as Array<
      GiftBox & { product_gift_boxes?: Array<{ product_id: string }> | null }
    >) || [];

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      image_url: row.image_url,
      image_public_id: row.image_public_id || null,
      is_in_stock: Boolean(row.is_in_stock),
      sort_order: row.sort_order ?? 0,
      created_at: row.created_at,
      updated_at: row.updated_at,
      assigned_product_count: Array.isArray(row.product_gift_boxes)
        ? row.product_gift_boxes.length
        : 0,
    }));
  } catch (err) {
    console.error("Error fetching admin gift boxes:", err);
    return [];
  }
}

/**
 * Admin: Fetches ONLY in-stock gift boxes for the product Add/Edit dropdown.
 * Out-of-stock boxes are strictly excluded.
 */
export async function getInStockAdminGiftBoxes(): Promise<GiftBox[]> {
  try {
    const supabase = await createServerClient();
    const { data, error } = await supabase
      .from("gift_boxes")
      .select("id, name, image_url, image_public_id, is_in_stock, sort_order, created_at, updated_at")
      .eq("is_in_stock", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("Supabase in-stock gift_boxes query warning:", error.message);
      return [];
    }

    return (data as GiftBox[]) || [];
  } catch (err) {
    console.error("Error fetching in-stock gift boxes:", err);
    return [];
  }
}

/**
 * Admin: Fetches the currently assigned IN-STOCK gift box IDs for a product.
 */
export async function getProductAssignedGiftBoxIds(productId: string): Promise<string[]> {
  if (!productId) return [];
  try {
    const supabase = await createServerClient();
    const { data, error } = await supabase
      .from("product_gift_boxes")
      .select(`
        gift_box_id,
        gift_box:gift_boxes!inner (
          id,
          is_in_stock
        )
      `)
      .eq("product_id", productId)
      .eq("gift_box.is_in_stock", true);

    if (error) {
      console.warn("Supabase product_gift_boxes query warning:", error.message);
      return [];
    }

    return ((data as Array<{ gift_box_id: string }>) || []).map((r) => r.gift_box_id);
  } catch (err) {
    console.error("Error fetching product gift box IDs:", err);
    return [];
  }
}

/**
 * Storefront (Public): Fetches all available (in-stock) gift boxes assigned
 * to a specific product, sorted by display order.
 * Gracefully returns [] if migration 006 has not been applied yet.
 */
export async function getAvailableGiftBoxesForProduct(productId: string): Promise<GiftBox[]> {
  if (!productId) return [];
  try {
    const supabase = getAnonClient();
    const { data, error } = await supabase
      .from("product_gift_boxes")
      .select(`
        gift_box:gift_boxes!inner (
          id,
          name,
          image_url,
          image_public_id,
          is_in_stock,
          sort_order,
          created_at,
          updated_at
        )
      `)
      .eq("product_id", productId)
      .eq("gift_box.is_in_stock", true);

    if (error) {
      // Table may not exist yet before migration 006
      return [];
    }

    const boxes: GiftBox[] = [];
    for (const row of (data as unknown as Array<{ gift_box: GiftBox | GiftBox[] | null }>) || []) {
      const box = Array.isArray(row.gift_box) ? row.gift_box[0] : row.gift_box;
      if (box && box.is_in_stock) {
        boxes.push(box);
      }
    }

    boxes.sort((a, b) => {
      if ((a.sort_order ?? 0) !== (b.sort_order ?? 0)) {
        return (a.sort_order ?? 0) - (b.sort_order ?? 0);
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return boxes;
  } catch {
    return [];
  }
}
