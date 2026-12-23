"use server";

import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/supabase/auth";
import { revalidatePath } from "next/cache";
import { validateImageInput } from "@/lib/validation/image-url";
import { generateSlug } from "@/lib/utils/slugify";
import { ProductImage } from "@/types/catalog";
import {
  generateSignedUploadParams,
  destroyCloudinaryAsset,
  destroyCloudinaryAssetByUrlOrId,
  cleanupReplacedCloudinaryAsset,
  verifyCloudinaryAssetProductOwnership,
  extractCloudinaryPublicId,
  SignedUploadParams,
} from "@/lib/cloudinary/server";

export interface ProductActionResult {
  success: boolean;
  error?: string;
  productId?: string;
}

export interface ProductImageActionResult {
  success: boolean;
  error?: string;
  warning?: string;
  cleanupPublicId?: string;
  image?: ProductImage;
  images?: ProductImage[];
}

export interface UploadSignatureResult {
  success: boolean;
  error?: string;
  params?: SignedUploadParams;
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Helper to fetch authoritative sorted product images list.
 */
async function fetchAuthoritativeProductImages(
  supabase: SupabaseServerClient,
  productId: string
): Promise<ProductImage[]> {
  const { data } = await supabase
    .from("product_images")
    .select("*")
    .eq("product_id", productId)
    .order("sort_order", { ascending: true });

  return (data as ProductImage[]) || [];
}

/**
 * Synchronizes a product's assigned gift boxes (`product_gift_boxes`).
 * Enforces server-side that ONLY currently in-stock boxes can be linked.
 * Gracefully no-ops if migration 006 has not yet been applied.
 */
async function syncProductGiftBoxes(
  supabase: SupabaseServerClient,
  productId: string,
  formData: FormData
): Promise<void> {
  if (!formData.has("gift_box_ids")) return;

  const raw = ((formData.get("gift_box_ids") as string) || "").trim();
  let requestedIds: string[] = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        requestedIds = Array.from(
          new Set(
            parsed.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
          )
        );
      }
    } catch {
      requestedIds = [];
    }
  }

  try {
    // Only allow linking currently in-stock gift boxes
    let validInStockIds: string[] = [];
    if (requestedIds.length > 0) {
      const { data: inStockRows, error: boxFetchErr } = await supabase
        .from("gift_boxes")
        .select("id")
        .in("id", requestedIds)
        .eq("is_in_stock", true);

      if (boxFetchErr) {
        // Table may not exist yet before migration 006
        return;
      }
      validInStockIds = (inStockRows || []).map((r) => r.id);
    }

    // Clear existing associations and insert validated in-stock ones
    const { error: delErr } = await supabase
      .from("product_gift_boxes")
      .delete()
      .eq("product_id", productId);

    if (delErr) {
      return;
    }

    if (validInStockIds.length > 0) {
      await supabase.from("product_gift_boxes").insert(
        validInStockIds.map((giftBoxId) => ({
          product_id: productId,
          gift_box_id: giftBoxId,
        }))
      );
    }
  } catch {
    // Gracefully skip if gift_boxes tables don't exist yet
  }
}

/**
 * Server Action to generate signed Cloudinary upload parameters for a specific product.
 * Enforces admin authorization and locks folder/public_id parameters.
 */
export async function getCloudinaryUploadSignatureAction(
  productId: string
): Promise<UploadSignatureResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!productId) {
    return { success: false, error: "Product ID is required." };
  }

  try {
    const supabase = await createClient();

    // Verify product exists unless creating a new product draft (e.g. productId starts with 'new' or 'temp')
    const isNewDraft = productId === "new" || productId.startsWith("new_") || productId.startsWith("temp_") || productId === "create";
    if (!isNewDraft) {
      const { data: product, error: prodErr } = await supabase
        .from("products")
        .select("id")
        .eq("id", productId)
        .maybeSingle();

      if (prodErr || !product) {
        return { success: false, error: "Target product does not exist." };
      }
    }

    const params = generateSignedUploadParams(productId);
    return { success: true, params };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to generate upload signature.",
    };
  }
}

export async function createProductAction(
  formData: FormData
): Promise<ProductActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  const name = (formData.get("name") as string || "").trim();
  let slug = (formData.get("slug") as string || "").trim();
  const categoryId = (formData.get("category_id") as string || "").trim() || null;
  const description = (formData.get("description") as string || "").trim() || null;
  const price = parseFloat(formData.get("price") as string || "0");
  const rawDiscountType = (formData.get("discount_type") as string || "none") as "none" | "percentage" | "fixed";
  const discountType: "none" | "percentage" | "fixed" =
    rawDiscountType === "percentage" || rawDiscountType === "fixed" ? rawDiscountType : "none";
  const rawDiscountValue = parseFloat(formData.get("discount_value") as string || "0");
  const discountValue = discountType === "none" ? 0 : rawDiscountValue;
  const status = (formData.get("status") as string || "active") as "active" | "inactive";
  const availability = (formData.get("availability") as string || "in_stock") as "in_stock" | "low_stock" | "out_of_stock";
  const weightGramsRaw = (formData.get("weight_grams") as string || "").trim();
  let weightGrams = 500;
  if (weightGramsRaw) {
    const parsed = parseFloat(weightGramsRaw);
    if (isNaN(parsed) || parsed < 0) {
      return { success: false, error: "Product weight cannot be negative." };
    }
    if (parsed === 0) {
      return { success: false, error: "Product weight must be greater than zero." };
    }
    weightGrams = Math.round(parsed);
  }
  const showWeightRaw = formData.get("show_weight");
  const showWeight = showWeightRaw === null ? true : showWeightRaw === "true" || showWeightRaw === "on";
  const lengthCm = parseFloat(formData.get("length_cm") as string || "0") || null;
  const widthCm = parseFloat(formData.get("width_cm") as string || "0") || null;
  const heightCm = parseFloat(formData.get("height_cm") as string || "0") || null;
  const shippingKerala = parseFloat(formData.get("shipping_kerala") as string || "0");
  const shippingTnKar = parseFloat(formData.get("shipping_tn_kar") as string || "0");
  const shippingOther = parseFloat(formData.get("shipping_other") as string || "0");
  const imageUrl = (formData.get("image_url") as string || "").trim() || null;
  const cloudinaryPublicIdFromForm = (formData.get("cloudinary_public_id") as string || "").trim() || null;

  if (!name) {
    return { success: false, error: "Product name is required." };
  }

  if (isNaN(price) || price < 0) {
    return { success: false, error: "Valid price is required." };
  }

  if (isNaN(discountValue) || discountValue < 0 || !Number.isFinite(discountValue)) {
    return { success: false, error: "Discount value cannot be negative." };
  }

  if (discountType === "percentage" && discountValue > 100) {
    return { success: false, error: "Percentage discount cannot exceed 100%." };
  }

  if (discountType === "fixed" && discountValue > price) {
    return { success: false, error: "Fixed discount cannot exceed the original price." };
  }

  if (isNaN(weightGrams) || weightGrams <= 0) {
    return { success: false, error: "Valid weight (in grams) is required for shipping calculations." };
  }

  if (isNaN(shippingKerala) || shippingKerala < 0 || !Number.isFinite(shippingKerala)) {
    return { success: false, error: "Valid Kerala shipping charge is required (0.00 or higher)." };
  }

  if (isNaN(shippingTnKar) || shippingTnKar < 0 || !Number.isFinite(shippingTnKar)) {
    return { success: false, error: "Valid TN & Karnataka shipping charge is required (0.00 or higher)." };
  }

  if (isNaN(shippingOther) || shippingOther < 0 || !Number.isFinite(shippingOther)) {
    return { success: false, error: "Valid Other States shipping charge is required (0.00 or higher)." };
  }

  slug = slug ? generateSlug(slug) : generateSlug(name);

  try {
    const supabase = await createClient();

    const { data: newProduct, error: insertError } = await supabase
      .from("products")
      .insert({
        name,
        slug,
        category_id: categoryId,
        description,
        price,
        discount_type: discountType,
        discount_value: discountValue,
        status,
        availability,
        weight_grams: weightGrams,
        show_weight: showWeight,
        length_cm: lengthCm,
        width_cm: widthCm,
        height_cm: heightCm,
        shipping_kerala: shippingKerala,
        shipping_tn_kar: shippingTnKar,
        shipping_other: shippingOther,
      })
      .select("id")
      .single();

    if (insertError || !newProduct) {
      const isDuplicateSlug =
        insertError?.message?.includes("products_slug_key") ||
        insertError?.message?.includes("duplicate key");
      return {
        success: false,
        error: isDuplicateSlug
          ? "A product with this URL slug already exists. Please choose a different slug."
          : insertError?.message || "Failed to create product record.",
      };
    }

    // Attach initial images (supports single or multiple with designated Main Image at sort_order 0)
    const imagesJsonStr = (formData.get("images_json") as string || "").trim();
    let parsedImages: Array<{ image_url: string; cloudinary_public_id?: string; alt_text?: string; sort_order?: number }> = [];
    if (imagesJsonStr) {
      try {
        parsedImages = JSON.parse(imagesJsonStr);
      } catch {
        parsedImages = [];
      }
    }

    if (Array.isArray(parsedImages) && parsedImages.length > 0) {
      const recordsToInsert = parsedImages.map((img, idx) => {
        const imageValidation = validateImageInput(img.image_url, name);
        const validUrl = imageValidation.valid && imageValidation.url ? imageValidation.url : img.image_url;
        const publicId =
          (img.cloudinary_public_id || "").trim() ||
          extractCloudinaryPublicId(validUrl) ||
          `external_url_${crypto.randomUUID()}`;
        return {
          product_id: newProduct.id,
          image_url: validUrl,
          cloudinary_public_id: publicId,
          alt_text: img.alt_text || imageValidation.altText || name,
          sort_order: typeof img.sort_order === "number" ? img.sort_order : idx,
        };
      });

      await supabase.from("product_images").insert(recordsToInsert);
    } else if (imageUrl) {
      const imageValidation = validateImageInput(imageUrl, name);
      if (imageValidation.valid && imageValidation.url) {
        const publicId =
          cloudinaryPublicIdFromForm ||
          extractCloudinaryPublicId(imageValidation.url) ||
          `external_url_${crypto.randomUUID()}`;

        await supabase.from("product_images").insert({
          product_id: newProduct.id,
          image_url: imageValidation.url,
          cloudinary_public_id: publicId,
          alt_text: imageValidation.altText || name,
          sort_order: 0,
        });
      }
    }

    // Sync assigned in-stock gift boxes
    await syncProductGiftBoxes(supabase, newProduct.id, formData);

    revalidatePath("/admin/products");
    revalidatePath("/admin/gift-boxes");
    revalidatePath("/shop");
    revalidatePath("/");

    return { success: true, productId: newProduct.id };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}

export async function updateProductAction(
  productId: string,
  formData: FormData
): Promise<ProductActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!productId) {
    return { success: false, error: "Product ID is required for updating." };
  }

  const name = (formData.get("name") as string || "").trim();
  let slug = (formData.get("slug") as string || "").trim();
  const categoryId = (formData.get("category_id") as string || "").trim() || null;
  const description = (formData.get("description") as string || "").trim() || null;
  const price = parseFloat(formData.get("price") as string || "0");
  const rawDiscountType = (formData.get("discount_type") as string || "none") as "none" | "percentage" | "fixed";
  const discountType: "none" | "percentage" | "fixed" =
    rawDiscountType === "percentage" || rawDiscountType === "fixed" ? rawDiscountType : "none";
  const rawDiscountValue = parseFloat(formData.get("discount_value") as string || "0");
  const discountValue = discountType === "none" ? 0 : rawDiscountValue;
  const status = (formData.get("status") as string || "active") as "active" | "inactive";
  const availability = (formData.get("availability") as string || "in_stock") as "in_stock" | "low_stock" | "out_of_stock";
  const weightGramsRaw = (formData.get("weight_grams") as string || "").trim();
  let weightGrams = 500;
  if (weightGramsRaw) {
    const parsed = parseFloat(weightGramsRaw);
    if (isNaN(parsed) || parsed < 0) {
      return { success: false, error: "Product weight cannot be negative." };
    }
    if (parsed === 0) {
      return { success: false, error: "Product weight must be greater than zero." };
    }
    weightGrams = Math.round(parsed);
  }
  const showWeightRaw = formData.get("show_weight");
  const showWeight = showWeightRaw === null ? true : showWeightRaw === "true" || showWeightRaw === "on";
  const lengthCm = parseFloat(formData.get("length_cm") as string || "0") || null;
  const widthCm = parseFloat(formData.get("width_cm") as string || "0") || null;
  const heightCm = parseFloat(formData.get("height_cm") as string || "0") || null;
  const shippingKerala = parseFloat(formData.get("shipping_kerala") as string || "0");
  const shippingTnKar = parseFloat(formData.get("shipping_tn_kar") as string || "0");
  const shippingOther = parseFloat(formData.get("shipping_other") as string || "0");
  const imageUrl = (formData.get("image_url") as string || "").trim() || null;
  const cloudinaryPublicIdFromForm = (formData.get("cloudinary_public_id") as string || "").trim() || null;

  if (!name) {
    return { success: false, error: "Product name is required." };
  }

  if (isNaN(price) || price < 0) {
    return { success: false, error: "Valid price is required." };
  }

  if (isNaN(discountValue) || discountValue < 0 || !Number.isFinite(discountValue)) {
    return { success: false, error: "Discount value cannot be negative." };
  }

  if (discountType === "percentage" && discountValue > 100) {
    return { success: false, error: "Percentage discount cannot exceed 100%." };
  }

  if (discountType === "fixed" && discountValue > price) {
    return { success: false, error: "Fixed discount cannot exceed the original price." };
  }

  if (isNaN(weightGrams) || weightGrams <= 0) {
    return { success: false, error: "Valid weight (in grams) is required for shipping calculations." };
  }

  if (isNaN(shippingKerala) || shippingKerala < 0 || !Number.isFinite(shippingKerala)) {
    return { success: false, error: "Valid Kerala shipping charge is required (0.00 or higher)." };
  }

  if (isNaN(shippingTnKar) || shippingTnKar < 0 || !Number.isFinite(shippingTnKar)) {
    return { success: false, error: "Valid TN & Karnataka shipping charge is required (0.00 or higher)." };
  }

  if (isNaN(shippingOther) || shippingOther < 0 || !Number.isFinite(shippingOther)) {
    return { success: false, error: "Valid Other States shipping charge is required (0.00 or higher)." };
  }

  slug = slug ? generateSlug(slug) : generateSlug(name);

  try {
    const supabase = await createClient();

    const { error: updateError } = await supabase
      .from("products")
      .update({
        name,
        slug,
        category_id: categoryId,
        description,
        price,
        discount_type: discountType,
        discount_value: discountValue,
        status,
        availability,
        weight_grams: weightGrams,
        show_weight: showWeight,
        length_cm: lengthCm,
        width_cm: widthCm,
        height_cm: heightCm,
        shipping_kerala: shippingKerala,
        shipping_tn_kar: shippingTnKar,
        shipping_other: shippingOther,
        updated_at: new Date().toISOString(),
      })
      .eq("id", productId);

    if (updateError) {
      const isDuplicateSlug =
        updateError.message?.includes("products_slug_key") ||
        updateError.message?.includes("duplicate key");
      return {
        success: false,
        error: isDuplicateSlug
          ? "A product with this URL slug already exists. Please choose a different slug."
          : updateError.message,
      };
    }

    // Handle legacy form imageUrl synchronization safely
    if (imageUrl) {
      const imageValidation = validateImageInput(imageUrl, name);
      if (imageValidation.valid && imageValidation.url) {
        const { data: existingImages, error: fetchImgErr } = await supabase
          .from("product_images")
          .select("id, image_url, cloudinary_public_id")
          .eq("product_id", productId)
          .order("sort_order", { ascending: true })
          .limit(1);

        if (fetchImgErr) {
          return { success: false, error: `Failed to query product images: ${fetchImgErr.message}` };
        }

        if (existingImages && existingImages.length > 0) {
          // Only update primary image if the URL has actually changed from current primary
          if (existingImages[0].image_url !== imageValidation.url) {
            const newPublicId =
              cloudinaryPublicIdFromForm ||
              extractCloudinaryPublicId(imageValidation.url) ||
              `external_url_${crypto.randomUUID()}`;

            const { error: imgUpdateErr } = await supabase
              .from("product_images")
              .update({
                image_url: imageValidation.url,
                cloudinary_public_id: newPublicId,
                updated_at: new Date().toISOString(),
              })
              .eq("id", existingImages[0].id);

            if (imgUpdateErr) {
              return { success: false, error: `Failed to update primary product image: ${imgUpdateErr.message}` };
            }

            await cleanupReplacedCloudinaryAsset(
              existingImages[0].cloudinary_public_id,
              existingImages[0].image_url,
              newPublicId,
              imageValidation.url
            ).catch(() => {});
          }
        } else {
          // Insert initial primary image if no images exist yet
          const publicId =
            cloudinaryPublicIdFromForm ||
            extractCloudinaryPublicId(imageValidation.url) ||
            `external_url_${crypto.randomUUID()}`;

          const { error: imgInsertErr } = await supabase.from("product_images").insert({
            product_id: productId,
            image_url: imageValidation.url,
            cloudinary_public_id: publicId,
            alt_text: imageValidation.altText || name,
            sort_order: 0,
          });

          if (imgInsertErr) {
            return { success: false, error: `Failed to attach primary product image: ${imgInsertErr.message}` };
          }
        }
      }
    }

    // Sync assigned in-stock gift boxes
    await syncProductGiftBoxes(supabase, productId, formData);

    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${productId}`);
    revalidatePath("/admin/gift-boxes");
    revalidatePath("/shop");
    if (slug) {
      revalidatePath(`/products/${slug}`);
    }
    revalidatePath("/");

    return { success: true, productId };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}

export async function toggleProductStatusAction(
  productId: string,
  currentStatus: "active" | "inactive"
): Promise<ProductActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  const newStatus = currentStatus === "active" ? "inactive" : "active";

  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from("products")
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", productId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${productId}`);
    revalidatePath("/shop");
    revalidatePath("/");

    return { success: true, productId };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}

/**
 * Adds a new image to a product.
 * Supports Cloudinary direct public_id or external URL fallback with UUID.
 * Includes orphan asset cleanup if Supabase INSERT fails.
 */
export async function addProductImageAction(
  productId: string,
  imageUrl: string,
  altText?: string,
  cloudinaryPublicId?: string
): Promise<ProductImageActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!productId) {
    return { success: false, error: "Product ID is required." };
  }

  const validation = validateImageInput(imageUrl, altText);
  if (!validation.valid || !validation.url) {
    return {
      success: false,
      error: validation.error || "Invalid image URL format.",
    };
  }

  try {
    const supabase = await createClient();

    // Verify target product exists
    const { data: product, error: prodErr } = await supabase
      .from("products")
      .select("id")
      .eq("id", productId)
      .maybeSingle();

    if (prodErr || !product) {
      return { success: false, error: "Target product does not exist." };
    }

    // Determine public ID and verify Cloudinary asset server-side
    let finalPublicId = (cloudinaryPublicId || "").trim();
    let isVerifiedCloudinaryAsset = false;

    const isCloudinaryUrl =
      validation.url.includes("cloudinary.com") ||
      validation.url.includes("res.cloudinary.com");

    // Reject ambiguous or invalid pairings
    if (finalPublicId.startsWith("external_url_") && isCloudinaryUrl) {
      return {
        success: false,
        error: "Invalid request: external URL marker cannot be paired with an uploaded image URL.",
      };
    }

    if (finalPublicId && !finalPublicId.startsWith("external_url_")) {
      if (!isCloudinaryUrl) {
        return {
          success: false,
          error: "Uploaded image identifier provided, but submitted URL is not a valid uploaded image URL.",
        };
      }

      // Server-side API verification of Cloudinary asset metadata and URL correspondence
      const verifyRes = await verifyCloudinaryAssetProductOwnership(
        finalPublicId,
        productId,
        validation.url
      );

      if (!verifyRes.valid) {
        return {
          success: false,
          error: `Image verification failed: ${verifyRes.error || "Ownership or URL mismatch."}`,
        };
      }
      finalPublicId = verifyRes.resource?.publicId || finalPublicId;
      isVerifiedCloudinaryAsset = true;
    } else if (finalPublicId.startsWith("external_url_")) {
      // Valid explicit external URL marker with non-Cloudinary web URL
      if (isCloudinaryUrl) {
        return {
          success: false,
          error: "External URL marker cannot be used for uploaded media assets.",
        };
      }
    } else if (!finalPublicId) {
      if (isCloudinaryUrl) {
        return {
          success: false,
          error: "Uploaded image requires a valid signed asset identifier.",
        };
      }
      // Independent external web image URL flow
      finalPublicId = `external_url_${crypto.randomUUID()}`;
    }

    // Determine current max sort order for this product
    const { data: existingImages } = await supabase
      .from("product_images")
      .select("sort_order")
      .eq("product_id", productId)
      .order("sort_order", { ascending: false })
      .limit(1);

    const maxSort =
      existingImages && existingImages.length > 0
        ? existingImages[0].sort_order ?? 0
        : -1;
    const newSortOrder = maxSort + 1;

    const { data: newImage, error: insertErr } = await supabase
      .from("product_images")
      .insert({
        product_id: productId,
        image_url: validation.url,
        cloudinary_public_id: finalPublicId,
        alt_text: validation.altText || null,
        sort_order: newSortOrder,
      })
      .select("*")
      .single();

    if (insertErr || !newImage) {
      // Immediate Orphan Cleanup if Cloudinary asset was verified but Supabase INSERT failed
      if (isVerifiedCloudinaryAsset) {
        await destroyCloudinaryAsset(finalPublicId);
      }
      return {
        success: false,
        error: insertErr?.message || "Failed to add product image record.",
      };
    }

    const authoritativeImages = await fetchAuthoritativeProductImages(supabase, productId);

    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${productId}`);
    revalidatePath("/shop");
    revalidatePath("/");

    return {
      success: true,
      image: newImage as ProductImage,
      images: authoritativeImages,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}

/**
 * Updates an existing product image's URL, public ID (when replaced), and alt text.
 * Automatically deletes the previous Cloudinary asset when the image is changed.
 */
export async function updateProductImageAction(
  imageId: string,
  productId: string,
  imageUrl: string,
  altText?: string,
  cloudinaryPublicId?: string
): Promise<ProductImageActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!imageId || !productId) {
    return { success: false, error: "Image ID and Product ID are required." };
  }

  const validation = validateImageInput(imageUrl, altText);
  if (!validation.valid || !validation.url) {
    return {
      success: false,
      error: validation.error || "Invalid image URL format.",
    };
  }

  try {
    const supabase = await createClient();

    // Fetch existing image record before updating so we can clean up the old asset if changed
    const { data: existingImage } = await supabase
      .from("product_images")
      .select("id, image_url, cloudinary_public_id")
      .eq("id", imageId)
      .eq("product_id", productId)
      .maybeSingle();

    if (!existingImage) {
      return {
        success: false,
        error: "Image record not found or does not belong to the specified product.",
      };
    }

    const urlChanged = existingImage.image_url !== validation.url;
    let nextPublicId = existingImage.cloudinary_public_id;
    let newlyUploadedPublicId: string | null = null;

    if (urlChanged) {
      const providedId = (cloudinaryPublicId || "").trim();
      const extractedId = extractCloudinaryPublicId(validation.url);

      if (providedId && !providedId.startsWith("external_url_")) {
        const verifyRes = await verifyCloudinaryAssetProductOwnership(
          providedId,
          productId,
          validation.url
        );
        if (!verifyRes.valid) {
          return {
            success: false,
            error: `Image verification failed: ${verifyRes.error || "Ownership or URL mismatch."}`,
          };
        }
        nextPublicId = verifyRes.resource?.publicId || providedId;
        newlyUploadedPublicId = nextPublicId;
      } else if (extractedId) {
        nextPublicId = extractedId;
      } else {
        nextPublicId = `external_url_${crypto.randomUUID()}`;
      }
    }

    const { data: updatedImage, error: updateErr } = await supabase
      .from("product_images")
      .update({
        image_url: validation.url,
        cloudinary_public_id: nextPublicId,
        alt_text: validation.altText || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", imageId)
      .eq("product_id", productId)
      .select("*")
      .maybeSingle();

    if (updateErr || !updatedImage) {
      if (newlyUploadedPublicId) {
        await destroyCloudinaryAsset(newlyUploadedPublicId).catch(() => {});
      }
      return {
        success: false,
        error:
          updateErr?.message ||
          "Image record not found or does not belong to the specified product.",
      };
    }

    // Delete old Cloudinary asset if the image was replaced
    if (urlChanged) {
      await cleanupReplacedCloudinaryAsset(
        existingImage.cloudinary_public_id,
        existingImage.image_url,
        nextPublicId,
        validation.url
      ).catch(() => {});
    }

    const authoritativeImages = await fetchAuthoritativeProductImages(supabase, productId);

    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${productId}`);
    revalidatePath("/shop");
    revalidatePath("/");

    return {
      success: true,
      image: updatedImage as ProductImage,
      images: authoritativeImages,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}

/**
 * Deletes a product image record and destroys associated Cloudinary asset safely.
 * Returns authoritative remaining image list and warning banner if Cloudinary API fails.
 */
export async function deleteProductImageAction(
  imageId: string,
  productId: string
): Promise<ProductImageActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!imageId || !productId) {
    return { success: false, error: "Image ID and Product ID are required." };
  }

  try {
    const supabase = await createClient();

    // Verify image belongs to specified product and retrieve public_id
    const { data: targetImg } = await supabase
      .from("product_images")
      .select("id, cloudinary_public_id, image_url")
      .eq("id", imageId)
      .eq("product_id", productId)
      .maybeSingle();

    if (!targetImg) {
      return {
        success: false,
        error: "Image not found or does not belong to specified product.",
      };
    }

    // Step 1: Delete database row
    const { error: deleteErr } = await supabase
      .from("product_images")
      .delete()
      .eq("id", imageId)
      .eq("product_id", productId);

    if (deleteErr) {
      return { success: false, error: deleteErr.message };
    }

    // Re-index remaining images sort_order cleanly 0..N-1
    const { data: remaining } = await supabase
      .from("product_images")
      .select("id, sort_order")
      .eq("product_id", productId)
      .order("sort_order", { ascending: true });

    let warningMessage: string | undefined = undefined;

    if (remaining && remaining.length > 0) {
      for (let i = 0; i < remaining.length; i++) {
        if (remaining[i].sort_order !== i) {
          const { error: reindexErr } = await supabase
            .from("product_images")
            .update({ sort_order: i, updated_at: new Date().toISOString() })
            .eq("id", remaining[i].id)
            .eq("product_id", productId);

          if (reindexErr) {
            warningMessage = `Image deleted from product gallery, but re-indexing remaining image order encountered an issue: ${reindexErr.message}`;
            break;
          }
        }
      }
    }

    // Step 2: Ensure Cloudinary Asset Destruction
    const destroyRes = await destroyCloudinaryAssetByUrlOrId(
      targetImg.cloudinary_public_id,
      targetImg.image_url
    );
    if (!destroyRes.success && destroyRes.error && !destroyRes.error.includes("not found")) {
      warningMessage = `Image removed from gallery, but remote file cleanup reported: ${destroyRes.error}`;
    }

    const authoritativeImages = await fetchAuthoritativeProductImages(supabase, productId);

    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${productId}`);
    revalidatePath("/shop");
    revalidatePath("/");

    const failedPublicId = warningMessage ? targetImg.cloudinary_public_id : undefined;

    return {
      success: true,
      warning: warningMessage,
      cleanupPublicId: failedPublicId,
      images: authoritativeImages,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}

/**
 * Server Action to manually trigger cleanup of an orphaned Cloudinary asset.
 * Validates admin authorization, product existence, and asset ownership before destruction.
 */
export async function cleanupOrphanedAssetAction(
  publicId: string,
  productId: string
): Promise<ProductImageActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!publicId || !productId) {
    return { success: false, error: "Public ID and Product ID are required." };
  }

  try {
    const supabase = await createClient();

    // Verify product exists in catalog
    const { data: product, error: prodErr } = await supabase
      .from("products")
      .select("id")
      .eq("id", productId)
      .maybeSingle();

    if (prodErr || !product) {
      return { success: false, error: "Target product does not exist." };
    }

    // Validate asset ownership & product scoping via Cloudinary API
    const verifyRes = await verifyCloudinaryAssetProductOwnership(publicId, productId);
    if (!verifyRes.valid) {
      return {
        success: false,
        error: `Orphan asset cleanup refused: ${verifyRes.error}`,
      };
    }

    const destroyRes = await destroyCloudinaryAsset(publicId);
    if (destroyRes.success) {
      return { success: true };
    }
    return { success: false, error: destroyRes.error || "Failed to clean up asset." };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Cleanup failed.",
    };
  }
}

/**
 * Server Action to delete a media file from Cloudinary when removed in the admin panel.
 * Accepts a Cloudinary delivery URL or a public ID.
 * Returns immediately with success if not a Cloudinary asset.
 */
export async function deleteCloudinaryMediaAction(
  urlOrPublicId: string,
  fallbackUrl?: string
): Promise<{ success: boolean; error?: string }> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (
    (!urlOrPublicId || typeof urlOrPublicId !== "string") &&
    (!fallbackUrl || typeof fallbackUrl !== "string")
  ) {
    return { success: true };
  }

  const res = await destroyCloudinaryAssetByUrlOrId(
    urlOrPublicId || null,
    fallbackUrl || null
  );
  return { success: res.success, error: res.error };
}


/**
 * Reorders product images given an ordered list of image IDs.
 */
export async function reorderProductImagesAction(
  productId: string,
  orderedImageIds: string[]
): Promise<ProductImageActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!productId || !Array.isArray(orderedImageIds)) {
    return {
      success: false,
      error: "Product ID and ordered image ID list are required.",
    };
  }

  try {
    const supabase = await createClient();

    // Verify product exists
    const { data: product } = await supabase
      .from("products")
      .select("id")
      .eq("id", productId)
      .maybeSingle();

    if (!product) {
      return { success: false, error: "Target product does not exist." };
    }

    // Fetch existing images for product
    const { data: currentImages, error: fetchErr } = await supabase
      .from("product_images")
      .select("id")
      .eq("product_id", productId);

    if (fetchErr) {
      return { success: false, error: fetchErr.message };
    }

    const existingIds = (currentImages || []).map((img) => img.id);

    // Validate orderedImageIds match current product image IDs exactly
    if (orderedImageIds.length !== existingIds.length) {
      return {
        success: false,
        error: "Invalid image ordering payload length mismatch.",
      };
    }

    const uniqueInputSet = new Set(orderedImageIds);
    if (uniqueInputSet.size !== orderedImageIds.length) {
      return {
        success: false,
        error: "Duplicate image IDs detected in reorder payload.",
      };
    }

    const existingIdSet = new Set(existingIds);
    for (const id of orderedImageIds) {
      if (!existingIdSet.has(id)) {
        return {
          success: false,
          error: "Foreign or missing image ID detected in reorder payload.",
        };
      }
    }

    // Apply sort_order updates row by row and check for database errors
    for (let index = 0; index < orderedImageIds.length; index++) {
      const imgId = orderedImageIds[index];
      const { error: updateErr } = await supabase
        .from("product_images")
        .update({
          sort_order: index,
          updated_at: new Date().toISOString(),
        })
        .eq("id", imgId)
        .eq("product_id", productId);

      if (updateErr) {
        return {
          success: false,
          error: `Failed to update order for image ${imgId}: ${updateErr.message}`,
        };
      }
    }

    const authoritativeImages = await fetchAuthoritativeProductImages(supabase, productId);

    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${productId}`);
    revalidatePath("/shop");
    revalidatePath("/");

    return {
      success: true,
      images: authoritativeImages,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}

/**
 * Sets an image as the primary image (sort_order = 0) while preserving relative order of other images.
 */
export async function setPrimaryProductImageAction(
  imageId: string,
  productId: string
): Promise<ProductImageActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!imageId || !productId) {
    return { success: false, error: "Image ID and Product ID are required." };
  }

  try {
    const supabase = await createClient();

    const { data: images, error: fetchErr } = await supabase
      .from("product_images")
      .select("id, sort_order")
      .eq("product_id", productId)
      .order("sort_order", { ascending: true });

    if (fetchErr || !images || images.length === 0) {
      return { success: false, error: fetchErr?.message || "No images found for product." };
    }

    const target = images.find((img) => img.id === imageId);
    if (!target) {
      return { success: false, error: "Image not found for specified product." };
    }

    const reorderedIds = [
      imageId,
      ...images.filter((img) => img.id !== imageId).map((img) => img.id),
    ];

    return await reorderProductImagesAction(productId, reorderedIds);
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unexpected server error.",
    };
  }
}

/**
 * Deletes a product safely.
 * Checks for dependent order items and cleans up database records and Cloudinary images.
 */
export async function deleteProductAction(
  productId: string
): Promise<ProductActionResult> {
  const { user, isAdmin } = await getAdminSession();
  if (!user || !isAdmin) {
    return { success: false, error: "Unauthorized: Admin privileges required." };
  }

  if (!productId) {
    return { success: false, error: "Product ID is required for deletion." };
  }

  try {
    const supabase = await createClient();

    // Check if product exists
    const { data: product, error: fetchErr } = await supabase
      .from("products")
      .select("id, slug, name")
      .eq("id", productId)
      .maybeSingle();

    if (fetchErr || !product) {
      return { success: false, error: "Product not found." };
    }

    // Check if product is referenced in order_items
    const { data: orderRefs } = await supabase
      .from("order_items")
      .select("id")
      .eq("product_id", productId)
      .limit(1);

    if (orderRefs && orderRefs.length > 0) {
      return {
        success: false,
        error:
          "Cannot delete this product because it has associated customer orders. Please deactivate it instead.",
      };
    }

    // Fetch images to destroy on Cloudinary after successful DB deletion
    const { data: productImages } = await supabase
      .from("product_images")
      .select("cloudinary_public_id, image_url")
      .eq("product_id", productId);

    // Step 1: Delete product images records
    await supabase.from("product_images").delete().eq("product_id", productId);

    // Step 2: Delete product
    const { error: deleteErr } = await supabase
      .from("products")
      .delete()
      .eq("id", productId);

    if (deleteErr) {
      const isFkey =
        deleteErr.code === "23503" ||
        deleteErr.message?.includes("foreign key") ||
        deleteErr.message?.includes("order_items");
      return {
        success: false,
        error: isFkey
          ? "Cannot delete this product because it is referenced in orders. Please deactivate it instead."
          : deleteErr.message || "Failed to delete product.",
      };
    }

    // Step 3: Cleanup Cloudinary assets safely
    if (productImages && productImages.length > 0) {
      for (const img of productImages) {
        await destroyCloudinaryAssetByUrlOrId(
          img.cloudinary_public_id,
          img.image_url
        ).catch(() => {});
      }
    }

    // Step 4: Revalidate cached pages
    revalidatePath("/admin/products");
    revalidatePath("/shop");
    revalidatePath(`/products/${product.slug}`);
    revalidatePath("/");

    return { success: true, productId };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Unexpected server error while deleting product.",
    };
  }
}

