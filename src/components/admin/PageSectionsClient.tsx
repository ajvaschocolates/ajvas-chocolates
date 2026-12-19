"use client";

import { useState, useTransition } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  Loader2,
  FileText,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import type { PageSection, PageSectionPage } from "@/lib/supabase/page-sections";
import {
  createPageSectionAction,
  updatePageSectionAction,
  deletePageSectionAction,
} from "@/app/admin/pages/actions";
import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";

const PAGES: { key: PageSectionPage; label: string; route: string }[] = [
  { key: "contact", label: "Contact Us", route: "/contact" },
  { key: "about", label: "About Us", route: "/about" },
  { key: "faq", label: "FAQ", route: "/faq" },
  { key: "shipping-delivery", label: "Shipping & Delivery", route: "/shipping-delivery" },
  { key: "refund-returns", label: "Refund & Returns", route: "/refund-returns" },
  { key: "care-instructions", label: "Care & Instructions", route: "/care-instructions" },
  { key: "privacy-policy", label: "Privacy Policy", route: "/privacy-policy" },
  { key: "terms-conditions", label: "Terms & Conditions", route: "/terms-conditions" },
];

interface Props {
  initialSections: PageSection[];
}

function isPlaceholderContent(content: string): boolean {
  const lower = content.toLowerCase();
  return (
    lower.includes("xxxxx") ||
    lower.includes("ajvaschocolates.com")
  );
}

export default function PageSectionsClient({ initialSections }: Props) {
  const [sections, setSections] = useState<PageSection[]>(initialSections);
  const [activePage, setActivePage] = useState<PageSectionPage>("contact");

  // Inline editing state (edits directly inside the selected section card)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editSortOrder, setEditSortOrder] = useState(0);

  // Add new section state
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newSortOrder, setNewSortOrder] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingSection, setDeletingSection] = useState<PageSection | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentPageMeta = PAGES.find((p) => p.key === activePage) || PAGES[0];
  const pageSections = sections
    .filter((s) => s.page === activePage)
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order);

  function flash(msg: string) {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  }

  function switchTab(pageKey: PageSectionPage) {
    setActivePage(pageKey);
    setEditingId(null);
    setIsAdding(false);
    setError(null);
  }

  function startInlineEdit(section: PageSection) {
    setIsAdding(false);
    setEditingId(section.id);
    setEditTitle(section.title);
    setEditContent(section.content);
    setEditSortOrder(section.sort_order);
    setError(null);
  }

  function cancelInlineEdit() {
    setEditingId(null);
    setError(null);
  }

  function openAddForm() {
    setEditingId(null);
    setIsAdding(true);
    setNewTitle("");
    setNewContent("");
    setNewSortOrder(pageSections.length);
    setError(null);
  }

  function handleSaveEdit(e: React.FormEvent, section: PageSection) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("page", section.page);
    fd.set("title", editTitle);
    fd.set("content", editContent);
    fd.set("sort_order", String(editSortOrder));

    startTransition(async () => {
      setError(null);
      const res = await updatePageSectionAction(section.id, fd);
      if (!res.success) {
        setError(res.error || "Failed to save changes.");
        return;
      }
      setSections((prev) =>
        prev.map((s) =>
          s.id === section.id
            ? {
                ...s,
                title: editTitle.trim(),
                content: editContent.trim(),
                sort_order: editSortOrder,
                updated_at: new Date().toISOString(),
              }
            : s
        )
      );
      setEditingId(null);
      flash(`"${editTitle.trim()}" saved and live!`);
    });
  }

  function handleCreateSection(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("page", activePage);
    fd.set("title", newTitle);
    fd.set("content", newContent);
    fd.set("sort_order", String(newSortOrder));

    startTransition(async () => {
      setError(null);
      const res = await createPageSectionAction(fd);
      if (!res.success) {
        setError(res.error || "Failed to add section.");
        return;
      }
      setSections((prev) => [
        ...prev,
        {
          id: res.id ?? crypto.randomUUID(),
          page: activePage,
          title: newTitle.trim(),
          content: newContent.trim(),
          sort_order: newSortOrder,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);
      setIsAdding(false);
      flash("New section added and live!");
    });
  }

  function handleConfirmDeleteSection() {
    if (!deletingSection) return;
    setDeletingId(deletingSection.id);
    setDeleteError(null);
    startTransition(async () => {
      const res = await deletePageSectionAction(deletingSection.id, deletingSection.page);
      setDeletingId(null);
      if (!res.success) {
        setDeleteError(res.error || "Failed to delete section.");
        return;
      }
      setSections((prev) => prev.filter((s) => s.id !== deletingSection.id));
      if (editingId === deletingSection.id) setEditingId(null);
      setDeletingSection(null);
      flash("Section deleted.");
    });
  }

  return (
    <main className="p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6 sm:space-y-8 flex-1">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-brand-navy tracking-tight">
            Pages CMS
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Click <strong>Edit</strong> on any item below to change its text directly and publish instantly.
          </p>
        </div>
        {successMsg && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2 shadow-xs">
            <Check className="w-4 h-4 shrink-0" /> {successMsg}
          </span>
        )}
      </div>

      {/* Page Tabs */}
      <div className="flex flex-wrap gap-2">
        {PAGES.map((p) => {
          const count = sections.filter((s) => s.page === p.key).length;
          const hasWarning = sections.some(
            (s) => s.page === p.key && isPlaceholderContent(s.content)
          );
          const isActive = activePage === p.key;

          return (
            <button
              key={p.key}
              type="button"
              onClick={() => switchTab(p.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                isActive
                  ? "bg-brand-navy text-white shadow-xs"
                  : "bg-white border border-slate-200 text-slate-700 hover:border-brand-pink hover:text-brand-navy"
              }`}
            >
              <span>{p.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {count}
              </span>
              {hasWarning && (
                <span
                  className="w-2 h-2 rounded-full bg-amber-400"
                  title="Contains placeholder text that needs updating"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Active Page Panel */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        {/* Panel Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-brand-pink" />
            <span className="text-sm font-bold text-brand-navy">
              {currentPageMeta.label}
            </span>
            <span className="text-xs font-mono text-slate-500 bg-slate-200/70 px-2 py-0.5 rounded">
              {pageSections.length} section{pageSections.length !== 1 ? "s" : ""}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href={currentPageMeta.route}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 hover:border-brand-navy hover:text-brand-navy text-xs font-semibold rounded-lg transition-colors"
            >
              <span>View Live Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={openAddForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-brand-pink hover:bg-[#d90974] text-white text-xs font-bold rounded-lg transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Add Section
            </button>
          </div>
        </div>

        {/* Helpful Tip for Contact Us */}
        {activePage === "contact" && (
          <div className="mx-5 mt-4 px-4 py-3 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-900">
            <strong>Quick Tip for Contact Page:</strong> Line 1 is displayed as the main value (e.g., your phone number, email, or <code>Vengara, Malappuram, Kerala — 676304</code>). Press Enter for Line 2 to add a subtitle (e.g., working hours or <code>Pan-India &amp; Worldwide Gift Orders</code>).
          </div>
        )}

        {/* Global Error */}
        {error && (
          <div className="mx-5 mt-4 px-4 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
            <X className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        {/* Add New Section Form */}
        {isAdding && (
          <div className="mx-5 mt-4 bg-slate-50 rounded-xl border-2 border-brand-pink/30 p-5">
            <h2 className="text-sm font-bold text-brand-navy mb-4">
              Add New Section to {currentPageMeta.label}
            </h2>
            <form onSubmit={handleCreateSection} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., WhatsApp / Phone"
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-pink/30 focus:border-brand-pink text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Order
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newSortOrder}
                    onChange={(e) => setNewSortOrder(parseInt(e.target.value, 10) || 0)}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-pink/30 focus:border-brand-pink text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Content
                </label>
                <textarea
                  required
                  rows={4}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Enter section text..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-pink/30 focus:border-brand-pink text-slate-900 resize-y"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-pink hover:bg-[#d90974] text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-60"
                >
                  {isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  Save New Section
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAdding(false);
                    setError(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Sections List with Inline Editing */}
        <div className="divide-y divide-slate-200 mt-2">
          {pageSections.length === 0 && !isAdding && (
            <div className="px-5 py-12 text-center text-xs sm:text-sm text-slate-500">
              No sections yet for this page. Click <strong>Add Section</strong> above to create one.
            </div>
          )}

          {pageSections.map((section) => {
            const isEditing = editingId === section.id;
            const needsUpdate = isPlaceholderContent(section.content);

            if (isEditing) {
              return (
                <div
                  key={section.id}
                  className="p-5 bg-pink-50/40 border-l-4 border-brand-pink"
                >
                  <form
                    onSubmit={(e) => handleSaveEdit(e, section)}
                    className="space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                      <div className="sm:col-span-3">
                        <label className="block text-xs font-bold text-brand-navy mb-1">
                          Section Title
                        </label>
                        <input
                          type="text"
                          required
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-pink/30 focus:border-brand-pink text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-brand-navy mb-1">
                          Order
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={editSortOrder}
                          onChange={(e) =>
                            setEditSortOrder(parseInt(e.target.value, 10) || 0)
                          }
                          className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-pink/30 focus:border-brand-pink text-slate-900"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-brand-navy mb-1">
                        Content
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-pink/30 focus:border-brand-pink text-slate-900 resize-y"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={isPending}
                        className="inline-flex items-center gap-1.5 px-5 py-2 bg-brand-pink hover:bg-[#d90974] text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-60 shadow-xs"
                      >
                        {isPending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        Save Changes
                      </button>
                      <button
                        type="button"
                        onClick={cancelInlineEdit}
                        disabled={isPending}
                        className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              );
            }

            return (
              <div
                key={section.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-start gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 text-xs font-mono font-bold text-slate-600 mt-0.5">
                    {section.sort_order}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-brand-navy leading-snug">
                        {section.title}
                      </p>
                      {needsUpdate && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          <AlertTriangle className="w-3 h-3" />
                          Update placeholder
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed whitespace-pre-line">
                      {section.content}
                    </p>
                  </div>
                </div>

                {/* Always-visible Edit & Delete Buttons (Mobile + Desktop) */}
                <div className="flex items-center gap-2 shrink-0 sm:self-center">
                  <button
                    type="button"
                    onClick={() => startInlineEdit(section)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-navy hover:bg-brand-pink text-white text-xs font-bold transition-colors shadow-xs"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDeletingSection(section);
                    }}
                    disabled={deletingId === section.id || isPending}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-semibold transition-colors disabled:opacity-40"
                    title="Delete section"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="sr-only sm:not-sr-only">Delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={Boolean(deletingSection)}
        onClose={() => {
          if (!deletingId) {
            setDeletingSection(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDeleteSection}
        itemType="section"
        itemName={deletingSection?.title}
        isDeleting={Boolean(deletingId)}
        error={deleteError}
      />
    </main>
  );
}
