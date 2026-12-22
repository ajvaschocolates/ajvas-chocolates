"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { GiftBoxWithUsage } from "@/types/gift-box";
import ProductSingleImageUploader from "@/components/admin/ProductSingleImageUploader";
import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";
import { deleteCloudinaryMediaAction } from "@/app/admin/products/actions";
import {
  getCloudinaryGiftBoxUploadSignatureAction,
  createGiftBoxAction,
  createBulkGiftBoxesAction,
  updateGiftBoxAction,
  toggleGiftBoxStockAction,
  deleteGiftBoxAction,
} from "@/app/admin/gift-boxes/actions";
import {
  validateMediaFile,
  prepareMediaFileForUpload,
  ALLOWED_MIME_TYPES,
} from "@/lib/utils/image-compression";
import {
  Box,
  Plus,
  UploadCloud,
  Search,
  RotateCcw,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  AlertCircle,
  Loader2,
  X,
  Package,
  Image as ImageIcon,
} from "lucide-react";

interface GiftBoxManagerClientProps {
  initialGiftBoxes: GiftBoxWithUsage[];
}

interface BulkUploadDraft {
  tempId: string;
  name: string;
  imageUrl: string;
  imagePublicId: string;
  status: "uploading" | "ready" | "error";
  error?: string;
}

function formatNameFromFilename(filename: string): string {
  const base = filename.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ").trim();
  if (!base) return "Gift Box";
  return base.replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function GiftBoxManagerClient({
  initialGiftBoxes,
}: GiftBoxManagerClientProps) {
  const [giftBoxes, setGiftBoxes] = useState<GiftBoxWithUsage[]>(initialGiftBoxes);
  const [searchQuery, setSearchQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<"ALL" | "IN_STOCK" | "OUT_OF_STOCK">("ALL");
  const [isPending, startTransition] = useTransition();
  const [mounted, setMounted] = useState(false);

  // Global feedback banner
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Add / Edit single box modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBox, setEditingBox] = useState<GiftBoxWithUsage | null>(null);
  const [modalName, setModalName] = useState("");
  const [modalImageUrl, setModalImageUrl] = useState("");
  const [modalImagePublicId, setModalImagePublicId] = useState("");
  const [modalInStock, setModalInStock] = useState(true);
  const [modalSortOrder, setModalSortOrder] = useState(0);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSubmittingModal, setIsSubmittingModal] = useState(false);

  // Bulk Upload modal state
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkDrafts, setBulkDrafts] = useState<BulkUploadDraft[]>([]);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [isSavingBulk, setIsSavingBulk] = useState(false);
  const bulkInputRef = useRef<HTMLInputElement>(null);

  // Out-of-stock confirmation modal (shown when marking a box out of stock that is assigned to >=1 product)
  const [confirmOutOfStockBox, setConfirmOutOfStockBox] =
    useState<GiftBoxWithUsage | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Delete modal state
  const [deletingBox, setDeletingBox] = useState<GiftBoxWithUsage | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Metrics
  const totalCount = giftBoxes.length;
  const inStockCount = giftBoxes.filter((b) => b.is_in_stock).length;
  const outOfStockCount = totalCount - inStockCount;
  const totalAssignments = giftBoxes.reduce(
    (sum, b) => sum + (b.assigned_product_count || 0),
    0
  );

  // Filtered view
  const filteredBoxes = giftBoxes.filter((box) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!box.name.toLowerCase().includes(q)) return false;
    }
    if (stockFilter === "IN_STOCK" && !box.is_in_stock) return false;
    if (stockFilter === "OUT_OF_STOCK" && box.is_in_stock) return false;
    return true;
  });

  function showFeedback(type: "success" | "error", text: string) {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 6000);
  }

  function resetFilters() {
    setSearchQuery("");
    setStockFilter("ALL");
  }

  // ---- Single Add / Edit Modal ----
  function handleOpenAddModal() {
    setEditingBox(null);
    setModalName("");
    setModalImageUrl("");
    setModalImagePublicId("");
    setModalInStock(true);
    setModalSortOrder(giftBoxes.length);
    setModalError(null);
    setIsModalOpen(true);
  }

  function handleOpenEditModal(box: GiftBoxWithUsage) {
    setEditingBox(box);
    setModalName(box.name);
    setModalImageUrl(box.image_url);
    setModalImagePublicId(box.image_public_id || "");
    setModalInStock(box.is_in_stock);
    setModalSortOrder(box.sort_order ?? 0);
    setModalError(null);
    setIsModalOpen(true);
  }

  function handleCloseModal() {
    if (isSubmittingModal) return;
    const savedUrl = editingBox?.image_url || "";
    if (
      modalImageUrl &&
      modalImageUrl !== savedUrl &&
      (modalImagePublicId || modalImageUrl.includes("cloudinary.com"))
    ) {
      deleteCloudinaryMediaAction(modalImagePublicId, modalImageUrl).catch(() => {});
    }
    setIsModalOpen(false);
    setEditingBox(null);
    setModalError(null);
  }

  function handleSubmitModal(e: React.FormEvent) {
    e.preventDefault();
    setModalError(null);

    if (!modalName.trim()) {
      setModalError("Please enter a name for this gift box.");
      return;
    }
    if (!modalImageUrl.trim()) {
      setModalError("Please upload or provide a photo for this gift box.");
      return;
    }

    setIsSubmittingModal(true);
    const formData = new FormData();
    formData.append("name", modalName.trim());
    formData.append("image_url", modalImageUrl.trim());
    formData.append("image_public_id", modalImagePublicId.trim());
    formData.append("is_in_stock", String(modalInStock));
    formData.append("sort_order", String(modalSortOrder));

    startTransition(async () => {
      const res = editingBox
        ? await updateGiftBoxAction(editingBox.id, formData)
        : await createGiftBoxAction(formData);

      setIsSubmittingModal(false);

      if (res.success && res.giftBox) {
        if (editingBox) {
          setGiftBoxes((prev) =>
            prev.map((b) => (b.id === editingBox.id ? res.giftBox! : b))
          );
          const removedMsg =
            !modalInStock && (res.removedFromProductsCount || 0) > 0
              ? ` and automatically removed from ${res.removedFromProductsCount} product${
                  res.removedFromProductsCount === 1 ? "" : "s"
                }`
              : "";
          showFeedback("success", `Updated "${res.giftBox.name}"${removedMsg}.`);
        } else {
          setGiftBoxes((prev) => [res.giftBox!, ...prev]);
          showFeedback("success", `Added "${res.giftBox.name}" to Gift Boxes inventory.`);
        }
        setIsModalOpen(false);
        setEditingBox(null);
      } else {
        setModalError(res.error || "Failed to save gift box.");
      }
    });
  }

  // ---- Bulk Upload Modal ----
  function handleOpenBulkModal() {
    setBulkDrafts([]);
    setBulkError(null);
    setIsBulkOpen(true);
  }

  function handleCloseBulkModal() {
    if (isSavingBulk) return;
    // Cleanup any unsaved Cloudinary uploads
    const toCleanup = bulkDrafts.filter((d) => d.status === "ready" && d.imageUrl);
    if (toCleanup.length > 0) {
      Promise.allSettled(
        toCleanup.map((d) =>
          deleteCloudinaryMediaAction(d.imagePublicId, d.imageUrl)
        )
      ).catch(() => {});
    }
    setBulkDrafts([]);
    setBulkError(null);
    setIsBulkOpen(false);
  }

  async function uploadSingleBulkFile(file: File, tempId: string) {
    try {
      const fileToUpload = await prepareMediaFileForUpload(file);
      const sigRes = await getCloudinaryGiftBoxUploadSignatureAction(tempId);
      if (!sigRes.success || !sigRes.params) {
        throw new Error(sigRes.error || "Failed to obtain upload signature.");
      }

      const { signature, timestamp, apiKey, cloudName, folder, publicId, tags } =
        sigRes.params;

      const fd = new FormData();
      fd.append("file", fileToUpload);
      fd.append("api_key", apiKey);
      fd.append("timestamp", String(timestamp));
      fd.append("signature", signature);
      fd.append("folder", folder);
      fd.append("public_id", publicId);
      fd.append("tags", tags);

      const resp = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        {
          method: "POST",
          body: fd,
        }
      );

      if (!resp.ok) {
        let errText = "Upload failed.";
        try {
          const parsed = await resp.json();
          if (parsed?.error?.message) errText = parsed.error.message;
        } catch {
          // ignore
        }
        throw new Error(errText);
      }

      const data = await resp.json();
      if (!data.secure_url) {
        throw new Error("Upload server did not return an image URL.");
      }

      setBulkDrafts((prev) =>
        prev.map((d) =>
          d.tempId === tempId
            ? {
                ...d,
                imageUrl: data.secure_url,
                imagePublicId: data.public_id || "",
                status: "ready",
              }
            : d
        )
      );
    } catch (err) {
      setBulkDrafts((prev) =>
        prev.map((d) =>
          d.tempId === tempId
            ? {
                ...d,
                status: "error",
                error: err instanceof Error ? err.message : "Upload failed.",
              }
            : d
        )
      );
    }
  }

  function handleBulkFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBulkError(null);

    const newDrafts: Array<{ draft: BulkUploadDraft; file: File }> = [];
    for (const file of Array.from(files)) {
      const validationErr = validateMediaFile(file);
      const tempId = `bulk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      if (validationErr) {
        newDrafts.push({
          file,
          draft: {
            tempId,
            name: formatNameFromFilename(file.name),
            imageUrl: "",
            imagePublicId: "",
            status: "error",
            error: validationErr,
          },
        });
      } else {
        newDrafts.push({
          file,
          draft: {
            tempId,
            name: formatNameFromFilename(file.name),
            imageUrl: "",
            imagePublicId: "",
            status: "uploading",
          },
        });
      }
    }

    setBulkDrafts((prev) => [...prev, ...newDrafts.map((item) => item.draft)]);

    // Start uploads
    newDrafts
      .filter((item) => item.draft.status === "uploading")
      .forEach((item) => {
        uploadSingleBulkFile(item.file, item.draft.tempId);
      });

    if (bulkInputRef.current) {
      bulkInputRef.current.value = "";
    }
  }

  function handleRemoveBulkDraft(tempId: string) {
    const target = bulkDrafts.find((d) => d.tempId === tempId);
    if (target && target.status === "ready" && target.imageUrl) {
      deleteCloudinaryMediaAction(target.imagePublicId, target.imageUrl).catch(() => {});
    }
    setBulkDrafts((prev) => prev.filter((d) => d.tempId !== tempId));
  }

  function handleSaveBulkBoxes() {
    setBulkError(null);
    const uploadingAny = bulkDrafts.some((d) => d.status === "uploading");
    if (uploadingAny) {
      setBulkError("Please wait until all uploads finish before saving.");
      return;
    }

    const readyItems = bulkDrafts.filter((d) => d.status === "ready" && d.imageUrl);
    if (readyItems.length === 0) {
      setBulkError("Please upload at least one valid gift box photo.");
      return;
    }

    setIsSavingBulk(true);
    startTransition(async () => {
      const res = await createBulkGiftBoxesAction(
        readyItems.map((item) => ({
          name: item.name.trim() || "Gift Box",
          image_url: item.imageUrl,
          image_public_id: item.imagePublicId || null,
          is_in_stock: true,
        }))
      );
      setIsSavingBulk(false);

      if (res.success && res.giftBoxes) {
        setGiftBoxes((prev) => [...res.giftBoxes!, ...prev]);
        setBulkDrafts([]);
        setIsBulkOpen(false);
        showFeedback(
          "success",
          `Successfully added ${res.giftBoxes.length} gift box${
            res.giftBoxes.length === 1 ? "" : "es"
          } to inventory.`
        );
      } else {
        setBulkError(res.error || "Failed to save gift boxes.");
      }
    });
  }

  // ---- Toggle In Stock / Out of Stock ----
  function executeStockToggle(box: GiftBoxWithUsage, nextInStock: boolean) {
    setTogglingId(box.id);
    setConfirmOutOfStockBox(null);

    startTransition(async () => {
      const res = await toggleGiftBoxStockAction(box.id, nextInStock);
      setTogglingId(null);

      if (res.success) {
        setGiftBoxes((prev) =>
          prev.map((b) =>
            b.id === box.id
              ? {
                  ...b,
                  is_in_stock: nextInStock,
                  assigned_product_count: nextInStock ? b.assigned_product_count : 0,
                  updated_at: new Date().toISOString(),
                }
              : b
          )
        );

        if (!nextInStock) {
          const removedCount = res.removedFromProductsCount || 0;
          showFeedback(
            "success",
            removedCount > 0
              ? `Marked "${box.name}" as Out of Stock and automatically removed it from ${removedCount} product${
                  removedCount === 1 ? "" : "s"
                }.`
              : `Marked "${box.name}" as Out of Stock. It will not appear in product dropdowns or on the storefront.`
          );
        } else {
          showFeedback(
            "success",
            `Marked "${box.name}" as In Stock. You can now assign it to products.`
          );
        }
      } else {
        showFeedback("error", res.error || "Failed to update stock status.");
      }
    });
  }

  function handleRequestToggleStock(box: GiftBoxWithUsage) {
    const nextInStock = !box.is_in_stock;
    if (!nextInStock && (box.assigned_product_count || 0) > 0) {
      setConfirmOutOfStockBox(box);
      return;
    }
    executeStockToggle(box, nextInStock);
  }

  // ---- Delete Gift Box ----
  function handleConfirmDelete() {
    if (!deletingBox) return;
    setDeleteError(null);

    startTransition(async () => {
      const res = await deleteGiftBoxAction(deletingBox.id);
      if (res.success) {
        const deletedName = deletingBox.name;
        setGiftBoxes((prev) => prev.filter((b) => b.id !== deletingBox.id));
        setDeletingBox(null);
        showFeedback("success", `Deleted "${deletedName}".`);
      } else {
        setDeleteError(res.error || "Failed to delete gift box.");
      }
    });
  }

  const readyBulkCount = bulkDrafts.filter((d) => d.status === "ready").length;
  const uploadingBulkCount = bulkDrafts.filter((d) => d.status === "uploading").length;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-pink/10 border border-brand-pink/20 flex items-center justify-center text-brand-pink">
              <Box className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-cocoa-950">
              Gift Boxes
            </h1>
          </div>
          <p className="text-xs text-cocoa-600 mt-1 font-sans">
            Upload and manage available chocolate &amp; gift box designs. Only In-Stock boxes appear in product settings and on the storefront.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenBulkModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-parchment-border bg-white hover:bg-parchment-muted text-cocoa-950 font-bold text-xs font-sans shadow-2xs transition-all"
          >
            <UploadCloud className="w-4 h-4 text-brand-pink" />
            <span>Bulk Upload Boxes</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-pink hover:bg-brand-pink-hover text-white font-bold text-xs font-sans shadow-xs transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Gift Box</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-xl text-xs font-sans font-medium flex items-center justify-between gap-2.5 shadow-xs border ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-900"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <p>{feedback.text}</p>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 opacity-70 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-parchment-border bg-parchment-surface p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cocoa-600">
              Total Gift Boxes
            </span>
            <Box className="h-4 w-4 text-cocoa-600" />
          </div>
          <div className="mt-2 font-sans text-2xl font-bold text-cocoa-950">
            {totalCount}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-800">
              In Stock
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-sans text-2xl font-bold text-emerald-950">
            {inStockCount}
          </div>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-red-800">
              Out of Stock
            </span>
            <XCircle className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-2 font-sans text-2xl font-bold text-red-950">
            {outOfStockCount}
          </div>
        </div>

        <div className="rounded-xl border border-parchment-border bg-parchment-surface p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cocoa-600">
              Product Links
            </span>
            <Package className="h-4 w-4 text-cocoa-600" />
          </div>
          <div className="mt-2 font-sans text-2xl font-bold text-cocoa-950">
            {totalAssignments}
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-parchment-border bg-parchment-surface p-4 shadow-2xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-600/60" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search gift boxes by name..."
            className="w-full rounded-lg border border-parchment-border bg-parchment py-2 pl-9 pr-8 text-xs font-sans text-cocoa-950 placeholder:text-cocoa-600/60 focus:border-cocoa-700 focus:bg-white focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-cocoa-600 hover:text-cocoa-950"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          value={stockFilter}
          onChange={(e) =>
            setStockFilter(e.target.value as "ALL" | "IN_STOCK" | "OUT_OF_STOCK")
          }
          className="rounded-lg border border-parchment-border bg-parchment px-3 py-2 text-xs font-sans text-cocoa-950 focus:border-cocoa-700 focus:outline-none"
        >
          <option value="ALL">All Stock Statuses</option>
          <option value="IN_STOCK">In Stock Only</option>
          <option value="OUT_OF_STOCK">Out of Stock Only</option>
        </select>

        {(searchQuery || stockFilter !== "ALL") && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 rounded-lg border border-parchment-border px-3 py-2 font-mono text-xs text-cocoa-700 hover:bg-parchment-muted"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Gift Boxes Gallery Grid */}
      {filteredBoxes.length === 0 ? (
        <div className="rounded-2xl border border-parchment-border bg-parchment-surface p-12 text-center shadow-2xs">
          <Box className="mx-auto h-10 w-10 text-cocoa-600/50" />
          <h3 className="mt-3 font-sans text-lg font-bold text-cocoa-950">
            {giftBoxes.length === 0
              ? "No gift boxes uploaded yet"
              : "No matching gift boxes"}
          </h3>
          <p className="mt-1 text-xs text-cocoa-600 max-w-md mx-auto">
            {giftBoxes.length === 0
              ? "Upload photos of all the chocolate & gift boxes you have in stock so you can assign them to products."
              : "Try adjusting your search query or stock filter."}
          </p>
          {giftBoxes.length === 0 ? (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleOpenBulkModal}
                className="inline-flex items-center gap-2 rounded-xl border border-parchment-border bg-white px-4 py-2.5 text-xs font-bold text-cocoa-950 hover:bg-parchment-muted"
              >
                <UploadCloud className="h-4 w-4 text-brand-pink" />
                Bulk Upload Multiple Boxes
              </button>
              <button
                type="button"
                onClick={handleOpenAddModal}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-pink px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-pink-hover"
              >
                <Plus className="h-4 w-4" />
                Add Single Gift Box
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-parchment-border px-4 py-2 font-mono text-xs text-cocoa-700 hover:bg-parchment-muted"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredBoxes.map((box) => {
            const isToggling = togglingId === box.id;

            return (
              <div
                key={box.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-parchment-surface shadow-2xs transition-all ${
                  box.is_in_stock
                    ? "border-parchment-border hover:border-cocoa-600/40"
                    : "border-red-200/80 bg-red-50/20"
                }`}
              >
                {/* Image Preview */}
                <div className="relative aspect-square w-full overflow-hidden bg-parchment-muted border-b border-parchment-border">
                  {box.image_url ? (
                    <img
                      src={box.image_url}
                      alt={box.name}
                      className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                        !box.is_in_stock ? "opacity-60 grayscale-[35%]" : ""
                      }`}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-cocoa-600/40">
                      <ImageIcon className="h-10 w-10" />
                    </div>
                  )}

                  {/* Stock Status Pill */}
                  <div className="absolute top-2.5 left-2.5">
                    {box.is_in_stock ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-xs">
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                        In Stock
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-xs">
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                        Out of Stock
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                  <div className="space-y-1.5">
                    <h3
                      className="font-sans text-sm font-bold text-cocoa-950 truncate"
                      title={box.name}
                    >
                      {box.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-[11px] font-sans text-cocoa-600">
                      <Package className="h-3.5 w-3.5 text-cocoa-600/70 shrink-0" />
                      <span>
                        {box.assigned_product_count > 0
                          ? `Assigned to ${box.assigned_product_count} ${
                              box.assigned_product_count === 1 ? "product" : "products"
                            }`
                          : "Not assigned to any product"}
                      </span>
                    </div>
                  </div>

                  {/* Stock Toggle Row */}
                  <div className="flex items-center justify-between rounded-xl border border-parchment-border bg-parchment px-3 py-2">
                    <span
                      className={`text-[11px] font-bold ${
                        box.is_in_stock ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {box.is_in_stock ? "In Stock" : "Out of Stock"}
                    </span>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={box.is_in_stock}
                      disabled={isToggling || isPending}
                      onClick={() => handleRequestToggleStock(box)}
                      title={
                        box.is_in_stock
                          ? "Mark as Out of Stock (removes from all products)"
                          : "Mark as In Stock"
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 ${
                        box.is_in_stock
                          ? "bg-emerald-600 border-emerald-700/30 focus:ring-emerald-500/40"
                          : "bg-red-600 border-red-700/30 focus:ring-red-500/40"
                      }`}
                    >
                      {isToggling ? (
                        <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin text-white" />
                      ) : (
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                            box.is_in_stock ? "translate-x-5" : "translate-x-0.5"
                          }`}
                        />
                      )}
                    </button>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-between gap-2 border-t border-parchment-border pt-3">
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(box)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-parchment-border bg-white px-3 py-1.5 text-xs font-semibold text-cocoa-900 hover:bg-parchment-muted transition-colors"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeletingBox(box);
                        setDeleteError(null);
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
                      title="Delete gift box"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Add / Edit Single Gift Box */}
      {mounted &&
        isModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs">
            <div className="flex w-full max-w-2xl max-h-[calc(100dvh-24px)] flex-col overflow-hidden rounded-2xl border border-parchment-border bg-white shadow-2xl">
              <div className="shrink-0 flex items-start justify-between gap-4 border-b border-parchment-border bg-parchment/60 px-5 py-4 sm:px-6">
                <div>
                  <h3 className="font-serif text-lg sm:text-xl font-bold text-cocoa-950">
                    {editingBox ? "Edit Gift Box" : "Add New Gift Box"}
                  </h3>
                  <p className="mt-0.5 text-xs text-cocoa-600">
                    {editingBox
                      ? "Update gift box details, photo, or stock status."
                      : "Upload a gift box photo and give it a clear name for identification."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={isSubmittingModal}
                  className="rounded-lg p-1.5 text-cocoa-600 hover:bg-parchment-muted hover:text-cocoa-950"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form
                onSubmit={handleSubmitModal}
                className="flex min-h-0 flex-1 flex-col"
              >
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
                  {modalError && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      <span>{modalError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-cocoa-950">
                        Gift Box Name <span className="text-burgundy">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={modalName}
                        onChange={(e) => setModalName(e.target.value)}
                        placeholder="e.g. Royal Red Velvet Box, Floral Pink Hamper Box"
                        className="w-full rounded-lg border border-parchment-border bg-parchment px-3.5 py-2.5 text-sm text-cocoa-950 focus:border-cocoa-700 focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-cocoa-950">
                        Display Order
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={modalSortOrder}
                        onChange={(e) =>
                          setModalSortOrder(parseInt(e.target.value || "0", 10))
                        }
                        className="w-full rounded-lg border border-parchment-border bg-parchment px-3.5 py-2.5 font-mono text-sm text-cocoa-950 focus:border-cocoa-700 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Stock Toggle */}
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-parchment-border bg-parchment p-4">
                    <div>
                      <span className="block text-xs font-bold uppercase tracking-wider text-cocoa-950">
                        Stock Availability
                      </span>
                      <p className="text-[11px] text-cocoa-600 mt-0.5">
                        {modalInStock
                          ? "In Stock — selectable in product settings and visible to customers."
                          : "Out of Stock — hidden from product dropdowns and automatically removed from existing products."}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={modalInStock}
                        onClick={() => setModalInStock((prev) => !prev)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors duration-200 ease-in-out ${
                          modalInStock
                            ? "bg-emerald-600 border-emerald-700/30"
                            : "bg-red-600 border-red-700/30"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                            modalInStock ? "translate-x-5" : "translate-x-0.5"
                          }`}
                        />
                      </button>
                      <span
                        className={`text-xs font-bold min-w-[76px] ${
                          modalInStock ? "text-emerald-700" : "text-red-600"
                        }`}
                      >
                        {modalInStock ? "In Stock" : "Out of Stock"}
                      </span>
                    </div>
                  </div>

                  {/* Image Uploader */}
                  <ProductSingleImageUploader
                    title="Gift Box Photo"
                    description="Upload a clear photo of the box so admins and customers can easily recognize it."
                    dropzoneText="Click or Drag & Drop gift box photo"
                    currentImageUrl={modalImageUrl}
                    currentPublicId={modalImagePublicId}
                    productId={editingBox?.id || "new"}
                    getSignatureAction={getCloudinaryGiftBoxUploadSignatureAction}
                    onImageChange={(url, publicId) => {
                      setModalImageUrl(url);
                      setModalImagePublicId(publicId || "");
                    }}
                  />
                </div>

                <div className="shrink-0 flex flex-col-reverse gap-2 border-t border-parchment-border bg-parchment/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:gap-3 sm:px-6">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    disabled={isSubmittingModal}
                    className="w-full rounded-lg border border-parchment-border bg-white px-4 py-2.5 text-xs font-semibold text-cocoa-800 hover:bg-parchment-muted disabled:opacity-50 sm:w-auto"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingModal || isPending}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-burgundy px-5 py-2.5 text-xs font-semibold text-white hover:bg-burgundy-hover disabled:opacity-50 sm:w-auto"
                  >
                    {isSubmittingModal || isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : editingBox ? (
                      "Save Changes"
                    ) : (
                      "Add Gift Box"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 2: Bulk Upload Multiple Gift Boxes */}
      {mounted &&
        isBulkOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs">
            <div className="flex w-full max-w-3xl max-h-[calc(100dvh-24px)] flex-col overflow-hidden rounded-2xl border border-parchment-border bg-white shadow-2xl">
              <div className="shrink-0 flex items-start justify-between gap-4 border-b border-parchment-border bg-parchment/60 px-5 py-4 sm:px-6">
                <div>
                  <h3 className="font-serif text-lg sm:text-xl font-bold text-cocoa-950">
                    Bulk Upload Gift Boxes
                  </h3>
                  <p className="mt-0.5 text-xs text-cocoa-600">
                    Select multiple box photos at once (e.g., all 10 boxes in stock). You can rename each box before saving.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCloseBulkModal}
                  disabled={isSavingBulk}
                  className="rounded-lg p-1.5 text-cocoa-600 hover:bg-parchment-muted hover:text-cocoa-950"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
                {bulkError && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{bulkError}</span>
                  </div>
                )}

                {/* Multi-file Dropzone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleBulkFilesSelected(e.dataTransfer.files);
                  }}
                  onClick={() => bulkInputRef.current?.click()}
                  className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand-sand bg-brand-cream/40 p-6 text-center cursor-pointer hover:border-brand-pink hover:bg-brand-pink-light/20 transition-colors"
                >
                  <input
                    ref={bulkInputRef}
                    type="file"
                    multiple
                    accept={ALLOWED_MIME_TYPES.join(",")}
                    onChange={(e) => handleBulkFilesSelected(e.target.files)}
                    className="hidden"
                  />
                  <div className="w-11 h-11 rounded-full bg-brand-pink-light flex items-center justify-center text-brand-pink mb-2">
                    <UploadCloud className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-bold text-cocoa-950">
                    Click to select multiple gift box photos or drag &amp; drop here
                  </p>
                  <p className="text-xs text-cocoa-600 mt-1">
                    JPG, PNG, WebP (Max 4 MB each, auto-compressed above 2 MB)
                  </p>
                </div>

                {/* Draft List */}
                {bulkDrafts.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-cocoa-800">
                      <span>Uploaded Boxes ({readyBulkCount}/{bulkDrafts.length} ready)</span>
                      {uploadingBulkCount > 0 && (
                        <span className="inline-flex items-center gap-1.5 text-brand-pink">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Uploading {uploadingBulkCount}...
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {bulkDrafts.map((draft) => (
                        <div
                          key={draft.tempId}
                          className={`flex items-center gap-3 rounded-xl border p-3 ${
                            draft.status === "error"
                              ? "border-rose-200 bg-rose-50/60"
                              : "border-parchment-border bg-parchment"
                          }`}
                        >
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-parchment-border bg-white flex items-center justify-center">
                            {draft.status === "uploading" ? (
                              <Loader2 className="h-5 w-5 animate-spin text-brand-pink" />
                            ) : draft.imageUrl ? (
                              <img
                                src={draft.imageUrl}
                                alt={draft.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <AlertTriangle className="h-5 w-5 text-rose-500" />
                            )}
                          </div>

                          <div className="flex-1 min-w-0 space-y-1">
                            <input
                              type="text"
                              value={draft.name}
                              onChange={(e) =>
                                setBulkDrafts((prev) =>
                                  prev.map((d) =>
                                    d.tempId === draft.tempId
                                      ? { ...d, name: e.target.value }
                                      : d
                                  )
                                )
                              }
                              placeholder="Gift box name"
                              className="w-full rounded-md border border-parchment-border bg-white px-2.5 py-1.5 text-xs font-semibold text-cocoa-950 focus:border-cocoa-700 focus:outline-none"
                            />
                            {draft.status === "error" && (
                              <p className="text-[10px] text-rose-700 truncate">
                                {draft.error}
                              </p>
                            )}
                            {draft.status === "ready" && (
                              <p className="text-[10px] text-emerald-700 font-medium">
                                Ready to save
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveBulkDraft(draft.tempId)}
                            className="p-1.5 text-cocoa-600 hover:text-rose-600 rounded-lg"
                            title="Remove"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="shrink-0 flex flex-col-reverse gap-2 border-t border-parchment-border bg-parchment/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:gap-3 sm:px-6">
                <button
                  type="button"
                  onClick={handleCloseBulkModal}
                  disabled={isSavingBulk}
                  className="w-full rounded-lg border border-parchment-border bg-white px-4 py-2.5 text-xs font-semibold text-cocoa-800 hover:bg-parchment-muted disabled:opacity-50 sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveBulkBoxes}
                  disabled={
                    isSavingBulk ||
                    isPending ||
                    readyBulkCount === 0 ||
                    uploadingBulkCount > 0
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-pink px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-pink-hover disabled:opacity-50 sm:w-auto"
                >
                  {isSavingBulk || isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving Boxes...</span>
                    </>
                  ) : (
                    <span>
                      Save {readyBulkCount > 0 ? `${readyBulkCount} ` : ""}Gift Box
                      {readyBulkCount === 1 ? "" : "es"}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 3: Out of Stock Confirmation (when box is currently assigned to products) */}
      {mounted &&
        confirmOutOfStockBox &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-parchment-border bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 border border-red-200 text-red-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-serif text-lg font-bold text-cocoa-950">
                    Mark Box as Out of Stock?
                  </h3>
                  <p className="text-xs text-cocoa-700 leading-relaxed">
                    <strong>&ldquo;{confirmOutOfStockBox.name}&rdquo;</strong> is currently assigned to{" "}
                    <strong>
                      {confirmOutOfStockBox.assigned_product_count}{" "}
                      {confirmOutOfStockBox.assigned_product_count === 1
                        ? "product"
                        : "products"}
                    </strong>
                    . Marking it as Out of Stock will{" "}
                    <strong>automatically remove it from all those products</strong> and hide it
                    from both the product dropdown and customers on the storefront.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-parchment-border">
                <button
                  type="button"
                  onClick={() => setConfirmOutOfStockBox(null)}
                  className="rounded-lg border border-parchment-border bg-white px-4 py-2 text-xs font-semibold text-cocoa-800 hover:bg-parchment-muted"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => executeStockToggle(confirmOutOfStockBox, false)}
                  className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 transition-colors"
                >
                  Mark Out of Stock &amp; Remove
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={Boolean(deletingBox)}
        onClose={() => {
          if (!isPending) {
            setDeletingBox(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDelete}
        itemType="gift box"
        itemName={deletingBox?.name}
        isDeleting={isPending}
        error={deleteError}
      />
    </div>
  );
}
