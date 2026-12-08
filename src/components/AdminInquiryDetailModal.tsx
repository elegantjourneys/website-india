"use client";

import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  EyeOff,
  FileText,
  Globe2,
  Mail,
  MapPin,
  Phone,
  Plane,
  ReceiptIndianRupee,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import type { AdminInquiryItem } from "@/lib/admin-queries";
import { formatTravellerSummaryLine } from "@/lib/package-pricing";

const STATUS_BADGE_MAP: Record<string, string> = {
  NEW: "bg-blue-50 text-blue-700 border-blue-200",
  CONTACTED: "bg-amber-50 text-amber-700 border-amber-200",
  CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ARCHIVED: "bg-slate-100 text-slate-600 border-slate-200",
};

function parseNotesMetadata(notes: string | null): {
  upiRef: string | null;
  city: string | null;
  plan: string | null;
  depositLine: string | null;
} {
  if (!notes) {
    return { upiRef: null, city: null, plan: null, depositLine: null };
  }
  const upiMatch = notes.match(/UPI Ref:\s*([^|]+)/i);
  const cityMatch = notes.match(/City:\s*([^|]+)/i);
  const planMatch = notes.match(/Plan:\s*([^|]+)/i);
  const holdMatch = notes.match(/24h Seat Hold:\s*([^|]+)/i);
  return {
    upiRef: upiMatch ? upiMatch[1].trim() : null,
    city: cityMatch ? cityMatch[1].trim() : null,
    plan: planMatch ? planMatch[1].trim() : null,
    depositLine: holdMatch ? holdMatch[1].trim() : null,
  };
}

export function AdminInquiryDetailModal({
  inquiry,
  updatingStatus,
  onStatusChange,
  onClose,
}: {
  inquiry: AdminInquiryItem;
  updatingStatus: boolean;
  onStatusChange: (
    id: string,
    nextStatus: "NEW" | "CONTACTED" | "CONFIRMED" | "ARCHIVED"
  ) => void;
  onClose: () => void;
}) {
  const isHold = /seat hold/i.test(
    `${inquiry.budgetTier} ${inquiry.travelStyle ?? ""}`
  );
  const parsedNotes = parseNotesMetadata(inquiry.notes);
  const pkg = inquiry.packageDetails;

  const createdLabel = (() => {
    const d = new Date(inquiry.createdAt);
    return Number.isNaN(d.getTime())
      ? "—"
      : d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#E7DEC9] bg-white shadow-2xl">
        {/* Sticky Executive Header */}
        <header className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-[#1E3250] to-[#142238] px-6 py-4 text-white sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#F3D9AD]">
                {inquiry.referenceCode}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  isHold
                    ? "border-amber-400/50 bg-amber-500/20 text-amber-100"
                    : "border-sky-400/50 bg-sky-500/20 text-sky-100"
                }`}
              >
                {isHold ? "24h Seat Hold" : "Concierge Lead"}
              </span>
            </div>
            <h3 className="font-editorial mt-1 truncate text-xl font-semibold text-white">
              {inquiry.fullName}
            </h3>
            <p className="text-[11px] text-slate-300">
              Submitted {createdLabel} IST
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={inquiry.status}
              disabled={updatingStatus}
              onChange={(e) =>
                onStatusChange(
                  inquiry.id,
                  e.target.value as "NEW" | "CONTACTED" | "CONFIRMED" | "ARCHIVED"
                )
              }
              aria-label={`Status for ${inquiry.referenceCode}`}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold focus:outline-none ${
                STATUS_BADGE_MAP[inquiry.status] ?? STATUS_BADGE_MAP.NEW
              }`}
            >
              <option value="NEW">NEW</option>
              <option value="CONTACTED">CONTACTED</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close inquiry details"
              className="rounded-full border border-white/20 p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Detail Content */}
        <div className="flex-1 space-y-6 overflow-y-auto bg-[#FAF9F6] p-6">
          {/* 1. Guest & Booking Summary */}
          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <span className="text-[10.5px] font-bold tracking-[0.16em] text-[#8F6327] uppercase">
                Guest Contact Details
              </span>
              <div className="mt-3 space-y-2.5 text-xs text-slate-700">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Full Name</span>
                  <span className="font-semibold text-slate-900">
                    {inquiry.fullName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Email</span>
                  <a
                    href={`mailto:${inquiry.email}`}
                    className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {inquiry.email}
                  </a>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Phone</span>
                  {inquiry.phone ? (
                    <a
                      href={`tel:${inquiry.phone}`}
                      className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:text-blue-700"
                    >
                      <Phone className="h-3.5 w-3.5 text-emerald-600" />
                      {inquiry.phone}
                    </a>
                  ) : (
                    <span className="text-slate-400">Not provided</span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Travel Window</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                    <Calendar className="h-3.5 w-3.5 text-amber-600" />
                    {inquiry.travelDate || "Flexible"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Guests / Seats</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                    <Users className="h-3.5 w-3.5 text-indigo-600" />
                    {inquiry.guestsCount}
                  </span>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <span className="text-[10.5px] font-bold tracking-[0.16em] text-[#8F6327] uppercase">
                Reservation &amp; Payment Breakdown
              </span>
              <div className="mt-3 space-y-2.5 text-xs text-slate-700">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Budget / Tier</span>
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                    <ReceiptIndianRupee className="h-3.5 w-3.5" />
                    {inquiry.budgetTier}
                  </span>
                </div>
                {parsedNotes.depositLine && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Hold Summary</span>
                    <span className="font-semibold text-slate-900">
                      {parsedNotes.depositLine}
                    </span>
                  </div>
                )}
                {parsedNotes.upiRef && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">UPI Transaction Ref</span>
                    <span className="rounded bg-amber-50 px-2 py-0.5 font-mono font-bold text-amber-900">
                      {parsedNotes.upiRef}
                    </span>
                  </div>
                )}
                {(parsedNotes.plan || inquiry.pricingSnapshot?.selectedPlan) && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Selected Plan</span>
                    <span className="font-semibold capitalize text-indigo-700">
                      {inquiry.pricingSnapshot?.selectedPlan || parsedNotes.plan}
                    </span>
                  </div>
                )}
                {parsedNotes.city && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Departure City</span>
                    <span className="font-semibold text-slate-900">
                      {parsedNotes.city}
                    </span>
                  </div>
                )}
                {inquiry.travelStyle && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Travel Style</span>
                    <span className="font-semibold text-slate-900">
                      {inquiry.travelStyle}
                    </span>
                  </div>
                )}
              </div>

              {inquiry.pricingSnapshot && (
                <div className="mt-4 rounded-xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-white to-amber-50/40 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2 border-b border-emerald-100 pb-2">
                    <span className="font-bold tracking-wider text-[#1E3250] uppercase text-[10px]">
                      {inquiry.pricingSnapshot.isLockedSnapshot
                        ? "Saved Price Snapshot (At Submission)"
                        : "Calculated Price (Legacy Request)"}
                    </span>
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                      {inquiry.pricingSnapshot.commissionAppliedLabel}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-white p-2 ring-1 ring-slate-200/80">
                      <span className="block text-[10px] text-slate-500">
                        Base Price
                      </span>
                      <span className="mt-0.5 block font-bold text-slate-800 tabular-nums">
                        ₹
                        {inquiry.pricingSnapshot.basePricePerGuest.toLocaleString(
                          "en-IN"
                        )}
                      </span>
                    </div>
                    <div className="rounded-lg bg-amber-50/70 p-2 ring-1 ring-amber-200/80">
                      <span className="block text-[10px] text-amber-800">
                        Commission
                      </span>
                      <span className="mt-0.5 block font-bold text-amber-900 tabular-nums">
                        +₹
                        {inquiry.pricingSnapshot.commissionAmount.toLocaleString(
                          "en-IN"
                        )}
                      </span>
                    </div>
                    <div className="rounded-lg bg-emerald-600 p-2 text-white shadow-2xs">
                      <span className="block text-[10px] text-emerald-100">
                        Final Price
                      </span>
                      <span className="mt-0.5 block font-bold tabular-nums">
                        ₹
                        {inquiry.pricingSnapshot.commissionPricePerGuest.toLocaleString(
                          "en-IN"
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* 1b. Saved Travellers, Optional Add-ons & Quoted Cost Summary */}
          {inquiry.bookingSummary && (
            <section className="rounded-2xl border border-[#E5DEC9] bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10.5px] font-bold tracking-[0.16em] text-[#8F6327] uppercase">
                    Saved Travellers, Add-ons &amp; Quoted Cost
                  </span>
                  <h4 className="font-editorial text-lg font-semibold text-[#1E3250]">
                    {inquiry.bookingSummary.planName} ·{" "}
                    {formatTravellerSummaryLine(inquiry.bookingSummary)}
                  </h4>
                </div>
                <div className="text-right">
                  <span className="font-editorial block text-2xl font-bold text-[#1E3250] tabular-nums">
                    ₹
                    {inquiry.bookingSummary.totalPackageCost.toLocaleString(
                      "en-IN"
                    )}
                  </span>
                  <span className="block text-[11px] text-slate-600">
                    ₹
                    {(
                      inquiry.bookingSummary.perAdultPrice +
                      inquiry.bookingSummary.flightAddOnPerPax
                    ).toLocaleString("en-IN")}{" "}
                    per adult ·{" "}
                    <strong className="font-bold text-slate-800">
                      {inquiry.bookingSummary.flightsIncluded
                        ? "Flights included"
                        : "Flights not included"}
                    </strong>
                  </span>
                  <span className="block text-[10.5px] font-medium text-slate-500">
                    {inquiry.bookingSummary.taxNote}
                  </span>
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-[#EAE5DC] bg-[#FAF9F6] p-3.5 text-xs">
                  <span className="mb-2 block text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
                    Travellers
                  </span>
                  <div className="space-y-1.5 text-slate-700">
                    <div className="flex justify-between">
                      <span>Adults (Min {inquiry.bookingSummary.minPax})</span>
                      <span className="font-bold text-slate-900">
                        {inquiry.bookingSummary.adults}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>
                        Child with bed ({inquiry.bookingSummary.childWbLabel})
                      </span>
                      <span className="font-bold text-slate-900">
                        {inquiry.bookingSummary.childWb}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>
                        Child no bed ({inquiry.bookingSummary.childWobLabel})
                      </span>
                      <span className="font-bold text-slate-900">
                        {inquiry.bookingSummary.childWob}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Infants (Up to 2 yrs)</span>
                      <span className="font-bold text-slate-900">
                        {inquiry.bookingSummary.infants}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#EAE5DC] bg-[#FAF9F6] p-3.5 text-xs">
                  <span className="mb-2 block text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
                    Optional Add-ons (
                    {inquiry.bookingSummary.availableAddonsCount})
                  </span>
                  {inquiry.bookingSummary.selectedAddons.length > 0 ? (
                    <ul className="space-y-1.5 text-slate-700">
                      {inquiry.bookingSummary.selectedAddons.map((addon) => (
                        <li
                          key={addon.code}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="font-medium text-slate-800">
                            {addon.title}
                          </span>
                          <span className="shrink-0 font-semibold text-[#1E3250] tabular-nums">
                            +₹{addon.pricePerPerson.toLocaleString("en-IN")}/pax
                            (₹{addon.totalCost.toLocaleString("en-IN")})
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-slate-500">
                      No optional add-ons selected.
                    </p>
                  )}

                  {(inquiry.bookingSummary.totalFlightTransferCost > 0 ||
                    inquiry.bookingSummary.totalCabCost > 0) && (
                    <div className="mt-2.5 border-t border-[#EAE5DC] pt-2 text-[11px] text-slate-700">
                      {inquiry.bookingSummary.totalFlightTransferCost > 0 && (
                        <div className="flex justify-between">
                          <span>
                            Connecting Flight (
                            {inquiry.bookingSummary.departureCity})
                          </span>
                          <span className="font-semibold">
                            ₹
                            {inquiry.bookingSummary.totalFlightTransferCost.toLocaleString(
                              "en-IN"
                            )}
                          </span>
                        </div>
                      )}
                      {inquiry.bookingSummary.totalCabCost > 0 && (
                        <div className="flex justify-between">
                          <span>
                            Connecting Cab (
                            {inquiry.bookingSummary.cabVehicle === "xl"
                              ? "XL"
                              : "Sedan"}{" "}
                            × {inquiry.bookingSummary.numCabs})
                          </span>
                          <span className="font-semibold">
                            ₹
                            {inquiry.bookingSummary.totalCabCost.toLocaleString(
                              "en-IN"
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* 2. Full Submitted Description / Notes */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h4 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-800 uppercase">
              <FileText className="h-4 w-4 text-indigo-600" />
              Request Description &amp; Guest Notes
            </h4>
            <p className="mt-2.5 whitespace-pre-line rounded-xl border border-slate-100 bg-[#FAF9F6] p-3.5 text-xs leading-relaxed text-slate-700">
              {inquiry.notes?.trim() || "No extra notes provided by guest."}
            </p>
          </section>

          {/* 3. Related Package Full Details (Works even if Hidden or Removed from Front!) */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div>
                <span className="text-[10.5px] font-bold tracking-[0.16em] text-[#8F6327] uppercase">
                  Related Package Details
                </span>
                <h4 className="font-editorial text-lg font-semibold text-[#1E3250]">
                  {pkg?.title ||
                    inquiry.destinationSlug ||
                    "Custom Destination Request"}
                </h4>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {pkg?.status === "LIVE" && (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    Live on Storefront
                  </span>
                )}
                {pkg?.status === "HIDDEN_FROM_FRONT" && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      pkg.visibilityReason === "removed_from_live"
                        ? "border-rose-200 bg-rose-50 text-rose-700"
                        : "border-amber-300 bg-amber-50 text-amber-800"
                    }`}
                  >
                    {pkg.visibilityReason === "removed_from_live" ? (
                      <>
                        <AlertTriangle className="h-3 w-3" />
                        Removed from Live (Hidden from Front)
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3 w-3" />
                        Hidden from Front (Saved in Catalog)
                      </>
                    )}
                  </span>
                )}
                {pkg?.status === "REMOVED" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                    <AlertTriangle className="h-3 w-3" />
                    Package Removed (Showing Snapshot)
                  </span>
                )}
                {pkg?.slug &&
                  pkg.status !== "REMOVED" &&
                  pkg.visibilityReason !== "removed_from_live" && (
                  <Link
                    href={`/journeys/${pkg.slug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#1E3250] px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-[#15243B]"
                  >
                    <span>Preview Package</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
              </div>
            </div>

            {pkg ? (
              <div className="space-y-5 p-5">
                {/* Summary Row */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  {pkg.heroImage && (
                    <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:w-44">
                      <Image
                        src={pkg.heroImage}
                        alt={pkg.title}
                        fill
                        className="object-cover"
                        sizes="176px"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-2">
                    {pkg.subtitle && (
                      <p className="text-xs font-medium text-slate-600">
                        {pkg.subtitle}
                      </p>
                    )}
                    {pkg.overview && (
                      <p className="text-xs leading-relaxed text-slate-600">
                        {pkg.overview}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-teal-800">
                        <Globe2 className="h-3 w-3" />
                        {pkg.destinationName}
                      </span>
                      {pkg.routeLabel && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-violet-700">
                          <MapPin className="h-3 w-3" />
                          {pkg.routeLabel}
                        </span>
                      )}
                      {pkg.durationDays && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-800">
                          <Clock className="h-3 w-3" />
                          {pkg.durationDays - 1}N / {pkg.durationDays}D
                        </span>
                      )}
                      {pkg.pricePerGuest != null && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700">
                          Base ₹{pkg.pricePerGuest.toLocaleString("en-IN")}
                        </span>
                      )}
                      {pkg.hotelTier && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-slate-700">
                          <Building2 className="h-3 w-3" />
                          {pkg.hotelTier}
                        </span>
                      )}
                      {pkg.flightInfo && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-700">
                          <Plane className="h-3 w-3" />
                          {pkg.flightInfo}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Highlights / Inclusions / Exclusions */}
                {(pkg.inclusions.length > 0 || pkg.exclusions.length > 0) && (
                  <div className="grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
                    {pkg.inclusions.length > 0 && (
                      <div>
                        <h5 className="text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
                          Inclusions ({pkg.inclusions.length})
                        </h5>
                        <ul className="mt-2 space-y-1 text-xs text-slate-700">
                          {pkg.inclusions.map((inc, i) => (
                            <li key={`${inc}-${i}`} className="flex gap-1.5">
                              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <span>{inc}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {pkg.exclusions.length > 0 && (
                      <div>
                        <h5 className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                          Exclusions ({pkg.exclusions.length})
                        </h5>
                        <ul className="mt-2 space-y-1 text-xs text-slate-600">
                          {pkg.exclusions.map((exc, i) => (
                            <li key={`${exc}-${i}`} className="flex gap-1.5">
                              <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                              <span>{exc}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Day-by-Day Itinerary */}
                {pkg.itineraryDays.length > 0 && (
                  <div className="border-t border-slate-100 pt-4">
                    <h5 className="text-[11px] font-bold tracking-wider text-[#1E3250] uppercase">
                      Day-by-Day Itinerary ({pkg.itineraryDays.length} Days)
                    </h5>
                    <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                      {pkg.itineraryDays.map((dayItem) => (
                        <div
                          key={dayItem.day}
                          className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-3 text-xs"
                        >
                          <div className="flex items-center gap-2 font-semibold text-slate-900">
                            <span className="rounded bg-[#1E3250] px-1.5 py-0.5 text-[10px] text-[#F3D9AD]">
                              Day {dayItem.day}
                            </span>
                            <span className="truncate">{dayItem.title}</span>
                          </div>
                          {dayItem.activities.length > 0 && (
                            <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-slate-600">
                              {dayItem.activities.join(" · ")}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Payment & Cancellation Policy */}
                {pkg.paymentCancellation && (
                  <div className="grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
                    <div>
                      <h5 className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#1E3250] uppercase">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#8F6327]" />
                        Payment Policy
                      </h5>
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                        {pkg.paymentCancellation.paymentTerms.map((t) => (
                          <li key={t}>• {t}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h5 className="text-[11px] font-bold tracking-wider text-[#1E3250] uppercase">
                        Cancellation Policy
                      </h5>
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                        {pkg.paymentCancellation.cancellationPolicy.map((c) => (
                          <li key={c}>• {c}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2 p-5 text-xs text-slate-600">
                <p>
                  This request was submitted as a bespoke inquiry without a
                  linked fixed-departure package snapshot.
                </p>
                <div className="flex flex-wrap gap-2 pt-1 font-semibold">
                  {inquiry.destinationSlug && (
                    <span className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-800">
                      Destination: {inquiry.destinationSlug}
                    </span>
                  )}
                  {inquiry.durationDays && (
                    <span className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-800">
                      Requested Duration: {inquiry.durationDays} Days
                    </span>
                  )}
                  {inquiry.travelDate && (
                    <span className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-800">
                      Window: {inquiry.travelDate}
                    </span>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
