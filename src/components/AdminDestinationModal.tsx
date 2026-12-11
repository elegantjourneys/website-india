"use client";

import Image from "next/image";
import { useState } from "react";
import { Loader2, Save, Upload, X } from "lucide-react";
import { RichTextEditor } from "@/components/RichTextEditor";
import { stripHtmlTags } from "@/lib/rich-text";
import type { AdminDestinationStat } from "@/lib/admin-queries";

export function AdminDestinationModal({
  initialDestination,
  onClose,
  onSaved,
}: {
  initialDestination: AdminDestinationStat | null;
  onClose: () => void;
  onSaved: (dest: AdminDestinationStat, isNew: boolean) => void;
}) {
  const isEditing = Boolean(initialDestination);

  const [name, setName] = useState(initialDestination?.name ?? "");
  const [slug, setSlug] = useState(initialDestination?.slug ?? "");
  const [region, setRegion] = useState(initialDestination?.region ?? "");
  const [tagline, setTagline] = useState(initialDestination?.tagline ?? "");
  const [description, setDescription] = useState(
    initialDestination?.description ?? ""
  );
  const [heroImage, setHeroImage] = useState(
    initialDestination?.heroImage ?? "/images/dest-bali.jpg"
  );
  const [bestSeason, setBestSeason] = useState(
    initialDestination?.bestSeason ?? "Oct – Mar"
  );
  const [featured, setFeatured] = useState(
    initialDestination?.featured ?? false
  );
  const [sortOrder, setSortOrder] = useState(
    String(initialDestination?.sortOrder ?? 0)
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
        setError(data.error ?? "Failed to upload image.");
        return;
      }
      setHeroImage(data.url);
    } catch {
      setError("Network error uploading image.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (stripHtmlTags(description).length < 10) {
      setError("Description must be at least 10 characters.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const url = isEditing
        ? `/api/admin/destinations/${initialDestination!.id}`
        : "/api/admin/destinations";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          region,
          tagline,
          description,
          heroImage,
          bestSeason,
          featured,
          sortOrder: Number(sortOrder) || 0,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        destination?: AdminDestinationStat;
        error?: string;
      };
      if (!res.ok || !data.destination) {
        setError(data.error ?? "Failed to save destination.");
        return;
      }
      onSaved(data.destination, !isEditing);
    } catch {
      setError("Network error saving destination.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <span className="text-[10px] font-bold tracking-[0.18em] text-blue-600 uppercase">
              Destinations Manager (/destinations)
            </span>
            <h3 className="font-editorial text-2xl font-semibold text-slate-900">
              {isEditing ? `Edit ${initialDestination!.name}` : "Add New Destination"}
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
                Destination Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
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
                placeholder="e.g. Japan"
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
                placeholder="e.g. japan"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Region *
              </label>
              <input
                type="text"
                required
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="e.g. East Asia"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Optimal Season *
              </label>
              <input
                type="text"
                required
                value={bestSeason}
                onChange={(e) => setBestSeason(e.target.value)}
                placeholder="e.g. Mar – May & Oct – Nov"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Tagline *
            </label>
            <input
              type="text"
              required
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g. Ancient temples, bullet trains & cherry blossom avenues"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Description *
            </label>
            <RichTextEditor
              value={description}
              onChange={setDescription}
              placeholder="Write a formatted editorial description shown on /destinations..."
              minHeightClass="min-h-[150px]"
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Hero Image (Upload or URL) *
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {heroImage && (
                <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-200">
                  <Image
                    src={heroImage}
                    alt={name || "Preview"}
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
                  value={heroImage}
                  onChange={(e) => setHeroImage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#1E3250] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#15243B]">
                  {uploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  {uploading ? "Uploading..." : "Upload Image"}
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

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                Featured Sanctuary
              </label>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  Sort Order:
                </span>
                <input
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="w-20 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {saving ? "Saving..." : isEditing ? "Save Changes" : "Create Destination"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
