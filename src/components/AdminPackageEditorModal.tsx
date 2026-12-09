"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Layers,
  ListChecks,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  X,
} from "lucide-react";
import { resolvePackageFrontVisibility } from "@/lib/seat-availability";
import type { PackageSyncSummary } from "@/lib/sync-queries";
import type {
  AddonDetail,
  DepartureDateDetail,
  HotelDetail,
  ItineraryDayDetail,
  PackageDetailData,
  PlanDetail,
} from "@/types/package-detail";

interface EditablePackagePayload {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  overview: string;
  destinationName: string;
  routeLabel: string;
  travelWindow: string;
  flightInfo: string;
  hotelTier: string;
  mealPlan: string | null;
  sightseeingTag: string | null;
  pricePerGuest: number;
  seatsLeft: number;
  seatsTotal: number;
  durationDays: number;
  heroImage: string;
  galleryImages?: string[];
  sourceImageUrl?: string | null;
  externalId?: string | null;
  heroImageLocked?: boolean;
  highlights: string[];
  showOnFront: boolean | null;
  removedFromLive?: boolean;
  removedFromLiveAt?: string | null;
  detailData: PackageDetailData;
}

type EditorTab =
  | "overview"
  | "itinerary"
  | "inclusions"
  | "policy"
  | "plans"
  | "dates";

function linesToArray(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•\-*]+/, "").trim())
    .filter(Boolean);
}

function arrayToLines(items: unknown[] | undefined | null): string {
  if (!Array.isArray(items)) return "";
  return items
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        const rec = item as Record<string, unknown>;
        return String(rec.title ?? rec.name ?? rec.label ?? rec.text ?? "");
      }
      return String(item ?? "");
    })
    .filter(Boolean)
    .join("\n");
}

export function AdminPackageEditorModal({
  packageId,
  initialTab = "overview",
  defaultApplyPolicyToAll = false,
  onClose,
  onSaved,
}: {
  packageId: string;
  initialTab?: EditorTab;
  defaultApplyPolicyToAll?: boolean;
  onClose: () => void;
  onSaved: (
    summary: PackageSyncSummary,
    updatedSummaries?: PackageSyncSummary[],
    appliedToAllCount?: number
  ) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [syncingImage, setSyncingImage] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<EditorTab>(initialTab);
  const [applyPolicyToAll, setApplyPolicyToAll] = useState(
    defaultApplyPolicyToAll
  );

  const [form, setForm] = useState<EditablePackagePayload | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/admin/packages/${packageId}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!active) return;
        if (!res.ok || !data.package) {
          setErrorMsg(data.error ?? "Failed to load package details.");
          return;
        }
        setForm(data.package as EditablePackagePayload);
      } catch {
        if (active) setErrorMsg("Network error loading package details.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [packageId]);

  function updateDetail(
    updater: (prev: PackageDetailData) => PackageDetailData
  ) {
    setForm((prev) =>
      prev ? { ...prev, detailData: updater(prev.detailData) } : prev
    );
  }

  async function uploadImageFile(
    file: File,
    prefix: string
  ): Promise<string | null> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("prefix", prefix);
    const res = await fetch("/api/admin/upload", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!res.ok || !data.url) {
      throw new Error(data.error ?? "Image upload failed.");
    }
    return String(data.url);
  }

  async function handleHeroUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !form) return;
    setUploadingKey("hero");
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const url = await uploadImageFile(file, form.slug || "package");
      if (!url) return;
      setForm((prev) => {
        if (!prev) return prev;
        const prevGallery = (prev.galleryImages ?? []).filter(
          (g) => g && g !== prev.heroImage
        );
        return {
          ...prev,
          heroImage: url,
          galleryImages: Array.from(new Set([url, ...prevGallery])),
          heroImageLocked: true,
          detailData: {
            ...prev.detailData,
            heroImageLocked: true,
          },
        };
      });
      setSuccessMsg(
        "Cover image uploaded & locked from sync. Click Save Changes to publish."
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to upload cover image."
      );
    } finally {
      setUploadingKey(null);
    }
  }

  async function handleGalleryUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !form) return;
    setUploadingKey("gallery");
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const url = await uploadImageFile(file, `${form.slug || "pkg"}-gallery`);
      if (!url) return;
      setForm((prev) =>
        prev
          ? {
              ...prev,
              galleryImages: Array.from(
                new Set([
                  ...(prev.galleryImages?.length
                    ? prev.galleryImages
                    : [prev.heroImage]),
                  url,
                ].filter(Boolean))
              ),
            }
          : prev
      );
      setSuccessMsg("Gallery image uploaded. Click Save Changes to publish.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to upload gallery image."
      );
    } finally {
      setUploadingKey(null);
    }
  }

  async function handleHotelImageUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    hotelIndex: number
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !form) return;
    setUploadingKey(`hotel-${hotelIndex}`);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const url = await uploadImageFile(
        file,
        `${form.slug || "pkg"}-hotel-${hotelIndex + 1}`
      );
      if (!url) return;
      updateDetail((d) => ({
        ...d,
        hotels: (d.hotels ?? []).map((item, idx) =>
          idx === hotelIndex ? { ...item, image: url } : item
        ),
      }));
      setSuccessMsg("Hotel image uploaded. Click Save Changes to publish.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to upload hotel image."
      );
    } finally {
      setUploadingKey(null);
    }
  }

  async function handleSyncImageFromLive() {
    if (!form) return;
    setSyncingImage(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/admin/packages/${form.id}/sync-image`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to sync package image from live.");
        return;
      }

      const freshRes = await fetch(`/api/admin/packages/${form.id}`, {
        cache: "no-store",
      });
      const freshData = await freshRes.json();
      if (freshRes.ok && freshData.package) {
        setForm(freshData.package as EditablePackagePayload);
      } else {
        setForm((prev) =>
          prev
            ? {
                ...prev,
                heroImage: data.heroImage ?? prev.heroImage,
                galleryImages: data.galleryImages ?? prev.galleryImages,
                sourceImageUrl: data.sourceImageUrl ?? prev.sourceImageUrl,
                heroImageLocked: false,
                detailData: {
                  ...prev.detailData,
                  heroImageLocked: false,
                },
              }
            : prev
        );
      }

      setSuccessMsg(data.message ?? "Package image synced from live.");
    } catch {
      setErrorMsg("Network error while syncing package image.");
    } finally {
      setSyncingImage(false);
    }
  }

  async function handleSave() {
    if (!form) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const d = form.detailData;
      const body = {
        showOnFront: form.showOnFront,
        title: form.title,
        subtitle: form.subtitle,
        overview: form.overview,
        heroTitle: d.heroTitle ?? form.title,
        heroDurationLine: d.heroDurationLine ?? "",
        routeLabel: form.routeLabel,
        travelWindow: form.travelWindow,
        flightInfo: form.flightInfo,
        hotelTier: form.hotelTier,
        mealPlan: form.mealPlan,
        sightseeingTag: form.sightseeingTag,
        pricePerGuest: Number(form.pricePerGuest) || 0,
        seatsLeft: Number(form.seatsLeft) || 0,
        seatsTotal: Math.max(1, Number(form.seatsTotal) || 1),
        heroImage: form.heroImage,
        galleryImages: form.galleryImages ?? [form.heroImage],
        heroImageLocked: Boolean(form.detailData.heroImageLocked),
        highlights: form.highlights,
        sightseeingList: d.sightseeingList ?? [],
        inclusions: d.inclusions ?? [],
        exclusions: d.exclusions ?? [],
        itineraryDays: (d.itineraryDays ?? []).map((dayItem, idx) => ({
          day: idx + 1,
          title: dayItem.title || `Day ${idx + 1}`,
          activities: dayItem.activities ?? [],
        })),
        paymentCancellation: {
          paymentTerms: d.paymentCancellation?.paymentTerms ?? [],
          cancellationPolicy: d.paymentCancellation?.cancellationPolicy ?? [],
          refundPolicy: d.paymentCancellation?.refundPolicy ?? [],
        },
        paymentCancellationLocked: applyPolicyToAll
          ? true
          : Boolean(d.paymentCancellationLocked),
        applyPolicyToAll,
        termsConditions: d.termsConditions ?? [],
        hotels: d.hotels ?? [],
        plans: (d.plans ?? []).map((pl) => ({
          code: pl.code,
          name: pl.name,
          tagline: pl.tagline,
          badge: pl.badge ?? null,
          defaultDelta: Math.round(Number(pl.defaultDelta) || 0),
          includesFlights: Boolean(pl.includesFlights),
          includesStay: Boolean(pl.includesStay),
          inclusions: linesToArray(arrayToLines(pl.inclusions)),
          exclusions: linesToArray(arrayToLines(pl.exclusions)),
          sightseeing: linesToArray(arrayToLines(pl.sightseeing)),
          itinerary: Array.isArray(pl.itinerary)
            ? pl.itinerary.map((dayItem, idx) => ({
                day: dayItem.day || idx + 1,
                title: dayItem.title || `Day ${idx + 1}`,
                activities: linesToArray(arrayToLines(dayItem.activities)),
              }))
            : null,
          hotels: Array.isArray(pl.hotels)
            ? pl.hotels.map((h) => ({
                ...h,
                location: h.location ?? "",
                roomType: h.roomType ?? "Standard Room",
                meal: h.meal ?? "Breakfast",
                image: h.image ?? "",
              }))
            : null,
        })),
        departureDates: (d.departureDates ?? []).map((dt) => ({
          date: dt.date,
          seatsLeft: Math.max(0, Number(dt.seatsLeft) || 0),
          totalSeats: Math.max(1, Number(dt.totalSeats) || 1),
          pricePerPerson: Math.max(0, Number(dt.pricePerPerson) || 0),
          status: (dt.status === "closed" ? "closed" : "open") as
            | "open"
            | "closed",
        })),
        addons: (d.addons ?? []).map((a) => ({
          code: a.code,
          title: a.title,
          pricePerPerson: Math.max(0, Number(a.pricePerPerson) || 0),
          subtitle: a.subtitle ?? null,
          inclusions: a.inclusions ?? [],
          type: a.type || "paid_addon",
        })),
      };

      const res = await fetch(`/api/admin/packages/${form.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.summary) {
        setErrorMsg(data.error ?? "Unable to save package changes.");
        return;
      }
      const nextLocked = applyPolicyToAll
        ? true
        : Boolean(form.detailData.paymentCancellationLocked);
      setForm((prev) =>
        prev
          ? {
              ...prev,
              detailData: {
                ...prev.detailData,
                paymentCancellationLocked: nextLocked,
              },
            }
          : prev
      );
      const appliedCount = Number(data.appliedToAllCount ?? 0);
      onSaved(
        data.summary as PackageSyncSummary,
        data.updatedSummaries as PackageSyncSummary[] | undefined,
        appliedCount
      );
      setSuccessMsg(
        appliedCount > 0
          ? `Policy applied to all ${appliedCount} packages and locked from sync.`
          : "Changes saved and published to storefront."
      );
    } catch {
      setErrorMsg("Network error while saving changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[#E7DEC9] bg-white shadow-2xl">
        {/* Modal Sticky Header */}
        <header className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-[#1E3250] to-[#142238] px-6 py-4 text-white sm:flex-row sm:items-center">
          <div className="min-w-0">
            <span className="text-[10px] font-semibold tracking-[0.18em] text-[#D1A35D] uppercase">
              Package &amp; Plan Detail Editor
            </span>
            <h3 className="font-editorial truncate text-xl font-semibold text-white">
              {form?.title ?? "Loading package..."}
            </h3>
            {form && (
              <p className="truncate text-[11px] text-slate-300">
                /{form.slug} · {form.destinationName}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {form && (() => {
              const effectiveSeats = form.detailData.departureDates?.length
                ? form.detailData.departureDates
                    .filter((dt) => dt.status !== "closed" && dt.seatsLeft > 0)
                    .reduce((sum, dt) => sum + dt.seatsLeft, 0)
                : form.seatsLeft;
              const frontPreview = resolvePackageFrontVisibility(
                effectiveSeats,
                form.showOnFront,
                form.removedFromLive
              );
              const modeValue =
                form.showOnFront === true
                  ? "show"
                  : form.showOnFront === false
                  ? "hide"
                  : "auto";

              return (
                <>
                  {!form.removedFromLive && (
                    <div className="flex items-center gap-1 rounded-full border border-white/20 bg-white/10 p-0.5 text-[11px] font-semibold">
                      {(
                        [
                          { key: "auto", label: "Auto (≤2 hide)", val: null },
                          { key: "show", label: "Show", val: true },
                          { key: "hide", label: "Hide", val: false },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() =>
                            setForm((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    showOnFront: opt.val,
                                    detailData: {
                                      ...prev.detailData,
                                      showOnFront: opt.val,
                                    },
                                  }
                                : prev
                            )
                          }
                          className={`rounded-full px-2.5 py-1 transition ${
                            modeValue === opt.key
                              ? opt.key === "hide"
                                ? "bg-rose-500 text-white"
                                : "bg-emerald-500 text-white"
                              : "text-slate-200 hover:text-white"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                      frontPreview.visible
                        ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100"
                        : frontPreview.reason === "removed_from_live"
                        ? "border-rose-400/60 bg-rose-500/25 text-rose-100"
                        : "border-amber-400/50 bg-amber-500/20 text-amber-100"
                    }`}
                  >
                    {frontPreview.visible ? (
                      <>
                        <Eye className="h-3 w-3" />
                        {frontPreview.reason === "shown_override"
                          ? "Shown (Admin Override)"
                          : "Front: Shown"}
                      </>
                    ) : (
                      <>
                        {frontPreview.reason === "removed_from_live" ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <EyeOff className="h-3 w-3" />
                        )}
                        {frontPreview.reason === "removed_from_live"
                          ? "Removed from Live (Hidden)"
                          : frontPreview.reason === "hidden_low_seats"
                          ? "Auto-Hidden (≤2 seats)"
                          : "Front: Hidden"}
                      </>
                    )}
                  </span>
                  {!form.removedFromLive && (
                    <Link
                      href={`/journeys/${form.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Preview
                    </Link>
                  )}
                </>
              );
            })()}

            <button
              type="button"
              onClick={handleSave}
              disabled={loading || saving || !form}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#B4833E] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#9C6F31] disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {saving
                ? "Saving..."
                : applyPolicyToAll
                ? "Save & Apply Policy to All"
                : "Save Changes"}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close editor"
              className="rounded-full border border-white/20 p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Sub-navigation Tabs */}
        <nav className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-[#FAF9F6] px-6 py-3">
          {[
            { id: "overview", label: "Overview & Card", icon: Sparkles },
            { id: "itinerary", label: "Day-by-Day Itinerary", icon: FileText },
            {
              id: "inclusions",
              label: "Inclusions & Exclusions",
              icon: ListChecks,
            },
            {
              id: "policy",
              label: "Payment & Cancellation Policy",
              icon: ShieldCheck,
            },
            { id: "plans", label: "Plans & Hotels", icon: Layers },
            { id: "dates", label: "Dates & Add-ons", icon: Calendar },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as EditorTab)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#1E3250] text-white shadow-xs"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-[#1E3250]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
                {item.id === "policy" &&
                  form?.detailData?.paymentCancellationLocked && (
                    <Lock className="h-3 w-3 text-amber-500" />
                  )}
              </button>
            );
          })}
        </nav>

        {/* Removed from Live Banner */}
        {form?.removedFromLive && (
          <div className="flex items-center gap-2.5 border-b border-rose-200 bg-rose-50 px-6 py-2.5 text-xs font-medium text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              <strong>Removed from Live:</strong> This package was removed from
              the live source site. It is preserved in your database and hidden
              from the storefront.
            </span>
          </div>
        )}

        {/* Feedback Banner */}
        {(errorMsg || successMsg) && (
          <div
            className={`flex items-center justify-between gap-2 px-6 py-2.5 text-xs font-medium ${
              errorMsg
                ? "border-b border-rose-200 bg-rose-50 text-rose-700"
                : "border-b border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {successMsg && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              {errorMsg ?? successMsg}
            </span>
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className="underline opacity-80 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto bg-white p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-500">
              <Loader2 className="h-7 w-7 animate-spin text-[#1E3250]" />
              <p className="mt-3 text-xs font-medium">
                Loading full package &amp; plan data...
              </p>
            </div>
          ) : !form ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
              {errorMsg ?? "Package not found."}
            </div>
          ) : (
            <>
              {/* TAB: OVERVIEW */}
              {tab === "overview" && (
                <div className="space-y-6">
                  {/* Cover & Gallery Image Editor + Live Image Sync */}
                  <div className="rounded-2xl border border-[#E7DEC9] bg-[#FAF8F4] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7DEC9] pb-3">
                      <div className="flex items-center gap-2">
                        <ImageIcon className="h-4 w-4 text-[#8F6327]" />
                        <h4 className="text-xs font-bold tracking-wider text-[#1E3250] uppercase">
                          Package Cover &amp; Gallery Images
                        </h4>
                        {form.detailData.heroImageLocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            <Lock className="h-2.5 w-2.5" />
                            Custom Locked
                          </span>
                        ) : /^\/images\/hero-|^\/images\/dest-/.test(
                            form.heroImage
                          ) ? (
                          <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            Fallback / Not Synced
                          </span>
                        ) : (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                            Synced Image
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(form.externalId || form.sourceImageUrl) && (
                          <button
                            type="button"
                            onClick={handleSyncImageFromLive}
                            disabled={syncingImage || uploadingKey !== null}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
                            title="Re-download package & hotel images from live source"
                          >
                            {syncingImage ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" />
                            )}
                            {syncingImage
                              ? "Syncing Image..."
                              : "Sync Image from Live"}
                          </button>
                        )}

                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#1E3250] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#142238]">
                          {uploadingKey === "hero" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {uploadingKey === "hero"
                              ? "Uploading..."
                              : "Upload Cover Image"}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            onChange={handleHeroUpload}
                            disabled={uploadingKey !== null}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
                      <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-xl border border-[#DED8CD] bg-slate-100 sm:w-52">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={form.heroImage || "/images/hero-udaipur.jpg"}
                          alt={form.title}
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-3">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Cover Image URL (upload above or paste URL)
                          </label>
                          <input
                            type="text"
                            value={form.heroImage}
                            onChange={(e) => {
                              const nextUrl = e.target.value;
                              setForm((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      heroImage: nextUrl,
                                      heroImageLocked: true,
                                      detailData: {
                                        ...prev.detailData,
                                        heroImageLocked: true,
                                      },
                                    }
                                  : prev
                              );
                            }}
                            placeholder="/images/synced/... or /api/media/uploads/... or https://..."
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#B4833E] focus:outline-none"
                          />
                        </div>

                        <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-700">
                          <input
                            type="checkbox"
                            checked={Boolean(form.detailData.heroImageLocked)}
                            onChange={(e) => {
                              const locked = e.target.checked;
                              setForm((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      heroImageLocked: locked,
                                      detailData: {
                                        ...prev.detailData,
                                        heroImageLocked: locked,
                                      },
                                    }
                                  : prev
                              );
                            }}
                            className="accent-[#1E3250]"
                          />
                          <span>
                            Lock cover image (prevent catalog auto-sync from
                            overwriting uploaded/changed image)
                          </span>
                        </label>

                        {/* Gallery Photos */}
                        <div className="border-t border-[#E7DEC9] pt-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-600">
                              Gallery Photos (
                              {(form.galleryImages ?? []).length})
                            </span>
                            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E7DEC9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E3250] transition hover:border-[#B4833E]">
                              {uploadingKey === "gallery" ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Plus className="h-3 w-3" />
                              )}
                              <span>Add Gallery Photo</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/avif"
                                onChange={handleGalleryUpload}
                                disabled={uploadingKey !== null}
                                className="hidden"
                              />
                            </label>
                          </div>
                          {(form.galleryImages ?? []).length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {(form.galleryImages ?? []).map((imgUrl, gIdx) => (
                                <div
                                  key={`${imgUrl}-${gIdx}`}
                                  className="group relative h-12 w-16 overflow-hidden rounded-lg border border-slate-200 bg-white"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={imgUrl}
                                    alt={`Gallery ${gIdx + 1}`}
                                    className="h-full w-full object-cover"
                                  />
                                  {imgUrl !== form.heroImage && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setForm((prev) =>
                                          prev
                                            ? {
                                                ...prev,
                                                galleryImages: (
                                                  prev.galleryImages ?? []
                                                ).filter(
                                                  (_, idx) => idx !== gIdx
                                                ),
                                              }
                                            : prev
                                        )
                                      }
                                      aria-label="Remove gallery photo"
                                      className="absolute top-0.5 right-0.5 hidden rounded-full bg-rose-600 p-0.5 text-white group-hover:block"
                                    >
                                      <X className="h-2.5 w-2.5" />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Package Title
                      </label>
                      <input
                        type="text"
                        value={form.title}
                        onChange={(e) =>
                          setForm({ ...form, title: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Hero Headline
                      </label>
                      <input
                        type="text"
                        value={form.detailData.heroTitle ?? form.title}
                        onChange={(e) =>
                          updateDetail((d) => ({
                            ...d,
                            heroTitle: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Subtitle
                      </label>
                      <input
                        type="text"
                        value={form.subtitle}
                        onChange={(e) =>
                          setForm({ ...form, subtitle: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Duration Label
                      </label>
                      <input
                        type="text"
                        value={form.detailData.heroDurationLine ?? ""}
                        onChange={(e) =>
                          updateDetail((d) => ({
                            ...d,
                            heroDurationLine: e.target.value,
                          }))
                        }
                        placeholder="e.g. 6 Nights / 7 Days"
                        className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Route Label
                      </label>
                      <input
                        type="text"
                        value={form.routeLabel}
                        onChange={(e) =>
                          setForm({ ...form, routeLabel: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Travel Window
                      </label>
                      <input
                        type="text"
                        value={form.travelWindow}
                        onChange={(e) =>
                          setForm({ ...form, travelWindow: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Hotel Tier
                      </label>
                      <input
                        type="text"
                        value={form.hotelTier}
                        onChange={(e) =>
                          setForm({ ...form, hotelTier: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Flight Info
                      </label>
                      <input
                        type="text"
                        value={form.flightInfo}
                        onChange={(e) =>
                          setForm({ ...form, flightInfo: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Meal Plan
                      </label>
                      <input
                        type="text"
                        value={form.mealPlan ?? ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            mealPlan: e.target.value.trim() || null,
                          })
                        }
                        placeholder="e.g. All Meals Included"
                        className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Sightseeing / Group Tag
                      </label>
                      <input
                        type="text"
                        value={form.sightseeingTag ?? ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            sightseeingTag: e.target.value.trim() || null,
                          })
                        }
                        placeholder="e.g. Private Sightseeing"
                        className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-3 sm:col-span-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Base Price (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={form.pricePerGuest}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              pricePerGuest: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Seats Left
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={form.seatsLeft}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              seatsLeft: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Total Seats
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={form.seatsTotal}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              seatsTotal: Math.max(
                                1,
                                Number(e.target.value) || 1
                              ),
                            })
                          }
                          className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Overview
                    </label>
                    <textarea
                      rows={3}
                      value={form.overview}
                      onChange={(e) =>
                        setForm({ ...form, overview: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Card Highlights (one per line)
                      </label>
                      <textarea
                        rows={5}
                        value={arrayToLines(form.highlights)}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            highlights: linesToArray(e.target.value),
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Sightseeing List (one per line)
                      </label>
                      <textarea
                        rows={5}
                        value={arrayToLines(form.detailData.sightseeingList)}
                        onChange={(e) =>
                          updateDetail((d) => ({
                            ...d,
                            sightseeingList: linesToArray(e.target.value),
                          }))
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: DAY-BY-DAY ITINERARY */}
              {tab === "itinerary" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-editorial text-lg font-semibold text-[#1E3250]">
                        Day-by-Day Itinerary (
                        {(form.detailData.itineraryDays ?? []).length} Days)
                      </h4>
                      <p className="text-xs text-slate-500">
                        Edit each day title and list activities one per line.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateDetail((d) => {
                          const nextList: ItineraryDayDetail[] = [
                            ...(d.itineraryDays ?? []),
                            {
                              day: (d.itineraryDays?.length ?? 0) + 1,
                              title: `Day ${(d.itineraryDays?.length ?? 0) + 1}`,
                              activities: [],
                            },
                          ];
                          return { ...d, itineraryDays: nextList };
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#1E3250] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#15243B]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Day
                    </button>
                  </div>

                  {(form.detailData.itineraryDays ?? []).length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-[#FAF9F6] p-8 text-center text-xs text-slate-500">
                      No days configured yet. Click &ldquo;Add Day&rdquo; to
                      build the itinerary.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {(form.detailData.itineraryDays ?? []).map(
                        (dayItem, idx) => (
                          <div
                            key={`${dayItem.day}-${idx}`}
                            className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-full bg-[#1E3250] px-3 py-0.5 text-[11px] font-semibold text-[#F5E6C8]">
                                Day {idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateDetail((d) => ({
                                    ...d,
                                    itineraryDays: (d.itineraryDays ?? [])
                                      .filter((_, i) => i !== idx)
                                      .map((item, n) => ({
                                        ...item,
                                        day: n + 1,
                                      })),
                                  }))
                                }
                                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-800"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Remove Day
                              </button>
                            </div>
                            <div className="mt-3 space-y-2.5">
                              <div>
                                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                  Day Title
                                </label>
                                <input
                                  type="text"
                                  value={dayItem.title}
                                  onChange={(e) =>
                                    updateDetail((d) => ({
                                      ...d,
                                      itineraryDays: (d.itineraryDays ?? []).map(
                                        (item, i) =>
                                          i === idx
                                            ? { ...item, title: e.target.value }
                                            : item
                                      ),
                                    }))
                                  }
                                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#B4833E] focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                  Activities (one bullet per line)
                                </label>
                                <textarea
                                  rows={3}
                                  value={arrayToLines(dayItem.activities)}
                                  onChange={(e) =>
                                    updateDetail((d) => ({
                                      ...d,
                                      itineraryDays: (d.itineraryDays ?? []).map(
                                        (item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                activities: linesToArray(
                                                  e.target.value
                                                ),
                                              }
                                            : item
                                      ),
                                    }))
                                  }
                                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs leading-relaxed text-slate-800 focus:border-[#B4833E] focus:outline-none"
                                />
                              </div>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* TAB: DETAILED INCLUSIONS & EXCLUSIONS */}
              {tab === "inclusions" && (
                <div className="space-y-5">
                  {(form.detailData.plans ?? []).some(
                    (p) =>
                      (p.inclusions?.length ?? 0) > 0 ||
                      (p.exclusions?.length ?? 0) > 0
                  ) && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
                      Note: This package also has plan-specific inclusions or
                      exclusions configured under{" "}
                      <button
                        type="button"
                        onClick={() => setTab("plans")}
                        className="font-bold underline"
                      >
                        Plans &amp; Hotels
                      </button>
                      . When a plan specifies its own list, the detail page
                      shows that plan&apos;s list when selected.
                    </div>
                  )}

                  <div className="grid gap-6 md:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold tracking-wider text-emerald-700 uppercase">
                        Detailed Inclusions (one per line)
                      </label>
                      <textarea
                        rows={14}
                        value={arrayToLines(form.detailData.inclusions)}
                        onChange={(e) =>
                          updateDetail((d) => ({
                            ...d,
                            inclusions: linesToArray(e.target.value),
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4 text-xs leading-relaxed text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold tracking-wider text-slate-600 uppercase">
                        Exclusions (one per line)
                      </label>
                      <textarea
                        rows={14}
                        value={arrayToLines(form.detailData.exclusions)}
                        onChange={(e) =>
                          updateDetail((d) => ({
                            ...d,
                            exclusions: linesToArray(e.target.value),
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4 text-xs leading-relaxed text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: PAYMENT & CANCELLATION POLICY */}
              {tab === "policy" && (
                <div className="space-y-6">
                  <div className="grid gap-4 md:grid-cols-2">
                    {/* Policy Lock Banner */}
                    <div
                      className={`flex items-center justify-between gap-3 rounded-2xl border p-4 transition ${
                        form.detailData.paymentCancellationLocked
                          ? "border-emerald-200 bg-emerald-50/70"
                          : "border-amber-200 bg-amber-50/60"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                            form.detailData.paymentCancellationLocked
                              ? "bg-emerald-600 text-white"
                              : "bg-amber-500 text-white"
                          }`}
                        >
                          {form.detailData.paymentCancellationLocked ? (
                            <Lock className="h-4 w-4" />
                          ) : (
                            <Unlock className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-bold text-slate-900">
                              Sync Protection Lock
                            </p>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                form.detailData.paymentCancellationLocked
                                  ? "bg-emerald-600 text-white"
                                  : "bg-amber-200 text-amber-900"
                              }`}
                            >
                              {form.detailData.paymentCancellationLocked
                                ? "Locked"
                                : "Unlocked"}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                            {form.detailData.paymentCancellationLocked
                              ? "Locked — Full or single-package sync will NOT overwrite this Payment & Cancellation Policy."
                              : "Unlocked — Sync can update from source. Editing any policy field below automatically locks it."}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateDetail((d) => ({
                            ...d,
                            paymentCancellationLocked:
                              !d.paymentCancellationLocked,
                          }))
                        }
                        className={`shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                          form.detailData.paymentCancellationLocked
                            ? "border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100"
                            : "bg-[#1E3250] text-white hover:bg-[#142238]"
                        }`}
                      >
                        {form.detailData.paymentCancellationLocked
                          ? "Unlock"
                          : "Lock Now"}
                      </button>
                    </div>

                    {/* Apply Same Policy to All Packages */}
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                        applyPolicyToAll
                          ? "border-[#B4833E] bg-[#FAF6EE] ring-1 ring-[#B4833E]/30"
                          : "border-slate-200 bg-[#FAF9F6] hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={applyPolicyToAll}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setApplyPolicyToAll(checked);
                          if (checked) {
                            updateDetail((d) => ({
                              ...d,
                              paymentCancellationLocked: true,
                            }));
                          }
                        }}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-[#B4833E] focus:ring-[#B4833E]"
                      />
                      <div>
                        <p className="text-xs font-bold text-[#1E3250]">
                          Same Policy for All Packages
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                          When saving, apply this Payment Policy, Cancellation
                          Policy, Refund Policy &amp; Terms &amp; Conditions to{" "}
                          <strong>every package</strong> and lock all of them
                          from sync.
                        </p>
                      </div>
                    </label>
                  </div>

                  <div className="grid gap-6 md:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold tracking-wider text-[#1E3250] uppercase">
                        Payment Policy (one bullet per line)
                      </label>
                      <textarea
                        rows={6}
                        value={arrayToLines(
                          form.detailData.paymentCancellation?.paymentTerms
                        )}
                        onChange={(e) =>
                          updateDetail((d) => ({
                            ...d,
                            paymentCancellationLocked: true,
                            paymentCancellation: {
                              paymentTerms: linesToArray(e.target.value),
                              cancellationPolicy:
                                d.paymentCancellation?.cancellationPolicy ?? [],
                              refundPolicy:
                                d.paymentCancellation?.refundPolicy ?? [],
                            },
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4 text-xs leading-relaxed text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-bold tracking-wider text-[#1E3250] uppercase">
                        Cancellation Policy (one bullet per line)
                      </label>
                      <textarea
                        rows={6}
                        value={arrayToLines(
                          form.detailData.paymentCancellation?.cancellationPolicy
                        )}
                        onChange={(e) =>
                          updateDetail((d) => ({
                            ...d,
                            paymentCancellationLocked: true,
                            paymentCancellation: {
                              paymentTerms:
                                d.paymentCancellation?.paymentTerms ?? [],
                              cancellationPolicy: linesToArray(e.target.value),
                              refundPolicy:
                                d.paymentCancellation?.refundPolicy ?? [],
                            },
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4 text-xs leading-relaxed text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-6 md:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold tracking-wider text-slate-600 uppercase">
                        Refund Policy (optional, one per line)
                      </label>
                      <textarea
                        rows={5}
                        value={arrayToLines(
                          form.detailData.paymentCancellation?.refundPolicy
                        )}
                        onChange={(e) =>
                          updateDetail((d) => ({
                            ...d,
                            paymentCancellationLocked: true,
                            paymentCancellation: {
                              paymentTerms:
                                d.paymentCancellation?.paymentTerms ?? [],
                              cancellationPolicy:
                                d.paymentCancellation?.cancellationPolicy ?? [],
                              refundPolicy: linesToArray(e.target.value),
                            },
                          }))
                        }
                        placeholder="Leave blank if not shown separately"
                        className="w-full rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4 text-xs leading-relaxed text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-bold tracking-wider text-slate-600 uppercase">
                        Terms &amp; Conditions (optional, one per line)
                      </label>
                      <textarea
                        rows={5}
                        value={arrayToLines(form.detailData.termsConditions)}
                        onChange={(e) =>
                          updateDetail((d) => ({
                            ...d,
                            paymentCancellationLocked: true,
                            termsConditions: linesToArray(e.target.value),
                          }))
                        }
                        placeholder="Shown on detail page when populated"
                        className="w-full rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4 text-xs leading-relaxed text-slate-900 focus:border-[#B4833E] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: PLANS & HOTELS */}
              {tab === "plans" && (
                <div className="space-y-8">
                  {/* Plans */}
                  <div className="space-y-4">
                    <h4 className="font-editorial text-lg font-semibold text-[#1E3250]">
                      Trusted Plan Tiers (
                      {(form.detailData.plans ?? []).length})
                    </h4>
                    {(form.detailData.plans ?? []).length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-slate-300 bg-[#FAF9F6] p-6 text-center text-xs text-slate-500">
                        Single-plan departure (uses package-level inclusions,
                        hotels, and itinerary).
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {(form.detailData.plans ?? []).map(
                          (plan: PlanDetail, pIdx: number) => (
                            <div
                              key={plan.code}
                              className="rounded-2xl border border-[#E7DEC9] bg-[#FAF9F6] p-5"
                            >
                              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E7DEC9] pb-3">
                                <div>
                                  <span className="font-mono text-[10px] font-semibold tracking-wider text-[#8F6327] uppercase">
                                    Plan Code: {plan.code}
                                  </span>
                                  <h5 className="font-editorial text-base font-semibold text-[#1E3250]">
                                    {plan.name}
                                  </h5>
                                </div>
                                <div className="flex flex-wrap items-center gap-4 text-xs">
                                  <label className="flex items-center gap-1.5 font-medium text-slate-700">
                                    <input
                                      type="checkbox"
                                      checked={plan.includesFlights}
                                      onChange={(e) =>
                                        updateDetail((d) => ({
                                          ...d,
                                          plans: (d.plans ?? []).map((item, i) =>
                                            i === pIdx
                                              ? {
                                                  ...item,
                                                  includesFlights:
                                                    e.target.checked,
                                                }
                                              : item
                                          ),
                                        }))
                                      }
                                      className="accent-[#1E3250]"
                                    />
                                    Includes Flights
                                  </label>
                                  <label className="flex items-center gap-1.5 font-medium text-slate-700">
                                    <input
                                      type="checkbox"
                                      checked={plan.includesStay}
                                      onChange={(e) =>
                                        updateDetail((d) => ({
                                          ...d,
                                          plans: (d.plans ?? []).map((item, i) =>
                                            i === pIdx
                                              ? {
                                                  ...item,
                                                  includesStay:
                                                    e.target.checked,
                                                }
                                              : item
                                          ),
                                        }))
                                      }
                                      className="accent-[#1E3250]"
                                    />
                                    Includes Stays
                                  </label>
                                </div>
                              </div>

                              <div className="grid gap-3 sm:grid-cols-3">
                                <div>
                                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                    Plan Name
                                  </label>
                                  <input
                                    type="text"
                                    value={plan.name}
                                    onChange={(e) =>
                                      updateDetail((d) => ({
                                        ...d,
                                        plans: (d.plans ?? []).map((item, i) =>
                                          i === pIdx
                                            ? { ...item, name: e.target.value }
                                            : item
                                        ),
                                      }))
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#B4833E] focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                    Tagline
                                  </label>
                                  <input
                                    type="text"
                                    value={plan.tagline}
                                    onChange={(e) =>
                                      updateDetail((d) => ({
                                        ...d,
                                        plans: (d.plans ?? []).map((item, i) =>
                                          i === pIdx
                                            ? {
                                                ...item,
                                                tagline: e.target.value,
                                              }
                                            : item
                                        ),
                                      }))
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#B4833E] focus:outline-none"
                                  />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                      Badge
                                    </label>
                                    <input
                                      type="text"
                                      value={plan.badge ?? ""}
                                      onChange={(e) =>
                                        updateDetail((d) => ({
                                          ...d,
                                          plans: (d.plans ?? []).map(
                                            (item, i) =>
                                              i === pIdx
                                                ? {
                                                    ...item,
                                                    badge:
                                                      e.target.value.trim() ||
                                                      null,
                                                  }
                                                : item
                                          ),
                                        }))
                                      }
                                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#B4833E] focus:outline-none"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                      Delta (₹)
                                    </label>
                                    <input
                                      type="number"
                                      value={plan.defaultDelta}
                                      onChange={(e) =>
                                        updateDetail((d) => ({
                                          ...d,
                                          plans: (d.plans ?? []).map(
                                            (item, i) =>
                                              i === pIdx
                                                ? {
                                                    ...item,
                                                    defaultDelta:
                                                      Number(e.target.value) ||
                                                      0,
                                                  }
                                                : item
                                          ),
                                        }))
                                      }
                                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#B4833E] focus:outline-none"
                                    />
                                  </div>
                                </div>
                              </div>

                              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                                <div>
                                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                    Plan Inclusions (one per line)
                                  </label>
                                  <textarea
                                    rows={4}
                                    value={arrayToLines(plan.inclusions)}
                                    onChange={(e) =>
                                      updateDetail((d) => ({
                                        ...d,
                                        plans: (d.plans ?? []).map((item, i) =>
                                          i === pIdx
                                            ? {
                                                ...item,
                                                inclusions: linesToArray(
                                                  e.target.value
                                                ),
                                              }
                                            : item
                                        ),
                                      }))
                                    }
                                    placeholder="Leave blank to inherit package inclusions"
                                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] text-slate-800 focus:border-[#B4833E] focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                    Plan Exclusions (one per line)
                                  </label>
                                  <textarea
                                    rows={4}
                                    value={arrayToLines(plan.exclusions)}
                                    onChange={(e) =>
                                      updateDetail((d) => ({
                                        ...d,
                                        plans: (d.plans ?? []).map((item, i) =>
                                          i === pIdx
                                            ? {
                                                ...item,
                                                exclusions: linesToArray(
                                                  e.target.value
                                                ),
                                              }
                                            : item
                                        ),
                                      }))
                                    }
                                    placeholder="Leave blank to inherit package exclusions"
                                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] text-slate-800 focus:border-[#B4833E] focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                    Plan Sightseeing (one per line)
                                  </label>
                                  <textarea
                                    rows={4}
                                    value={arrayToLines(plan.sightseeing)}
                                    onChange={(e) =>
                                      updateDetail((d) => ({
                                        ...d,
                                        plans: (d.plans ?? []).map((item, i) =>
                                          i === pIdx
                                            ? {
                                                ...item,
                                                sightseeing: linesToArray(
                                                  e.target.value
                                                ),
                                              }
                                            : item
                                        ),
                                      }))
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] text-slate-800 focus:border-[#B4833E] focus:outline-none"
                                  />
                                </div>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  {/* Hotels */}
                  <div className="space-y-3 border-t border-slate-200 pt-6">
                    <div className="flex items-center justify-between">
                      <h4 className="flex items-center gap-2 font-editorial text-lg font-semibold text-[#1E3250]">
                        <Building2 className="h-4 w-4 text-[#8F6327]" />
                        Package Stays / Hotels (
                        {(form.detailData.hotels ?? []).length})
                      </h4>
                      <button
                        type="button"
                        onClick={() =>
                          updateDetail((d) => ({
                            ...d,
                            hotels: [
                              ...(d.hotels ?? []),
                              {
                                name: "Boutique Hotel",
                                star: 4,
                                nights: 1,
                                location: "",
                                roomType: "Standard Room",
                                meal: "Daily Breakfast",
                                image: form.heroImage,
                                url: null,
                              },
                            ],
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-[#1E3250] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#15243B]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Hotel
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {(form.detailData.hotels ?? []).map(
                        (h: HotelDetail, hIdx: number) => (
                          <div
                            key={`${h.name}-${hIdx}`}
                            className="space-y-2 rounded-xl border border-slate-200 bg-[#FAF9F6] p-3"
                          >
                            <div className="grid items-center gap-2 sm:grid-cols-12">
                              <input
                                type="text"
                                value={h.name}
                                onChange={(e) =>
                                  updateDetail((d) => ({
                                    ...d,
                                    hotels: (d.hotels ?? []).map((item, i) =>
                                      i === hIdx
                                        ? { ...item, name: e.target.value }
                                        : item
                                    ),
                                  }))
                                }
                                placeholder="Hotel name"
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 sm:col-span-5"
                              />
                              <input
                                type="text"
                                value={h.location ?? ""}
                                onChange={(e) =>
                                  updateDetail((d) => ({
                                    ...d,
                                    hotels: (d.hotels ?? []).map((item, i) =>
                                      i === hIdx
                                        ? { ...item, location: e.target.value }
                                        : item
                                    ),
                                  }))
                                }
                                placeholder="Location"
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 sm:col-span-3"
                              />
                              <input
                                type="number"
                                min={1}
                                max={7}
                                value={h.star}
                                onChange={(e) =>
                                  updateDetail((d) => ({
                                    ...d,
                                    hotels: (d.hotels ?? []).map((item, i) =>
                                      i === hIdx
                                        ? {
                                            ...item,
                                            star: Number(e.target.value) || 4,
                                          }
                                        : item
                                    ),
                                  }))
                                }
                                placeholder="Stars"
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 sm:col-span-1"
                              />
                              <input
                                type="number"
                                min={1}
                                max={30}
                                value={h.nights}
                                onChange={(e) =>
                                  updateDetail((d) => ({
                                    ...d,
                                    hotels: (d.hotels ?? []).map((item, i) =>
                                      i === hIdx
                                        ? {
                                            ...item,
                                            nights: Number(e.target.value) || 1,
                                          }
                                        : item
                                    ),
                                  }))
                                }
                                placeholder="Nights"
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 sm:col-span-2"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateDetail((d) => ({
                                    ...d,
                                    hotels: (d.hotels ?? []).filter(
                                      (_, i) => i !== hIdx
                                    ),
                                  }))
                                }
                                className="justify-self-end text-rose-600 hover:text-rose-800 sm:col-span-1"
                                aria-label="Remove hotel"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>

                            {/* Hotel Image Change / Upload */}
                            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-2">
                              {h.image && (
                                <div className="h-8 w-12 shrink-0 overflow-hidden rounded border border-slate-200 bg-white">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={h.image}
                                    alt={h.name}
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                              )}
                              <input
                                type="text"
                                value={h.image ?? ""}
                                onChange={(e) =>
                                  updateDetail((d) => ({
                                    ...d,
                                    hotels: (d.hotels ?? []).map((item, i) =>
                                      i === hIdx
                                        ? { ...item, image: e.target.value }
                                        : item
                                    ),
                                  }))
                                }
                                placeholder="Hotel image URL"
                                className="min-w-[180px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-800"
                              />
                              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E3250] hover:border-[#B4833E]">
                                {uploadingKey === `hotel-${hIdx}` ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Upload className="h-3 w-3" />
                                )}
                                <span>Upload</span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,image/avif"
                                  onChange={(e) =>
                                    handleHotelImageUpload(e, hIdx)
                                  }
                                  disabled={uploadingKey !== null}
                                  className="hidden"
                                />
                              </label>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: DATES & ADDONS */}
              {tab === "dates" && (
                <div className="space-y-8">
                  <div>
                    <h4 className="font-editorial text-lg font-semibold text-[#1E3250]">
                      Departure Dates &amp; Seats (
                      {(form.detailData.departureDates ?? []).length})
                    </h4>
                    <div className="mt-3 space-y-2">
                      {(form.detailData.departureDates ?? []).map(
                        (dt: DepartureDateDetail, dIdx: number) => (
                          <div
                            key={`${dt.date}-${dIdx}`}
                            className="grid items-center gap-2 rounded-xl border border-slate-200 bg-[#FAF9F6] p-3 sm:grid-cols-12"
                          >
                            <span className="font-mono text-xs font-semibold text-slate-900 sm:col-span-3">
                              {dt.date}
                            </span>
                            <div className="sm:col-span-2">
                              <span className="block text-[10px] text-slate-500">
                                Seats Left
                              </span>
                              <input
                                type="number"
                                min={0}
                                value={dt.seatsLeft}
                                onChange={(e) =>
                                  updateDetail((d) => ({
                                    ...d,
                                    departureDates: (
                                      d.departureDates ?? []
                                    ).map((item, i) =>
                                      i === dIdx
                                        ? {
                                            ...item,
                                            seatsLeft:
                                              Number(e.target.value) || 0,
                                          }
                                        : item
                                    ),
                                  }))
                                }
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <span className="block text-[10px] text-slate-500">
                                Total Seats
                              </span>
                              <input
                                type="number"
                                min={1}
                                value={dt.totalSeats}
                                onChange={(e) =>
                                  updateDetail((d) => ({
                                    ...d,
                                    departureDates: (
                                      d.departureDates ?? []
                                    ).map((item, i) =>
                                      i === dIdx
                                        ? {
                                            ...item,
                                            totalSeats: Math.max(
                                              1,
                                              Number(e.target.value) || 1
                                            ),
                                          }
                                        : item
                                    ),
                                  }))
                                }
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <span className="block text-[10px] text-slate-500">
                                Price / Adult (₹)
                              </span>
                              <input
                                type="number"
                                min={0}
                                value={dt.pricePerPerson}
                                onChange={(e) =>
                                  updateDetail((d) => ({
                                    ...d,
                                    departureDates: (
                                      d.departureDates ?? []
                                    ).map((item, i) =>
                                      i === dIdx
                                        ? {
                                            ...item,
                                            pricePerPerson:
                                              Number(e.target.value) || 0,
                                          }
                                        : item
                                    ),
                                  }))
                                }
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <span className="block text-[10px] text-slate-500">
                                Status
                              </span>
                              <select
                                value={dt.status}
                                onChange={(e) =>
                                  updateDetail((d) => ({
                                    ...d,
                                    departureDates: (
                                      d.departureDates ?? []
                                    ).map((item, i) =>
                                      i === dIdx
                                        ? {
                                            ...item,
                                            status:
                                              e.target.value === "closed"
                                                ? "closed"
                                                : "open",
                                          }
                                        : item
                                    ),
                                  }))
                                }
                                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                              >
                                <option value="open">open</option>
                                <option value="closed">closed</option>
                              </select>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  </div>

                  {(form.detailData.addons ?? []).length > 0 && (
                    <div className="border-t border-slate-200 pt-6">
                      <h4 className="font-editorial text-lg font-semibold text-[#1E3250]">
                        Optional Add-ons ({form.detailData.addons.length})
                      </h4>
                      <div className="mt-3 space-y-2.5">
                        {(form.detailData.addons ?? []).map(
                          (addon: AddonDetail, aIdx: number) => (
                            <div
                              key={`${addon.code}-${aIdx}`}
                              className="grid items-center gap-2 rounded-xl border border-slate-200 bg-[#FAF9F6] p-3 sm:grid-cols-12"
                            >
                              <div className="sm:col-span-5">
                                <span className="block text-[10px] text-slate-500">
                                  Title
                                </span>
                                <input
                                  type="text"
                                  value={addon.title}
                                  onChange={(e) =>
                                    updateDetail((d) => ({
                                      ...d,
                                      addons: (d.addons ?? []).map((item, i) =>
                                        i === aIdx
                                          ? { ...item, title: e.target.value }
                                          : item
                                      ),
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                />
                              </div>
                              <div className="sm:col-span-4">
                                <span className="block text-[10px] text-slate-500">
                                  Subtitle
                                </span>
                                <input
                                  type="text"
                                  value={addon.subtitle ?? ""}
                                  onChange={(e) =>
                                    updateDetail((d) => ({
                                      ...d,
                                      addons: (d.addons ?? []).map((item, i) =>
                                        i === aIdx
                                          ? {
                                              ...item,
                                              subtitle: e.target.value || null,
                                            }
                                          : item
                                      ),
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <span className="block text-[10px] text-slate-500">
                                  Price / Person (₹)
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  value={addon.pricePerPerson}
                                  onChange={(e) =>
                                    updateDetail((d) => ({
                                      ...d,
                                      addons: (d.addons ?? []).map((item, i) =>
                                        i === aIdx
                                          ? {
                                              ...item,
                                              pricePerPerson:
                                                Number(e.target.value) || 0,
                                            }
                                          : item
                                      ),
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                />
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
