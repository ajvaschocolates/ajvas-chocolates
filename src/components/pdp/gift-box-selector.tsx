"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Box, Check, ZoomIn, X } from "lucide-react";
import type { GiftBox, SelectedGiftBox } from "@/types/gift-box";

interface GiftBoxSelectorProps {
  boxes: GiftBox[];
  selectedBox: SelectedGiftBox | null;
  onSelect: (box: SelectedGiftBox) => void;
  error?: string | null;
  disabled?: boolean;
}

export function GiftBoxSelector({
  boxes,
  selectedBox,
  onSelect,
  error,
  disabled = false,
}: GiftBoxSelectorProps) {
  const [previewBox, setPreviewBox] = useState<GiftBox | null>(null);

  const inStockBoxes = boxes.filter((b) => b.is_in_stock !== false);
  if (inStockBoxes.length === 0) return null;

  return (
    <div id="gift-box-selector-section" className="flex flex-col gap-2.5">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-pally text-[11px] font-semibold uppercase tracking-[0.2em] text-[#d9b8ab]/80 flex items-center gap-1.5">
          <Box className="w-3.5 h-3.5 text-[#c99d52]" />
          <span>Choose Your Gift Box</span>
          <span className="text-[#fb0b88] font-bold" aria-hidden="true">*</span>
        </span>
        {selectedBox && (
          <span className="font-sans text-[11px] font-semibold text-[#c99d52] truncate max-w-[170px]">
            {selectedBox.name}
          </span>
        )}
      </div>

      <p className="font-sans text-xs text-[#d0c4b8]/80 leading-relaxed -mt-1">
        Select the box you&apos;d like us to arrange your order in.
      </p>

      {/* Visual Box Selection Grid */}
      <div
        role="radiogroup"
        aria-label="Choose a gift box"
        className="grid grid-cols-3 sm:grid-cols-3 gap-2.5"
      >
        {inStockBoxes.map((box) => {
          const isSelected = selectedBox?.id === box.id;

          return (
            <div
              key={box.id}
              className={`group relative rounded-sm overflow-hidden transition-all duration-150 ${
                isSelected
                  ? "bg-[#3d101e] shadow-[inset_0_0_0_2px_#fb0b88]"
                  : "bg-[#140b07] shadow-[inset_0_0_0_1px_rgba(201,157,82,0.25)] hover:shadow-[inset_0_0_0_1px_rgba(201,157,82,0.7)]"
              } ${disabled ? "opacity-50 pointer-events-none" : ""}`}
            >
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={disabled}
                onClick={() =>
                  onSelect({
                    id: box.id,
                    name: box.name,
                    imageUrl: box.image_url,
                  })
                }
                className="w-full text-left flex flex-col focus-visible:outline-none cursor-pointer"
              >
                {/* Box Photo */}
                <div className="relative aspect-square w-full overflow-hidden bg-[#1b0e0a]">
                  <img
                    src={box.image_url}
                    alt={box.name}
                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />

                  {/* Selected Checkmark Badge */}
                  {isSelected && (
                    <span className="absolute top-1.5 left-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#fb0b88] text-white shadow-md">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                </div>

                {/* Box Name */}
                <div className="px-2 py-1.5">
                  <span
                    className={`block font-sans text-[11px] leading-tight truncate ${
                      isSelected
                        ? "font-bold text-white"
                        : "font-medium text-[#d0c4b8] group-hover:text-white"
                    }`}
                    title={box.name}
                  >
                    {box.name}
                  </span>
                </div>
              </button>

              {/* Quick Zoom Preview Button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPreviewBox(box);
                }}
                aria-label={`Preview ${box.name}`}
                title="View larger photo"
                className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white/90 hover:bg-black/85 hover:text-white opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Validation Error */}
      {error && (
        <p
          role="alert"
          className="font-sans text-xs text-[#fb0b88] font-semibold"
        >
          {error}
        </p>
      )}

      {/* Lightbox Image Preview Modal */}
      {previewBox &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Preview of ${previewBox.name}`}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setPreviewBox(null)}
          >
            <div
              className="relative w-full max-w-md overflow-hidden rounded-lg bg-[#1f110c] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setPreviewBox(null)}
                aria-label="Close preview"
                className="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/90 transition"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="aspect-square w-full bg-[#140b07]">
                <img
                  src={previewBox.image_url}
                  alt={previewBox.name}
                  className="h-full w-full object-contain"
                />
              </div>

              <div className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <span className="block font-sans text-[10px] uppercase tracking-widest text-[#c99d52] font-semibold">
                    Gift Box Option
                  </span>
                  <h3 className="font-pally text-base font-bold text-[#faf4f0] truncate">
                    {previewBox.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSelect({
                      id: previewBox.id,
                      name: previewBox.name,
                      imageUrl: previewBox.image_url,
                    });
                    setPreviewBox(null);
                  }}
                  className="shrink-0 rounded-sm bg-[#fb0b88] px-4 py-2 font-sans text-xs font-bold uppercase tracking-wider text-white hover:bg-[#d90974] transition"
                >
                  Select Box
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
