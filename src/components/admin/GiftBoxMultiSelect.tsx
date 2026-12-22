"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import type { GiftBox } from "@/types/gift-box";
import { Box, Check, ChevronDown, Search, X, ExternalLink } from "lucide-react";

interface GiftBoxMultiSelectProps {
  availableBoxes: GiftBox[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
}

export default function GiftBoxMultiSelect({
  availableBoxes,
  selectedIds,
  onChange,
}: GiftBoxMultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Defensive filter: out-of-stock boxes must NEVER appear in the product dropdown
  const inStockBoxes = useMemo(
    () => availableBoxes.filter((box) => box.is_in_stock !== false),
    [availableBoxes]
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedBoxes = useMemo(
    () => inStockBoxes.filter((box) => selectedSet.has(box.id)),
    [inStockBoxes, selectedSet]
  );

  const filteredBoxes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inStockBoxes;
    return inStockBoxes.filter((b) => b.name.toLowerCase().includes(q));
  }, [inStockBoxes, search]);

  // Close dropdown on click outside or Escape key
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function toggleBox(boxId: string) {
    if (selectedSet.has(boxId)) {
      onChange(selectedIds.filter((id) => id !== boxId));
    } else {
      onChange([...selectedIds, boxId]);
    }
  }

  function handleSelectAll() {
    onChange(inStockBoxes.map((b) => b.id));
  }

  function handleClearAll() {
    onChange([]);
  }

  if (inStockBoxes.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-parchment-border bg-parchment p-4 text-xs text-cocoa-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Box className="w-4 h-4 text-cocoa-600/70 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-cocoa-950">
              No in-stock gift boxes available yet
            </p>
            <p className="text-[11px] text-cocoa-600 mt-0.5">
              Upload your gift box photos in the Gift Boxes tab to offer box choices for this product.
            </p>
          </div>
        </div>
        <Link
          href="/admin/gift-boxes"
          className="inline-flex items-center gap-1.5 shrink-0 px-3 py-1.5 rounded-lg border border-parchment-border bg-white text-cocoa-950 font-semibold hover:bg-parchment-muted transition"
        >
          <span>Manage Gift Boxes</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="space-y-3">
      {/* Dropdown Trigger */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 bg-parchment border border-parchment-border rounded-lg text-sm text-cocoa-950 hover:border-cocoa-700 focus:outline-none focus:border-cocoa-700 transition"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedBoxes.length > 0 ? (
              <>
                {/* Mini Thumbnail Stack Preview */}
                <div className="flex -space-x-2 shrink-0">
                  {selectedBoxes.slice(0, 4).map((box) => (
                    <img
                      key={box.id}
                      src={box.image_url}
                      alt={box.name}
                      className="w-6 h-6 rounded-md object-cover border-2 border-white shadow-2xs"
                    />
                  ))}
                </div>
                <span className="font-semibold text-cocoa-950 truncate">
                  {selectedBoxes.length} of {inStockBoxes.length} gift{" "}
                  {selectedBoxes.length === 1 ? "box" : "boxes"} selected
                </span>
              </>
            ) : (
              <>
                <Box className="w-4 h-4 text-cocoa-600/70 shrink-0" />
                <span className="text-cocoa-600">
                  Select suitable gift boxes ({inStockBoxes.length} available)...
                </span>
              </>
            )}
          </div>

          <ChevronDown
            className={`w-4 h-4 text-cocoa-600 shrink-0 transition-transform duration-150 ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {/* Dropdown Panel with Checkboxes + Thumbnails */}
        {isOpen && (
          <div
            role="listbox"
            aria-multiselectable="true"
            className="absolute z-40 mt-1.5 w-full rounded-xl border border-parchment-border bg-white shadow-elevated overflow-hidden"
          >
            {/* Top Toolbar: Search + Select All / Clear */}
            <div className="border-b border-parchment-border bg-parchment/70 p-2.5 space-y-2">
              {inStockBoxes.length > 4 && (
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-cocoa-600/60" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter boxes by name..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-parchment-border bg-white text-xs text-cocoa-950 focus:outline-none focus:border-cocoa-700"
                  />
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="text-cocoa-600">
                  In-Stock Boxes ({inStockBoxes.length})
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="text-emerald-700 hover:underline"
                  >
                    Select All
                  </button>
                  {selectedBoxes.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="text-red-600 hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Checkbox Options List */}
            <div className="max-h-72 overflow-y-auto divide-y divide-parchment-border/70 p-1.5">
              {filteredBoxes.length === 0 ? (
                <p className="py-6 text-center text-xs text-cocoa-600 italic">
                  No matching gift boxes found.
                </p>
              ) : (
                filteredBoxes.map((box) => {
                  const isChecked = selectedSet.has(box.id);
                  return (
                    <label
                      key={box.id}
                      className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                        isChecked
                          ? "bg-emerald-50/70 hover:bg-emerald-50"
                          : "hover:bg-parchment-muted/70"
                      }`}
                    >
                      {/* Checkbox */}
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleBox(box.id)}
                        className="sr-only"
                      />
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                          isChecked
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-cocoa-600/40 bg-white"
                        }`}
                      >
                        {isChecked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </span>

                      {/* Box Thumbnail Photo */}
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md border border-parchment-border bg-parchment-muted">
                        <img
                          src={box.image_url}
                          alt={box.name}
                          className="h-full w-full object-cover"
                        />
                      </div>

                      {/* Box Name */}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-cocoa-950 truncate">
                          {box.name}
                        </p>
                        <span className="text-[10px] font-medium text-emerald-700">
                          In Stock
                        </span>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            {/* Footer Done Button */}
            <div className="border-t border-parchment-border bg-parchment/60 px-3 py-2 flex items-center justify-between">
              <Link
                href="/admin/gift-boxes"
                className="text-[11px] font-semibold text-burgundy hover:underline inline-flex items-center gap-1"
              >
                <span>Manage Gift Boxes</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-3 py-1 rounded-md bg-cocoa-950 text-white text-xs font-semibold hover:bg-cocoa-900"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Selected Gift Box Chips Preview */}
      {selectedBoxes.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedBoxes.map((box) => (
            <span
              key={box.id}
              className="inline-flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg border border-parchment-border bg-parchment text-xs font-semibold text-cocoa-950"
            >
              <img
                src={box.image_url}
                alt={box.name}
                className="w-6 h-6 rounded object-cover border border-parchment-border shrink-0"
              />
              <span className="max-w-[140px] truncate">{box.name}</span>
              <button
                type="button"
                onClick={() => toggleBox(box.id)}
                className="p-0.5 rounded hover:bg-red-100 text-cocoa-600 hover:text-red-700 transition-colors"
                aria-label={`Remove ${box.name}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
