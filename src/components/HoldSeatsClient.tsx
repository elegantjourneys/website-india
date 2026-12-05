"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  QrCode,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { PackageDTO } from "@/lib/queries";

const HOLD_AMOUNT_PER_SEAT = 1000;

function formatDateOption(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function HoldSeatsClient({
  packages,
  initialPackageSlug,
  initialDate,
  initialSeats,
  initialCity,
  initialPlan,
}: {
  packages: PackageDTO[];
  initialPackageSlug?: string;
  initialDate?: string;
  initialSeats?: number;
  initialCity?: string;
  initialPlan?: string;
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

  const [seats, setSeats] = useState<number>(
    Math.min(4, Math.max(1, initialSeats ?? 1))
  );
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [upiRef, setUpiRef] = useState("");
  const [agreed, setAgreed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);

  const totalAmount = seats * HOLD_AMOUNT_PER_SEAT;

  function handlePackageChange(nextSlug: string) {
    setSelectedSlug(nextSlug);
    const nextPkg = packages.find((p) => p.slug === nextSlug);
    const nextOpen = (nextPkg?.detailData?.departureDates ?? []).filter(
      (d) => d.status !== "closed" && d.seatsLeft > 0
    );
    setSelectedDate(nextOpen[0]?.date ?? "");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!activePkg) {
      setErrorMsg("Please select a package.");
      return;
    }
    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg("Please enter your full name.");
      return;
    }
    if (!/^\d{10}$/.test(mobile.trim())) {
      setErrorMsg("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!email.trim()) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (!upiRef.trim()) {
      setErrorMsg("Please enter your UPI transaction / reference number.");
      return;
    }
    if (!agreed) {
      setErrorMsg(
        "Please accept the 48-hour seat hold terms before submitting."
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
          travelDate: selectedDate || activePkg.travelWindow || "TBD",
          durationDays: activePkg.durationDays,
          guestsCount: seats,
          budgetTier: "48h Seat Hold · ₹1,000/seat",
          travelStyle: "Seat Hold Request",
          notes: `48h Seat Hold: ${seats} seat(s) × ₹1,000 = ₹${totalAmount.toLocaleString(
            "en-IN"
          )} | UPI Ref: ${upiRef.trim()}${
            initialCity ? ` | City: ${initialCity}` : ""
          }${initialPlan ? ` | Plan: ${initialPlan}` : ""}`,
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
    <div className="bg-[#F7F8FA] py-10 pb-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <Link
          href={activePkg ? `/journeys/${activePkg.slug}` : "/"}
          className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-[#8F6327] uppercase hover:text-[#1E3250]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to package
        </Link>

        <div className="mt-4 rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-[0_14px_40px_-14px_rgba(30,50,80,0.12)] sm:p-8">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#E7DEC9] bg-[#FAF6EE] text-[#8F6327]">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-editorial text-3xl font-semibold text-[#1E3250] sm:text-4xl">
                Hold seats for 48 hours
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Need some time to confirm your travel plans? Pay{" "}
                <strong className="text-slate-900">₹1,000 per seat</strong> and
                request a 48-hour hold on up to 4 seats. ₹1,000 is adjusted when
                you complete the booking during the hold period. Otherwise, the
                amount is non-refundable.
              </p>
            </div>
          </div>

          {confirmedRef ? (
            <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 font-editorial text-2xl font-semibold text-slate-900">
                Seat Hold Request Submitted
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Reference Code:{" "}
                <span className="font-mono font-bold text-slate-900">
                  {confirmedRef}
                </span>
              </p>
              <p className="mt-2 text-xs text-slate-600">
                We will verify your UPI transaction ({upiRef}) and email the
                48-hour hold confirmation for <strong>{seats}</strong>{" "}
                {seats === 1 ? "seat" : "seats"} on{" "}
                <strong>{activePkg?.title}</strong> to <strong>{email}</strong>.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  href={activePkg ? `/journeys/${activePkg.slug}` : "/"}
                  className="rounded-full bg-[#1E3250] px-6 py-2.5 text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-[#15243B]"
                >
                  Return to Package
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              {/* Package */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                  Package <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedSlug}
                  onChange={(e) => handlePackageChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-[#1E3250] focus:bg-white focus:outline-none"
                >
                  {packages.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Departure Date */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                  <Calendar className="mr-1 inline h-3.5 w-3.5 text-[#8F6327]" />
                  Departure date <span className="text-rose-500">*</span>
                </label>
                {openDates.length > 0 ? (
                  <select
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-[#1E3250] focus:bg-white focus:outline-none"
                  >
                    {openDates.map((d) => (
                      <option key={d.date} value={d.date}>
                        {formatDateOption(d.date)} · {d.seatsLeft} seats left
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={selectedDate || activePkg?.travelWindow || ""}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    placeholder="Select preferred date"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1E3250] focus:bg-white focus:outline-none"
                  />
                )}
              </div>

              {/* Seats */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                  <Users className="mr-1 inline h-3.5 w-3.5 text-[#8F6327]" />
                  Seats <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-4 gap-2.5">
                  {[1, 2, 3, 4].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSeats(n)}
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

              {/* Contact Fields */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                    Your name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1E3250] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                    Mobile number (10 digits){" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1E3250] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                  Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1E3250] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  We confirm the hold on this email.
                </p>
              </div>

              {/* Pay Total Box */}
              <div className="rounded-2xl border border-[#E7DEC9] bg-[#FAF6EE] p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="block text-xs font-semibold text-slate-700">
                      Pay total amount
                    </span>
                    <span className="text-[11px] text-slate-500">
                      ₹1,000 × {seats} {seats === 1 ? "seat" : "seats"}
                    </span>
                  </div>
                  <span className="font-editorial text-3xl font-semibold text-[#1E3250] tabular-nums">
                    ₹{totalAmount.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[#E7DEC9] bg-white p-4 sm:flex-row sm:items-center">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-[#DCE3EC] bg-[#EEF2F7] text-[#1E3250]">
                    <QrCode className="h-12 w-12" />
                  </div>
                  <div className="text-xs text-slate-600">
                    <p className="font-semibold text-slate-900">Scan and pay</p>
                    <p className="mt-1 leading-relaxed">
                      Please pay strictly{" "}
                      <strong>₹{totalAmount.toLocaleString("en-IN")}</strong>{" "}
                      (seat-holding deposit) via UPI to{" "}
                      <span className="font-mono font-semibold text-[#1E3250]">
                        holds@elegantjourneys
                      </span>{" "}
                      and enter the UPI reference number below.
                    </p>
                  </div>
                </div>
              </div>

              {/* UPI Reference */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                  UPI transaction / reference number{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={upiRef}
                  onChange={(e) => setUpiRef(e.target.value)}
                  placeholder="Enter your 12-digit UPI reference number"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1E3250] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  You&apos;ll find this in your payment app after payment.
                </p>
              </div>

              {/* Terms Checkbox */}
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 accent-[#1E3250]"
                />
                <span>
                  I understand that my hold starts only after payment is
                  verified and confirmed, and that ₹1,000 per seat is
                  non-refundable if I don&apos;t complete the booking within the
                  confirmed 48-hour hold period.
                </span>
              </label>

              {errorMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                  <Info className="h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#B4833E] px-6 py-3.5 text-xs font-semibold tracking-[0.16em] text-white uppercase shadow-sm transition hover:bg-[#96692C] disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                {submitting ? "Submitting Hold Request..." : "Submit Hold Request"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
