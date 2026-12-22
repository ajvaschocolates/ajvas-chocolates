"use server";

import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/supabase/auth";
import { revalidatePath } from "next/cache";
import { validateImageInput } from "@/lib/validation/image-url";
import {
  generateGiftBoxSignedUploadParams,
  destroyCloudinaryAssetByUrlOrId,
  cleanupReplacedCloudinaryAsset,
  extractCloudinaryPublicId,
  SignedUploadParams,
} from "@/lib/cloudinary/server";
import type { GiftBoxWithUsage } from "@/types/gift-box";

export interface GiftBoxActionResult {
  success: boolean;
  error?: string;
  giftBox?: GiftBoxWithUsage;
  giftBoxes?: GiftBoxWithUsage[];
  removedFromProductsCount?: number;
}

export interface GiftBoxUploadSignatureResult {
  success: boolean;
  error?: string;
  params?: SignedUploadParams;
}

function revalidateGiftBoxPaths() {
  revalidatePath("/admin/gift-boxes");
  revalidatePath("/admin/products");
  revalidatePath("/shop");
  revalidatePath("/products/[slug]", "page");
  revalidatePath("/");
}

/**
 * Generates signed Cloudinary upload parameters for uploading gift box images.
 */
export async function getCloudinaryGiftBoxUploadSignatureAction(
  targetId: string = "box"
): Promise<GiftBoxUploadSignatureResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  try {
    const params = generateGiftBoxSignedUploadParams(targetId);
    return { success: true, params };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to generate upload signature.",
    };
  }
}

/**
 * Creates a single gift box record.
 */
export async function createGiftBoxAction(
  formData: FormData
): Promise<GiftBoxActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  const name = ((formData.get("name") as string) || "").trim();
  const imageUrlRaw = ((formData.get("image_url") as string) || "").trim();
  const imagePublicIdRaw = ((formData.get("image_public_id") as string) || "").trim();
  const isInStockRaw = formData.get("is_in_stock");
  const isInStock =
    isInStockRaw === null ? true : isInStockRaw === "true" || isInStockRaw === "on";
  const sortOrderRaw = formData.get("sort_order");
  const sortOrder =
    sortOrderRaw !== null && sortOrderRaw !== ""
      ? parseInt(String(sortOrderRaw), 10)
      : 0;

  if (!name) {
    return { success: false, error: "Gift box name is required." };
  }

  if (!imageUrlRaw) {
    return { success: false, error: "Please upload or provide an image for the gift box." };
  }

  const imgValidation = validateImageInput(imageUrlRaw, name);
  if (!imgValidation.valid || !imgValidation.url) {
    return {
      success: false,
      error: imgValidation.error || "Invalid gift box image URL.",
    };
  }

  const imagePublicId =
    imagePublicIdRaw || extractCloudinaryPublicId(imgValidation.url) || null;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("gift_boxes")
      .insert({
        name,
        image_url: imgValidation.url,
        image_public_id: imagePublicId,
        is_in_stock: isInStock,
        sort_order: Number.isNaN(sortOrder) ? 0 : sortOrder,
      })
      .select("*")
      .single();

    if (error || !data) {
      return {
        success: false,
        error: error?.message || "Failed to create gift box.",
      };
    }

    revalidateGiftBoxPaths();

    return {
      success: true,
      giftBox: {
        ...data,
        is_in_stock: Boolean(data.is_in_stock),
        assigned_product_count: 0,
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}

/**
 * Bulk creates multiple gift boxes at once (e.g., uploading 10 boxes in a batch).
 */
export async function createBulkGiftBoxesAction(
  boxes: Array<{
    name: string;
    image_url: string;
    image_public_id?: string | null;
    is_in_stock?: boolean;
  }>
): Promise<GiftBoxActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!Array.isArray(boxes) || boxes.length === 0) {
    return { success: false, error: "Please upload at least one gift box image." };
  }

  const recordsToInsert: Array<{
    name: string;
    image_url: string;
    image_public_id: string | null;
    is_in_stock: boolean;
    sort_order: number;
  }> = [];

  for (let i = 0; i < boxes.length; i++) {
    const item = boxes[i];
    const cleanName = (item.name || "").trim() || `Gift Box ${i + 1}`;
    const cleanUrl = (item.image_url || "").trim();
    if (!cleanUrl) continue;

    const imgValidation = validateImageInput(cleanUrl, cleanName);
    if (!imgValidation.valid || !imgValidation.url) {
      return {
        success: false,
        error: `Invalid image for "${cleanName}": ${imgValidation.error || "Invalid URL."}`,
      };
    }

    const publicId =
      (item.image_public_id || "").trim() ||
      extractCloudinaryPublicId(imgValidation.url) ||
      null;

    recordsToInsert.push({
      name: cleanName,
      image_url: imgValidation.url,
      image_public_id: publicId,
      is_in_stock: item.is_in_stock !== false,
      sort_order: i,
    });
  }

  if (recordsToInsert.length === 0) {
    return { success: false, error: "No valid gift boxes to save." };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("gift_boxes")
      .insert(recordsToInsert)
      .select("*");

    if (error || !data) {
      return {
        success: false,
        error: error?.message || "Failed to save gift boxes.",
      };
    }

    revalidateGiftBoxPaths();

    return {
      success: true,
      giftBoxes: data.map((row) => ({
        ...row,
        is_in_stock: Boolean(row.is_in_stock),
        assigned_product_count: 0,
      })),
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}

/**
 * Updates a gift box's name, image, sort order, and stock status.
 * If marked Out of Stock (`is_in_stock = false`), automatically removes it from
 * all products in `product_gift_boxes`.
 */
export async function updateGiftBoxAction(
  giftBoxId: string,
  formData: FormData
): Promise<GiftBoxActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!giftBoxId) {
    return { success: false, error: "Gift Box ID is required." };
  }

  const name = ((formData.get("name") as string) || "").trim();
  const imageUrlRaw = ((formData.get("image_url") as string) || "").trim();
  const imagePublicIdRaw = ((formData.get("image_public_id") as string) || "").trim();
  const isInStockRaw = formData.get("is_in_stock");
  const isInStock =
    isInStockRaw === null ? true : isInStockRaw === "true" || isInStockRaw === "on";
  const sortOrderRaw = formData.get("sort_order");
  const sortOrder =
    sortOrderRaw !== null && sortOrderRaw !== ""
      ? parseInt(String(sortOrderRaw), 10)
      : 0;

  if (!name) {
    return { success: false, error: "Gift box name is required." };
  }
  if (!imageUrlRaw) {
    return { success: false, error: "Gift box image is required." };
  }

  const imgValidation = validateImageInput(imageUrlRaw, name);
  if (!imgValidation.valid || !imgValidation.url) {
    return {
      success: false,
      error: imgValidation.error || "Invalid gift box image URL.",
    };
  }

  const imagePublicId =
    imagePublicIdRaw || extractCloudinaryPublicId(imgValidation.url) || null;

  try {
    const supabase = await createClient();

    const { data: existingBox } = await supabase
      .from("gift_boxes")
      .select("image_url, image_public_id, is_in_stock")
      .eq("id", giftBoxId)
      .maybeSingle();

    let removedFromProductsCount = 0;
    if (!isInStock) {
      const { count } = await supabase
        .from("product_gift_boxes")
        .select("*", { count: "exact", head: true })
        .eq("gift_box_id", giftBoxId);
      removedFromProductsCount = count || 0;
    }

    const { data: updated, error: updateErr } = await supabase
      .from("gift_boxes")
      .update({
        name,
        image_url: imgValidation.url,
        image_public_id: imagePublicId,
        is_in_stock: isInStock,
        sort_order: Number.isNaN(sortOrder) ? 0 : sortOrder,
        updated_at: new Date().toISOString(),
      })
      .eq("id", giftBoxId)
      .select("*")
      .single();

    if (updateErr || !updated) {
      return {
        success: false,
        error: updateErr?.message || "Failed to update gift box.",
      };
    }

    // Explicitly purge product associations when marked out of stock (in addition to DB trigger)
    if (!isInStock) {
      await supabase
        .from("product_gift_boxes")
        .delete()
        .eq("gift_box_id", giftBoxId);
    }

    // Reclaim replaced Cloudinary image if image changed
    if (existingBox) {
      await cleanupReplacedCloudinaryAsset(
        existingBox.image_public_id,
        existingBox.image_url,
        imagePublicId,
        imgValidation.url
      ).catch(() => {});
    }

    let remainingCount = 0;
    if (isInStock) {
      const { count } = await supabase
        .from("product_gift_boxes")
        .select("*", { count: "exact", head: true })
        .eq("gift_box_id", giftBoxId);
      remainingCount = count || 0;
    }

    revalidateGiftBoxPaths();

    return {
      success: true,
      removedFromProductsCount,
      giftBox: {
        ...updated,
        is_in_stock: Boolean(updated.is_in_stock),
        assigned_product_count: remainingCount,
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}

/**
 * Toggles a gift box between In Stock and Out of Stock.
 * When marked Out of Stock:
 *  - Automatically removes the box from ALL products where it was selected
 *  - Prevents it from appearing in product dropdowns or storefront product pages
 */
export async function toggleGiftBoxStockAction(
  giftBoxId: string,
  nextInStock: boolean
): Promise<GiftBoxActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!giftBoxId) {
    return { success: false, error: "Gift Box ID is required." };
  }

  try {
    const supabase = await createClient();

    let removedFromProductsCount = 0;
    if (!nextInStock) {
      const { count } = await supabase
        .from("product_gift_boxes")
        .select("*", { count: "exact", head: true })
        .eq("gift_box_id", giftBoxId);
      removedFromProductsCount = count || 0;
    }

    const { data: updated, error: updateErr } = await supabase
      .from("gift_boxes")
      .update({
        is_in_stock: nextInStock,
        updated_at: new Date().toISOString(),
      })
      .eq("id", giftBoxId)
      .select("*")
      .single();

    if (updateErr || !updated) {
      return {
        success: false,
        error: updateErr?.message || "Failed to update gift box stock status.",
      };
    }

    // Explicit cleanup in addition to PostgreSQL trigger
    if (!nextInStock) {
      await supabase
        .from("product_gift_boxes")
        .delete()
        .eq("gift_box_id", giftBoxId);
    }

    revalidateGiftBoxPaths();

    return {
      success: true,
      removedFromProductsCount,
      giftBox: {
        ...updated,
        is_in_stock: Boolean(updated.is_in_stock),
        assigned_product_count: 0,
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}

/**
 * Permanently deletes a gift box and cleans up its Cloudinary media asset.
 * Product links cascade delete; historical order_items retain their name & image snapshots.
 */
export async function deleteGiftBoxAction(
  giftBoxId: string
): Promise<GiftBoxActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!giftBoxId) {
    return { success: false, error: "Gift Box ID is required." };
  }

  try {
    const supabase = await createClient();

    const { data: existing } = await supabase
      .from("gift_boxes")
      .select("image_url, image_public_id")
      .eq("id", giftBoxId)
      .maybeSingle();

    const { error } = await supabase
      .from("gift_boxes")
      .delete()
      .eq("id", giftBoxId);

    if (error) {
      return {
        success: false,
        error: error.message || "Failed to delete gift box.",
      };
    }

    if (existing) {
      await destroyCloudinaryAssetByUrlOrId(
        existing.image_public_id,
        existing.image_url
      ).catch(() => {});
    }

    revalidateGiftBoxPaths();

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}
