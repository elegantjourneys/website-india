"use client";

import Image from "next/image";
import { useState } from "react";
import { Loader2, Save, Upload, X } from "lucide-react";
import { RichTextEditor } from "@/components/RichTextEditor";
import { stripHtmlTags } from "@/lib/rich-text";
import type { AdminJournalArticleItem } from "@/lib/admin-queries";

export function AdminJournalModal({
  initialArticle,
  onClose,
  onSaved,
}: {
  initialArticle: AdminJournalArticleItem | null;
  onClose: () => void;
  onSaved: (article: AdminJournalArticleItem, isNew: boolean) => void;
}) {
  const isEditing = Boolean(initialArticle);

  const [title, setTitle] = useState(initialArticle?.title ?? "");
  const [slug, setSlug] = useState(initialArticle?.slug ?? "");
  const [category, setCategory] = useState(
    initialArticle?.category ?? "Seasonal Notes"
  );
  const [readTime, setReadTime] = useState(
    initialArticle?.readTime ?? "4 min read"
  );
  const [authorName, setAuthorName] = useState(
    initialArticle?.authorName ?? "Meera Krishnan"
  );
  const [authorRole, setAuthorRole] = useState(
    initialArticle?.authorRole ?? "Senior Journey Curator"
  );
  const [excerpt, setExcerpt] = useState(initialArticle?.excerpt ?? "");
  const [content, setContent] = useState(initialArticle?.content ?? "");
  const [coverImage, setCoverImage] = useState(
    initialArticle?.coverImage ?? "/images/dest-kerala.jpg"
  );

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleImageUpload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Failed to upload cover image.");
        return;
      }
      setCoverImage(data.url);
    } catch {
      setError("Network error uploading cover image.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (stripHtmlTags(content).length < 20) {
      setError("Article content must be at least 20 characters.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const url = isEditing
        ? `/api/admin/journal/${initialArticle!.id}`
        : "/api/admin/journal";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug,
          category,
          readTime,
          authorName,
          authorRole,
          excerpt,
          content,
          coverImage,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        article?: AdminJournalArticleItem;
        error?: string;
      };
      if (!res.ok || !data.article) {
        setError(data.error ?? "Failed to save journal article.");
        return;
      }
      onSaved(data.article, !isEditing);
    } catch {
      setError("Network error saving journal article.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <span className="text-[10px] font-bold tracking-[0.18em] text-[#8F6327] uppercase">
              Travel Journal Manager (/journal)
            </span>
            <h3 className="font-editorial text-2xl font-semibold text-slate-900">
              {isEditing ? "Edit Journal Article" : "Publish New Journal Article"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Article Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => {
                  const val = e.target.value;
                  setTitle(val);
                  if (!isEditing) {
                    setSlug(
                      val
                        .toLowerCase()
                        .trim()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, "")
                    );
                  }
                }}
                placeholder="e.g. Cherry Blossom Windows in Kyoto"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                URL Slug *
              </label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g. cherry-blossom-kyoto"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Category *
              </label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Seasonal Notes"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Read Time *
              </label>
              <input
                type="text"
                required
                value={readTime}
                onChange={(e) => setReadTime(e.target.value)}
                placeholder="e.g. 5 min read"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Author Name *
              </label>
              <input
                type="text"
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Author Role *
              </label>
              <input
                type="text"
                required
                value={authorRole}
                onChange={(e) => setAuthorRole(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Short Excerpt *
            </label>
            <textarea
              rows={2}
              required
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Brief editorial summary..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Full Article Content *
            </label>
            <RichTextEditor
              value={content}
              onChange={setContent}
              placeholder="Write formatted travel journal story..."
              minHeightClass="min-h-[190px]"
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Cover Image (Upload or URL) *
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {coverImage && (
                <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-200">
                  <Image
                    src={coverImage}
                    alt={title || "Preview"}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  type="text"
                  required
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#1E3250] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#15243B]">
                  {uploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  {uploading ? "Uploading..." : "Upload Cover"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImageUpload(f);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3250] px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#15243B] disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {saving ? "Saving..." : isEditing ? "Save Article" : "Publish Article"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
