"use client";

import { useEffect, useRef, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Compass,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { EmailOtpField } from "@/components/EmailOtpField";
import type { DestinationDTO, PackageDTO } from "@/lib/queries";

interface InquiryFormProps {
  destinations: DestinationDTO[];
  packages: PackageDTO[];
  initialPackageSlug?: string;
  initialDestinationSlug?: string;
}

interface LookupResult {
  referenceCode: string;
  fullName: string;
  destinationSlug: string | null;
  travelDate: string | null;
  durationDays: number | null;
  guestsCount: number;
  budgetTier: string;
  travelStyle: string | null;
  status: string;
  createdAt: string;
  package: { title: string; slug: string } | null;
}

const BUDGET_TIERS = [
  "₹30,000 – ₹75,000 per guest",
  "₹75,000 – ₹1,50,000 per guest",
  "₹1,50,000 – ₹2,50,000 per guest",
  "₹2,50,000+ Grand Luxury Private",
];

const TRAVEL_STYLES = [
  "Heritage & Palaces",
  "Wellness & Backwaters",
  "Himalayan Retreats",
  "Wildlife & Safari",
  "Culinary & Cultural Immersion",
];

export function InquiryForm({
  destinations,
  packages,
  initialPackageSlug = "",
  initialDestinationSlug = "",
}: InquiryFormProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [otpVerifiedToken, setOtpVerifiedToken] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [packageSlug, setPackageSlug] = useState(initialPackageSlug);
  const [destinationSlug, setDestinationSlug] = useState(initialDestinationSlug);
  const [travelDate, setTravelDate] = useState("");
  const travelDateInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (travelDateInputRef.current) {
      travelDateInputRef.current.min = new Date().toISOString().slice(0, 10);
    }
  }, []);
  const [durationDays, setDurationDays] = useState("9");
  const [guestsCount, setGuestsCount] = useState("2");
  const [budgetTier, setBudgetTier] = useState(BUDGET_TIERS[1]);
  const [travelStyle, setTravelStyle] = useState(TRAVEL_STYLES[0]);
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [createdRef, setCreatedRef] = useState<{
    referenceCode: string;
    fullName: string;
    email: string;
  } | null>(null);

  // Reference tracker state
  const [lookupCode, setLookupCode] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [lookupData, setLookupData] = useState<LookupResult | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");

    if (!otpVerifiedToken) {
      setSubmitError(
        "Please verify your email address using the OTP code before submitting."
      );
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone: phone || null,
          packageSlug: packageSlug || null,
          destinationSlug: destinationSlug || null,
          travelDate: travelDate || null,
          durationDays: durationDays ? Number(durationDays) : null,
          guestsCount: Number(guestsCount) || 2,
          budgetTier,
          travelStyle,
          notes: notes || null,
          otpVerifiedToken,
          otpPurpose: "inquire",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error ?? "Unable to submit request.");
        return;
      }

      setCreatedRef(data.inquiry);
      setLookupCode(data.inquiry.referenceCode);
    } catch {
      setSubmitError("Network error while sending your concierge brief.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    setLookupLoading(true);
    setLookupError("");
    setLookupData(null);

    try {
      const res = await fetch(
        `/api/inquiries?ref=${encodeURIComponent(lookupCode.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error ?? "Could not find that reference code.");
        return;
      }
      setLookupData(data.inquiry);
    } catch {
      setLookupError("Unable to check request right now.");
    } finally {
      setLookupLoading(false);
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      {/* Left: Bespoke Brief Form */}
      <div className="lg:col-span-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          {createdRef ? (
            <div className="py-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#C5A059] bg-[#0B1B34] text-[#D6B87C]">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <p className="mt-5 text-xs font-semibold tracking-[0.2em] text-[#9C7936] uppercase">
                Concierge Dossier Created
              </p>
              <h2 className="font-editorial mt-2 text-3xl font-semibold text-[#0B1B34] sm:text-4xl">
                Thank you, {createdRef.fullName}
              </h2>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-600">
                Your bespoke journey brief has been saved with our concierge
                team. A senior travel specialist will prepare an initial
                itinerary and availability check for{" "}
                <span className="font-medium text-[#0B1B34]">
                  {createdRef.email}
                </span>{" "}
                within 24 hours.
              </p>

              <div className="mx-auto mt-7 max-w-sm rounded-2xl border border-[#C5A059]/50 bg-[#FAF9F6] p-5">
                <span className="block text-[11px] font-semibold tracking-[0.18em] text-slate-500 uppercase">
                  Reference Number
                </span>
                <span className="font-editorial mt-1 block text-3xl font-semibold tracking-wide text-[#0B1B34]">
                  {createdRef.referenceCode}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCreatedRef(null);
                  setNotes("");
                  setOtpVerifiedToken(null);
                }}
                className="mt-8 rounded-full border border-[#0B1B34]/20 px-6 py-2.5 text-xs font-semibold tracking-wider text-[#0B1B34] uppercase transition hover:border-[#0B1B34]"
              >
                Submit Another Brief
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <span className="text-[11px] font-semibold tracking-[0.2em] text-[#9C7936] uppercase">
                  Step 01 · Guest Details
                </span>
                <h2 className="font-editorial mt-1 text-3xl font-semibold text-[#0B1B34]">
                  Design Your Private Itinerary
                </h2>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B1B34] focus:border-[#C5A059] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase">
                    Phone / WhatsApp (Optional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B1B34] focus:border-[#C5A059] focus:outline-none"
                  />
                </div>
              </div>

              <EmailOtpField
                id="inquire-email"
                email={email}
                onEmailChange={setEmail}
                fullName={fullName}
                purpose="inquire"
                verifiedToken={otpVerifiedToken}
                onVerifiedChange={setOtpVerifiedToken}
                variant="concierge"
                helperText="We verify your email via OTP and send your concierge dossier confirmation here."
              />

              <div>
                <label
                  htmlFor="inquiry-travel-date"
                  className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase"
                >
                  Preferred Travel Window
                </label>
                <div className="relative">
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Open calendar"
                    onClick={() => travelDateInputRef.current?.showPicker?.()}
                    className="absolute top-3.5 left-3.5 text-[#9C7936] hover:text-[#0B1B34]"
                  >
                    <Calendar className="h-4 w-4" />
                  </button>
                  <input
                    ref={travelDateInputRef}
                    id="inquiry-travel-date"
                    type="date"
                    value={travelDate}
                    onChange={(e) => setTravelDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-4 pl-10 text-sm text-[#0B1B34] focus:border-[#C5A059] focus:outline-none"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-6">
                <span className="text-[11px] font-semibold tracking-[0.2em] text-[#9C7936] uppercase">
                  Step 02 · Journey Preferences
                </span>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase">
                    Signature Journey Inspiration
                  </label>
                  <select
                    value={packageSlug}
                    onChange={(e) => setPackageSlug(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B1B34] focus:border-[#C5A059] focus:outline-none"
                  >
                    <option value="">Custom Multi-Region Route</option>
                    {packages.map((pkg) => (
                      <option key={pkg.slug} value={pkg.slug}>
                        {pkg.title} ({pkg.durationDays}D)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase">
                    Primary Region
                  </label>
                  <select
                    value={destinationSlug}
                    onChange={(e) => setDestinationSlug(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B1B34] focus:border-[#C5A059] focus:outline-none"
                  >
                    <option value="">Recommend Based on Season</option>
                    {destinations.map((dest) => (
                      <option key={dest.slug} value={dest.slug}>
                        {dest.name} ({dest.region})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase">
                    Guests
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B1B34] focus:border-[#C5A059] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase">
                    Ideal Days
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={45}
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B1B34] focus:border-[#C5A059] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase">
                    Travel Style
                  </label>
                  <select
                    value={travelStyle}
                    onChange={(e) => setTravelStyle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B1B34] focus:border-[#C5A059] focus:outline-none"
                  >
                    {TRAVEL_STYLES.map((style) => (
                      <option key={style} value={style}>
                        {style}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase">
                  Estimated Investment Tier *
                </label>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {BUDGET_TIERS.map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setBudgetTier(tier)}
                      className={`rounded-xl border px-4 py-3 text-left text-xs font-semibold transition ${
                        budgetTier === tier
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300"
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase">
                  Special Occasions, Suite Preferences &amp; Pace
                </label>
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share anniversary milestones, architectural interests, dietary notes, or preferred hotel collections..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B1B34] focus:border-[#C5A059] focus:outline-none"
                />
              </div>

              {submitError && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-blue-600 px-8 py-4 text-xs font-semibold tracking-[0.18em] text-white uppercase shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving Concierge Brief...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Request Bespoke Proposal
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Right: Concierge Assurance + Reference Lookup */}
      <div className="space-y-6 lg:col-span-4">
        <div className="rounded-3xl border border-blue-100 bg-blue-50/80 p-7 text-slate-900">
          <div className="flex items-center gap-2.5 text-blue-700">
            <ShieldCheck className="h-5 w-5" />
            <span className="text-xs font-semibold tracking-[0.18em] uppercase">
              Traveler Guarantee
            </span>
          </div>
          <h3 className="font-editorial mt-3 text-2xl font-semibold text-slate-900">
            Private White-Glove Curation
          </h3>
          <ul className="mt-5 space-y-3.5 text-sm text-slate-600">
            <li className="flex gap-2.5">
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <span>
                Dedicated senior specialist in Delhi, Mumbai &amp; Bengaluru
                assigned to your party.
              </span>
            </li>
            <li className="flex gap-2.5">
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <span>
                Transparent itemised pricing with zero hidden local surcharges.
              </span>
            </li>
            <li className="flex gap-2.5">
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <span>
                24/7 WhatsApp &amp; ground support throughout your entire stay.
              </span>
            </li>
          </ul>
        </div>

        {/* PostgreSQL Live Reference Tracker */}
        <div
          id="tracker"
          className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xs"
        >
          <span className="text-[11px] font-semibold tracking-[0.18em] text-blue-600 uppercase">
            Concierge Dossier
          </span>
          <h3 className="font-editorial mt-1 text-2xl font-semibold text-slate-900">
            Track Existing Request
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Enter your reference code (e.g.{" "}
            <span className="font-mono font-medium text-slate-900">
              EI-2026-4821
            </span>
            ) to check live proposal status.
          </p>

          <form onSubmit={handleLookup} className="mt-4 flex gap-2">
            <input
              type="text"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              placeholder="EI-2026-XXXX"
              aria-label="Concierge reference code"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 uppercase focus:border-blue-500 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-blue-700"
            >
              {lookupLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Check
            </button>
          </form>

          {lookupError && (
            <p className="mt-3 text-xs text-rose-700">{lookupError}</p>
          )}

          {lookupData && (
            <div className="mt-4 rounded-2xl border border-blue-200 bg-blue-50/50 p-4 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-slate-900">
                  {lookupData.referenceCode}
                </span>
                <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-white uppercase">
                  {lookupData.status}
                </span>
              </div>
              <p className="mt-2 font-medium text-slate-900">
                Guest: {lookupData.fullName}
              </p>
              {lookupData.package && (
                <p className="mt-1 text-slate-600">
                  Journey: {lookupData.package.title}
                </p>
              )}
              <p className="mt-1 text-slate-600">
                Party: {lookupData.guestsCount} guests · {lookupData.budgetTier}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
