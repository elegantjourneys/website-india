"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  Lock,
  Mail,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { EmailOtpField } from "@/components/EmailOtpField";
import {
  validateEmailAddress,
  validateFullName,
  validatePhoneNumber,
} from "@/lib/form-validation";
import {
  calculateBookingQuote,
  formatTravellerSummaryLine,
  TAX_APPLICABLE_NOTE,
} from "@/lib/package-pricing";
import type { PackageDTO } from "@/lib/queries";

const HOLD_AMOUNT_PER_SEAT = 1000;
const MERCHANT_UPI_ID = "mselegantjourneys.eazypay@icici";

function formatDateOption(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatPlanLabel(code?: string): string | null {
  if (!code) return null;
  const normalized = code.trim().toLowerCase();
  if (normalized === "combo") return "Trusted Combo";
  if (normalized === "saver") return "Trusted Saver";
  if (normalized === "comfort" || normalized === "popular") {
    return "Trusted Popular";
  }
  if (normalized === "premium") return "Trusted Premium";
  return code;
}

export function HoldSeatsClient({
  packages,
  initialPackageSlug,
  initialDate,
  initialSeats,
  initialCity,
  initialPlan,
  initialAdults,
  initialChildWb,
  initialChildWob,
  initialInfants,
  initialAddons,
  initialTransfer,
}: {
  packages: PackageDTO[];
  initialPackageSlug?: string;
  initialDate?: string;
  initialSeats?: number;
  initialCity?: string;
  initialPlan?: string;
  initialAdults?: number;
  initialChildWb?: number;
  initialChildWob?: number;
  initialInfants?: number;
  initialAddons?: string[];
  initialTransfer?: string;
}) {
  const matchedPkg =
    packages.find(
      (p) =>
        p.slug === initialPackageSlug || p.externalId === initialPackageSlug
    ) ?? packages[0];

  const [selectedSlug, setSelectedSlug] = useState<string>(
    matchedPkg?.slug ?? ""
  );

  const activePkg =
    packages.find((p) => p.slug === selectedSlug) ?? matchedPkg;

  const openDates = (activePkg?.detailData?.departureDates ?? []).filter(
    (d) => d.status !== "closed" && d.seatsLeft > 0
  );

  const [selectedDate, setSelectedDate] = useState<string>(
    initialDate && openDates.some((d) => d.date === initialDate)
      ? initialDate
      : openDates[0]?.date ?? ""
  );

  const initMinPax = Math.max(1, activePkg?.detailData?.minPax ?? 2);
  const initSolo =
    initMinPax === 1 ||
    /solo\s*travel/i.test(
      `${activePkg?.slug ?? ""} ${activePkg?.title ?? ""} ${activePkg?.groupType ?? ""}`
    );

  const [seats, setSeats] = useState<number>(
    Math.min(4, Math.max(1, initialSeats ?? 1))
  );
  const [adults, setAdults] = useState<number>(
    initialAdults != null && initialAdults > 0
      ? initialAdults
      : initSolo
      ? 1
      : Math.max(initMinPax, Math.min(4, Math.max(1, initialSeats ?? initMinPax)))
  );
  const [childWb, setChildWb] = useState<number>(initialChildWb ?? 0);
  const [childWob, setChildWob] = useState<number>(initialChildWob ?? 0);
  const [infants, setInfants] = useState<number>(initialInfants ?? 0);
  const [selectedAddons, setSelectedAddons] = useState<string[]>(
    initialAddons ?? []
  );

  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState<{
    fullName?: boolean;
    mobile?: boolean;
    email?: boolean;
  }>({});
  const [otpVerifiedToken, setOtpVerifiedToken] = useState<string | null>(null);
  const [upiRef, setUpiRef] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);

  const activeMinPax = Math.max(1, activePkg?.detailData?.minPax ?? 2);
  const isSoloPackage =
    activeMinPax === 1 ||
    /solo\s*travel/i.test(
      `${activePkg?.slug ?? ""} ${activePkg?.title ?? ""} ${activePkg?.groupType ?? ""}`
    );
  const paidAddons = (activePkg?.detailData?.addons ?? []).filter(
    (a) => a.pricePerPerson > 0
  );
  const quote = activePkg
    ? calculateBookingQuote({
        detail: activePkg.detailData,
        fallbackPricePerGuest: activePkg.pricePerGuest,
        fallbackPlanTier: activePkg.planTier,
        exCities: activePkg.exCities,
        selectedPlanCode: initialPlan,
        selectedDate,
        selectedCityLabel: initialCity,
        transferParam: initialTransfer,
        adultsInput: adults,
        childWbInput: isSoloPackage ? 0 : childWb,
        childWobInput: isSoloPackage ? 0 : childWob,
        infantsInput: isSoloPackage ? 0 : infants,
        selectedAddonCodes: selectedAddons,
        flashSale: activePkg.flashSale ?? null,
        packageSlug: activePkg.slug,
      })
    : null;

  const totalAmount = seats * HOLD_AMOUNT_PER_SEAT;
  const planDisplay = quote?.planName || formatPlanLabel(initialPlan);
  const backHref = activePkg
    ? initialPlan
      ? `/journeys/${activePkg.slug}?plan=${encodeURIComponent(initialPlan)}`
      : `/journeys/${activePkg.slug}`
    : "/";

  function handlePackageChange(nextSlug: string) {
    setSelectedSlug(nextSlug);
    const nextPkg = packages.find((p) => p.slug === nextSlug);
    const nextOpen = (nextPkg?.detailData?.departureDates ?? []).filter(
      (d) => d.status !== "closed" && d.seatsLeft > 0
    );
    setSelectedDate(nextOpen[0]?.date ?? "");
    setSelectedAddons([]);
    const nextMin = Math.max(1, nextPkg?.detailData?.minPax ?? 2);
    setAdults((prev) => Math.max(nextMin, prev));
  }

  function toggleAddon(code: string) {
    setSelectedAddons((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  async function handleCopyUpi() {
    try {
      await navigator.clipboard.writeText(MERCHANT_UPI_ID);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Clipboard blocked in headless/non-secure context
    }
  }

  const nameError = touched.fullName ? validateFullName(fullName) : null;
  const mobileError = touched.mobile ? validatePhoneNumber(mobile) : null;
  const emailError = touched.email ? validateEmailAddress(email) : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setTouched({ fullName: true, mobile: true, email: true });

    if (!activePkg) {
      setErrorMsg("Please select a package.");
      return;
    }
    const nameErr = validateFullName(fullName);
    if (nameErr) {
      setErrorMsg(nameErr);
      return;
    }
    const mobileErr = validatePhoneNumber(mobile);
    if (mobileErr) {
      setErrorMsg(mobileErr);
      return;
    }
    const emailErr = validateEmailAddress(email);
    if (emailErr) {
      setErrorMsg(emailErr);
      return;
    }
    if (!otpVerifiedToken) {
      setErrorMsg(
        "Please verify your email address using the OTP code before confirming."
      );
      return;
    }
    if (!upiRef.trim()) {
      setErrorMsg("Please enter your UPI transaction / reference number.");
      return;
    }
    if (!agreed) {
      setErrorMsg(
        "Please accept the 24-hour seat hold terms before submitting."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: mobile.trim(),
          packageSlug: activePkg.slug,
          destinationSlug: activePkg.destination.slug,
          selectedPlan: quote?.planCode ?? initialPlan ?? undefined,
          selectedCity: quote?.departureCity ?? initialCity ?? undefined,
          transferMode: quote
            ? quote.transferMode === "cab"
              ? `cab-${quote.cabVehicle ?? "sedan"}`
              : quote.transferMode
            : initialTransfer || undefined,
          travellers: {
            adults,
            childWb: isSoloPackage ? 0 : childWb,
            childWob: isSoloPackage ? 0 : childWob,
            infants: isSoloPackage ? 0 : infants,
          },
          selectedAddonCodes: selectedAddons,
          travelDate: selectedDate || activePkg.travelWindow || "TBD",
          durationDays: activePkg.durationDays,
          guestsCount: seats,
          budgetTier: "24h Seat Hold · ₹1,000/seat",
          travelStyle: "Seat Hold Request",
          notes: `24h Seat Hold: ${seats} seat(s) × ₹1,000 = ₹${totalAmount.toLocaleString(
            "en-IN"
          )} | UPI Ref: ${upiRef.trim()}${
            quote?.departureCity || initialCity
              ? ` | City: ${quote?.departureCity ?? initialCity}`
              : ""
          }${quote?.planCode || initialPlan ? ` | Plan: ${quote?.planCode ?? initialPlan}` : ""}${
            quote
              ? ` | Travellers: ${formatTravellerSummaryLine(quote)} | Quoted Total: ₹${quote.totalPackageCost.toLocaleString("en-IN")}`
              : ""
          }`,
          otpVerifiedToken,
          otpPurpose: "hold-seats",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Could not submit your seat hold request.");
        return;
      }
      setConfirmedRef(json.inquiry?.referenceCode ?? "EI-HOLD-CONFIRMED");
    } catch {
      setErrorMsg("Network error submitting your hold request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F5F0] pb-20">
      {/* Top Editorial Banner */}
      <section className="border-b border-[#E5DEC9] bg-gradient-to-b from-white via-[#FAF8F3] to-[#F4EFE4] py-8 sm:py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-[#8F6327] uppercase transition hover:text-[#1E3250]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to package
          </Link>

          <div className="mt-4 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DEC9] bg-white px-3 py-1 text-[10.5px] font-bold tracking-[0.18em] text-[#8F6327] uppercase shadow-2xs">
                <Clock className="h-3 w-3" />
                24-Hour Seat &amp; Price Lock
              </span>
              <h1 className="font-editorial mt-3 text-3xl font-semibold text-[#1E3250] sm:text-4xl">
                Hold seats for 24 hours
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
                Reserve up to 4 confirmed seats with a deposit of{" "}
                <strong className="text-[#1E3250]">₹1,000 per seat</strong> —
                100% adjusted toward your package booking within 24 hours.
              </p>
            </div>

            {/* Compact Step Strip */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {[
                { num: "01", label: "Journey & Seats" },
                { num: "02", label: "Guest Contact" },
                { num: "03", label: "Scan & Confirm UPI" },
              ].map((step) => (
                <div
                  key={step.num}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E5DEC9] bg-white px-3.5 py-1.5 text-[#1E3250] shadow-2xs"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1E3250] text-[10px] font-bold text-[#F5E6C8]">
                    {step.num}
                  </span>
                  <span>{step.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto mt-8 max-w-6xl px-4 sm:px-6 lg:px-8">
        {confirmedRef ? (
          <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-[0_20px_50px_-16px_rgba(30,50,80,0.14)] sm:p-10">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <span className="mt-5 inline-block text-[11px] font-bold tracking-[0.2em] text-emerald-700 uppercase">
              24-Hour Seat Hold Logged
            </span>
            <h2 className="font-editorial mt-2 text-3xl font-semibold text-[#1E3250]">
              Seat Hold Request Submitted
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-600">
              We will verify your UPI transaction (
              <span className="font-mono font-semibold text-slate-900">
                {upiRef}
              </span>
              ) and email the 24-hour hold confirmation for{" "}
              <strong>{seats}</strong> {seats === 1 ? "seat" : "seats"} on{" "}
              <strong>{activePkg?.title}</strong> to <strong>{email}</strong>.
            </p>

            <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-[#E7DEC9] bg-[#FAF8F4] p-5">
              <span className="block text-[10.5px] font-semibold tracking-[0.18em] text-slate-500 uppercase">
                Reference Code
              </span>
              <span className="font-editorial mt-1 block text-3xl font-semibold tracking-wide text-[#1E3250]">
                {confirmedRef}
              </span>
              <div className="mt-3 flex items-center justify-center gap-3 border-t border-[#E5DEC9] pt-3 text-xs text-slate-600">
                <span>{seats} Seat(s)</span>
                <span>·</span>
                <span className="font-semibold text-[#1E3250]">
                  ₹{totalAmount.toLocaleString("en-IN")} Paid
                </span>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href={backHref}
                className="rounded-full bg-[#1E3250] px-7 py-3 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-xs transition hover:bg-[#15243B]"
              >
                Return to Package
              </Link>
              <Link
                href="/"
                className="rounded-full border border-[#DED8CD] bg-white px-7 py-3 text-xs font-semibold tracking-[0.14em] text-[#1E3250] uppercase transition hover:border-[#B4833E]"
              >
                Browse All Journeys
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            {/* Left Column: Structured 3-Step Reservation Form */}
            <form onSubmit={handleSubmit} className="space-y-6 lg:col-span-7">
              {/* Step 01: Journey & Seat Allocation */}
              <div className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs sm:p-7">
                <div className="mb-5 flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                  <div>
                    <span className="text-[10.5px] font-bold tracking-[0.18em] text-[#8F6327] uppercase">
                      Step 01
                    </span>
                    <h2 className="font-editorial text-xl font-semibold text-[#1E3250]">
                      Journey &amp; Seat Selection
                    </h2>
                  </div>
                  {planDisplay && (
                    <span className="rounded-full border border-[#E7DEC9] bg-[#FAF6EE] px-3 py-1 text-[11px] font-semibold text-[#8F6327]">
                      {planDisplay}
                    </span>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="hold-package"
                      className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase"
                    >
                      Selected Package <span className="text-rose-500">*</span>
                    </label>
                    <select
                      id="hold-package"
                      value={selectedSlug}
                      onChange={(e) => handlePackageChange(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-4 py-3 text-sm font-medium text-[#1E3250] transition focus:border-[#B4833E] focus:bg-white focus:outline-none"
                    >
                      {packages.map((p) => (
                        <option key={p.id} value={p.slug}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="hold-date"
                        className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase"
                      >
                        <Calendar className="mr-1 inline h-3.5 w-3.5 text-[#8F6327]" />
                        Departure Date <span className="text-rose-500">*</span>
                      </label>
                      {openDates.length > 0 ? (
                        <select
                          id="hold-date"
                          value={selectedDate}
                          onChange={(e) => setSelectedDate(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-4 py-3 text-sm font-medium text-[#1E3250] transition focus:border-[#B4833E] focus:bg-white focus:outline-none"
                        >
                          {openDates.map((d) => (
                            <option key={d.date} value={d.date}>
                              {formatDateOption(d.date)} · {d.seatsLeft} seats left
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id="hold-date"
                          type="text"
                          value={selectedDate || activePkg?.travelWindow || ""}
                          onChange={(e) => setSelectedDate(e.target.value)}
                          placeholder="Select preferred date"
                          className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-4 py-3 text-sm text-[#1E3250] transition focus:border-[#B4833E] focus:bg-white focus:outline-none"
                        />
                      )}
                    </div>

                    <div>
                      <span className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase">
                        <Users className="mr-1 inline h-3.5 w-3.5 text-[#8F6327]" />
                        Number of Seats <span className="text-rose-500">*</span>
                      </span>
                      <div className="grid grid-cols-4 gap-2">
                        {[1, 2, 3, 4].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setSeats(n)}
                            aria-pressed={seats === n}
                            className={`rounded-xl border py-2.5 text-sm font-semibold transition ${
                              seats === n
                                ? "border-[#1E3250] bg-[#1E3250] text-white shadow-xs"
                                : "border-slate-200 bg-[#FAF9F6] text-slate-700 hover:border-[#B4833E]"
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Travellers Breakdown */}
                    <div className="rounded-xl border border-[#EAE5DC] bg-[#FAF8F4] p-4">
                      <span className="mb-2.5 block text-[11px] font-bold tracking-wider text-[#8F6327] uppercase">
                        Travellers Breakdown
                      </span>
                      <div className="space-y-2.5">
                        {[
                          {
                            label: "Adults",
                            sub: `Min ${activeMinPax}`,
                            val: adults,
                            min: activeMinPax,
                            set: setAdults,
                          },
                          ...(!isSoloPackage
                            ? [
                                {
                                  label: "Child with bed",
                                  sub:
                                    activePkg?.detailData?.childWbLabel ||
                                    "Up to 9 Years",
                                  val: childWb,
                                  min: 0,
                                  set: setChildWb,
                                },
                                {
                                  label: "Child no bed",
                                  sub:
                                    activePkg?.detailData?.childWobLabel ||
                                    "Up to 9 Years",
                                  val: childWob,
                                  min: 0,
                                  set: setChildWob,
                                },
                                {
                                  label: "Infants",
                                  sub: "Up to 2 yrs",
                                  val: infants,
                                  min: 0,
                                  set: setInfants,
                                },
                              ]
                            : []),
                        ].map((row) => (
                          <div
                            key={row.label}
                            className="flex items-center justify-between text-xs"
                          >
                            <div>
                              <span className="font-semibold text-slate-800">
                                {row.label}
                              </span>
                              <span className="ml-1.5 text-[11px] text-slate-500">
                                ({row.sub})
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  row.set(Math.max(row.min, row.val - 1))
                                }
                                aria-label={`Decrease ${row.label}`}
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-5 text-center font-semibold text-slate-900">
                                {row.val}
                              </span>
                              <button
                                type="button"
                                onClick={() => row.set(row.val + 1)}
                                aria-label={`Increase ${row.label}`}
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Optional Add-ons */}
                    {paidAddons.length > 0 && (
                      <div className="rounded-xl border border-[#EAE5DC] bg-[#FAF8F4] p-4">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-[11px] font-bold tracking-wider text-[#8F6327] uppercase">
                            Optional Add-ons ({paidAddons.length})
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {selectedAddons.length} selected
                          </span>
                        </div>
                        <div className="space-y-2">
                          {paidAddons.map((addon) => {
                            const checked = selectedAddons.includes(addon.code);
                            return (
                              <label
                                key={addon.code}
                                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition ${
                                  checked
                                    ? "border-[#1E3250] bg-white font-semibold text-[#1E3250]"
                                    : "border-slate-200 bg-white/70 text-slate-700"
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleAddon(addon.code)}
                                    className="accent-[#1E3250]"
                                  />
                                  {addon.title}
                                </span>
                                <span className="shrink-0 font-semibold text-[#1E3250]">
                                  +₹{addon.pricePerPerson.toLocaleString("en-IN")}/pax
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Step 02: Traveller Details */}
              <div className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs sm:p-7">
                <div className="mb-5 border-b border-slate-100 pb-3.5">
                  <span className="text-[10.5px] font-bold tracking-[0.18em] text-[#8F6327] uppercase">
                    Step 02
                  </span>
                  <h2 className="font-editorial text-xl font-semibold text-[#1E3250]">
                    Lead Traveller Contact
                  </h2>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="hold-name"
                      className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase"
                    >
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="hold-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      onBlur={() =>
                        setTouched((prev) => ({ ...prev, fullName: true }))
                      }
                      placeholder="e.g. Aarav Sharma"
                      className={`w-full rounded-xl border bg-[#FAF9F6] px-4 py-3 text-sm text-[#1E3250] transition focus:bg-white focus:outline-none ${
                        nameError
                          ? "border-rose-400 focus:border-rose-500"
                          : "border-slate-200 focus:border-[#B4833E]"
                      }`}
                    />
                    {nameError && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        {nameError}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="hold-mobile"
                      className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase"
                    >
                      Mobile Number (10 digits){" "}
                      <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="hold-mobile"
                      type="tel"
                      inputMode="numeric"
                      required
                      minLength={10}
                      maxLength={10}
                      value={mobile}
                      onChange={(e) =>
                        setMobile(e.target.value.replace(/\D/g, ""))
                      }
                      onBlur={() =>
                        setTouched((prev) => ({ ...prev, mobile: true }))
                      }
                      placeholder="e.g. 9876543210"
                      className={`w-full rounded-xl border bg-[#FAF9F6] px-4 py-3 text-sm text-[#1E3250] transition focus:bg-white focus:outline-none ${
                        mobileError
                          ? "border-rose-400 focus:border-rose-500"
                          : "border-slate-200 focus:border-[#B4833E]"
                      }`}
                    />
                    {mobileError && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        {mobileError}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4">
                  <EmailOtpField
                    id="hold-email"
                    email={email}
                    onEmailChange={(val) => {
                      setEmail(val);
                      if (touched.email) {
                        setTouched((prev) => ({ ...prev, email: true }));
                      }
                    }}
                    fullName={fullName}
                    purpose="hold-seats"
                    verifiedToken={otpVerifiedToken}
                    onVerifiedChange={setOtpVerifiedToken}
                    variant="gold"
                    helperText="Your 24-hour hold confirmation dossier is sent to this verified email."
                  />
                  {emailError && (
                    <p className="mt-1 text-[11px] font-medium text-rose-600">
                      {emailError}
                    </p>
                  )}
                </div>
              </div>

              {/* Step 03: Scan & Pay UPI */}
              <div className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs sm:p-7">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                  <div>
                    <span className="text-[10.5px] font-bold tracking-[0.18em] text-[#8F6327] uppercase">
                      Step 03
                    </span>
                    <h2 className="font-editorial text-xl font-semibold text-[#1E3250]">
                      Scan &amp; Pay Deposit via UPI
                    </h2>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10.5px] font-semibold text-slate-500 uppercase">
                      Total Payable
                    </span>
                    <span className="font-editorial text-2xl font-bold text-[#1E3250] tabular-nums">
                      ₹{totalAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <div className="space-y-4 rounded-2xl border border-[#E7DEC9] bg-[#FAF8F4] p-5 md:p-6">
                  <div className="flex flex-col items-center gap-6 md:flex-row md:items-center">
                    <div className="w-64 shrink-0 overflow-hidden rounded-2xl border border-[#DED8CD] bg-white p-2.5 shadow-sm sm:w-72">
                      <Image
                        src="/images/upi-qr.jpg"
                        alt="ICICI Bank UPI QR Code for M/S. ELEGANT JOURNEYS"
                        width={541}
                        height={800}
                        priority
                        className="h-auto w-full rounded-xl object-contain"
                      />
                    </div>

                    <div className="w-full min-w-0 flex-1 space-y-3 text-xs text-slate-600">
                      <div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                          <Lock className="h-3 w-3" />
                          Verified ICICI Merchant QR
                        </span>
                        <p className="mt-2.5 leading-relaxed">
                          Scan this QR with any UPI app and pay strictly{" "}
                          <strong className="text-[#1E3250]">
                            ₹{totalAmount.toLocaleString("en-IN")}
                          </strong>{" "}
                          for {seats} {seats === 1 ? "seat" : "seats"} to{" "}
                          <strong className="text-[#1E3250]">
                            M/S.ELEGANT JOURNEYS
                          </strong>
                          .
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-[10.5px] font-medium text-slate-500">
                        {["Google Pay", "PhonePe", "Paytm", "BHIM", "CRED"].map(
                          (app) => (
                            <span
                              key={app}
                              className="rounded-md border border-[#E6E0D5] bg-white px-2.5 py-1"
                            >
                              {app}
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Full-width Official UPI ID Bar */}
                  <div
                    id="official-upi-box"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DED8CD] bg-white px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Official UPI ID
                      </span>
                      <span className="mt-0.5 block break-all font-mono text-xs font-semibold text-[#1E3250] sm:text-sm">
                        {MERCHANT_UPI_ID}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E5DEC9] bg-[#FAF6EE] px-3.5 py-2 text-xs font-semibold text-[#8F6327] transition hover:border-[#B4833E] hover:text-[#1E3250]"
                    >
                      {copiedUpi ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy UPI ID
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* UTR Reference Number */}
                <div className="mt-5">
                  <label
                    htmlFor="hold-utr"
                    className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-700 uppercase"
                  >
                    UPI Transaction / UTR Reference Number{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="hold-utr"
                    type="text"
                    required
                    value={upiRef}
                    onChange={(e) => setUpiRef(e.target.value)}
                    placeholder="Enter your 12-digit UPI reference / UTR number"
                    className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-4 py-3 font-mono text-sm text-[#1E3250] transition focus:border-[#B4833E] focus:bg-white focus:outline-none"
                  />
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Visible in your UPI payment receipt immediately after completing transfer.
                  </p>
                </div>

                {/* Terms Agreement */}
                <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E6E0D5] bg-[#FAF8F4] p-3.5 text-xs leading-relaxed text-slate-700">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 accent-[#1E3250]"
                  />
                  <span>
                    I understand that my 24-hour hold starts once payment is verified
                    and that ₹1,000 per seat is adjusted on final booking, or
                    non-refundable if not completed within 24 hours.
                  </span>
                </label>

                {errorMsg && (
                  <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                    <Info className="h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#1E3250] px-6 py-4 text-xs font-semibold tracking-[0.16em] text-white uppercase shadow-md transition hover:bg-[#15243B] disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4 text-[#E2B96F]" />
                  {submitting
                    ? "Submitting Hold Request..."
                    : `Confirm Seat Hold · ₹${totalAmount.toLocaleString("en-IN")}`}
                </button>
              </div>
            </form>

            {/* Right Sticky Summary Column */}
            <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
              {activePkg && (
                <div className="overflow-hidden rounded-2xl border border-[#E5DEC9] bg-white shadow-xs">
                  <div className="relative aspect-[16/9] bg-slate-100">
                    <Image
                      src={activePkg.heroImage}
                      alt={activePkg.title}
                      fill
                      className="object-cover"
                      sizes="(max-width: 1024px) 100vw, 420px"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120]/80 via-[#0B1120]/15 to-transparent" />
                    <div className="absolute right-4 bottom-3.5 left-4 text-white">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#1E3250] uppercase">
                        <MapPin className="h-3 w-3 text-[#8F6327]" />
                        {activePkg.destination.name}
                      </span>
                      <h3 className="font-editorial mt-1.5 text-xl font-semibold leading-snug">
                        {activePkg.title}
                      </h3>
                    </div>
                  </div>

                  <div className="space-y-4 p-5">
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-xl border border-[#EAE5DC] bg-[#FAF8F4] p-3">
                        <span className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                          Departure Date
                        </span>
                        <span className="mt-0.5 block font-semibold text-[#1E3250]">
                          {selectedDate
                            ? formatDateOption(selectedDate)
                            : activePkg.travelWindow}
                        </span>
                      </div>
                      <div className="rounded-xl border border-[#EAE5DC] bg-[#FAF8F4] p-3">
                        <span className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                          Selected Tier
                        </span>
                        <span className="mt-0.5 block truncate font-semibold text-[#1E3250]">
                          {planDisplay || activePkg.planTier}
                        </span>
                      </div>
                      {initialCity && (
                        <div className="col-span-2 rounded-xl border border-[#EAE5DC] bg-[#FAF8F4] p-3">
                          <span className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                            Departure City
                          </span>
                          <span className="mt-0.5 block font-semibold text-[#1E3250]">
                            {initialCity}
                          </span>
                        </div>
                      )}
                    </div>

                    {quote && (
                      <div className="space-y-2.5 rounded-xl border border-[#E7DEC9] bg-[#FAF6EE] p-3.5 text-xs">
                        <div className="space-y-1 text-[11px] text-slate-600">
                          <div className="flex justify-between">
                            <span>Adults (Min {quote.minPax})</span>
                            <span className="font-semibold text-slate-900">
                              {quote.adults}
                            </span>
                          </div>
                          {!isSoloPackage && (
                            <>
                              <div className="flex justify-between">
                                <span>
                                  Child with bed ({quote.childWbLabel})
                                </span>
                                <span className="font-semibold text-slate-900">
                                  {quote.childWb}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>
                                  Child no bed ({quote.childWobLabel})
                                </span>
                                <span className="font-semibold text-slate-900">
                                  {quote.childWob}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Infants (Up to 2 yrs)</span>
                                <span className="font-semibold text-slate-900">
                                  {quote.infants}
                                </span>
                              </div>
                            </>
                          )}
                          {quote.selectedAddons.length > 0 && (
                            <div className="flex justify-between gap-2 border-t border-[#E7DEC9]/70 pt-1">
                              <span>
                                Add-ons ({quote.selectedAddons.length})
                              </span>
                              <span className="text-right font-semibold text-slate-900">
                                {quote.selectedAddons
                                  .map((a) => a.title)
                                  .join(", ")}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="border-t border-[#E7DEC9] pt-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-medium text-slate-700">
                              {quote.planName} ·{" "}
                              {formatTravellerSummaryLine(quote)}
                            </span>
                            <span className="font-editorial text-2xl font-bold text-[#1E3250] tabular-nums">
                              ₹{quote.totalPackageCost.toLocaleString("en-IN")}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-600">
                            ₹
                            {(
                              quote.perAdultPrice + quote.flightAddOnPerPax
                            ).toLocaleString("en-IN")}{" "}
                            per adult ·{" "}
                            <strong className="font-bold text-slate-800">
                              {quote.flightsIncluded
                                ? "Flights included"
                                : "Flights not included"}
                            </strong>
                          </p>
                          <p className="mt-1 text-[11px] font-medium text-slate-600">
                            {TAX_APPLICABLE_NOTE}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2 border-t border-slate-100 pt-4 text-xs">
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Hold Deposit per Seat</span>
                        <span className="font-semibold text-[#1E3250] tabular-nums">
                          ₹{HOLD_AMOUNT_PER_SEAT.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Seats to Reserve</span>
                        <span className="font-semibold text-[#1E3250]">
                          {seats} {seats === 1 ? "Seat" : "Seats"}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between border-t border-dashed border-[#DED8CD] pt-3">
                        <span className="text-sm font-bold text-[#1E3250]">
                          Due Now
                        </span>
                        <span className="font-editorial text-3xl font-bold text-[#1E3250] tabular-nums">
                          ₹{totalAmount.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-[11.5px] font-medium text-emerald-800">
                      <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>
                        100% adjusted toward your total package fare within 24 hours.
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Concierge & Merchant Trust Card */}
              <div className="rounded-2xl border border-[#E5DEC9] bg-white p-5 shadow-xs">
                <h3 className="font-editorial text-lg font-semibold text-[#1E3250]">
                  Booking Protection &amp; Help
                </h3>
                <ul className="mt-3.5 space-y-2.5 text-xs text-slate-600">
                  <li className="flex items-start gap-2.5">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#8F6327]" />
                    <span>
                      Locks your selected departure date &amp; fare for a full{" "}
                      <strong className="text-[#1E3250]">24 hours</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#8F6327]" />
                    <span>
                      Paid directly to verified ICICI merchant account{" "}
                      <strong className="text-[#1E3250]">
                        M/S.ELEGANT JOURNEYS
                      </strong>
                      .
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8F6327]" />
                    <span>
                      Instant concierge verification &amp; dossier reference ID.
                    </span>
                  </li>
                </ul>

                <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3.5 text-xs font-medium text-[#1E3250]">
                  <a
                    href="mailto:sales@elegantjourneys.in"
                    className="inline-flex items-center gap-1.5 transition hover:text-[#8F6327]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#8F6327]" />
                    sales@elegantjourneys.in
                  </a>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
