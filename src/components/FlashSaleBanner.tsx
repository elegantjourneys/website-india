"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};
import { ArrowRight, Clock, Zap } from "lucide-react";
import {
  evaluateFlashSaleStatus,
  type FlashSaleDTO,
} from "@/lib/flash-sale";

function splitRemainingTime(targetMs: number, nowMs: number) {
  const diff = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  const seconds = diff % 60;
  return {
    days,
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0"),
  };
}

export function FlashSaleBanner({
  flashSale,
  onExploreClick,
}: {
  flashSale: FlashSaleDTO;
  onExploreClick?: () => void;
}) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const evalState = evaluateFlashSaleStatus(flashSale, nowMs);
  if (!evalState.isActiveNow && !evalState.isUpcomingTeaser) {
    return null;
  }

  const targetMs = evalState.isActiveNow
    ? evalState.activeEndsAtMs
    : evalState.nextStartsAtMs;
  const countdown = targetMs ? splitRemainingTime(targetMs, nowMs) : null;

  const mainDiscountHero =
    flashSale.discountType === "FLAT"
      ? `₹${Math.max(0, Math.round(flashSale.discountValue)).toLocaleString("en-IN")}`
      : `${
          Number.isInteger(Number(flashSale.discountValue))
            ? flashSale.discountValue
            : Number(flashSale.discountValue).toFixed(1)
        }%`;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
      <div className="group relative overflow-hidden rounded-3xl border-2 border-[#E2B96F]/65 bg-[#101C30] text-white shadow-[0_24px_60px_-14px_rgba(217,43,75,0.38)]">
        {/* Animated Background Banner Image */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={flashSale.bannerImage || "/images/flash-sale-banner.jpg"}
          alt={flashSale.title}
          className="flash-kenburns absolute inset-0 h-full w-full object-cover opacity-55"
        />

        {/* Deep Luxury Gradient Overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1526]/95 via-[#18213D]/82 to-[#2B1020]/75"
        />

        {/* Animated Shimmer Sweep */}
        <div
          aria-hidden="true"
          className="flash-shimmer-bar pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-200/15 to-transparent"
        />

        <div className="relative z-10 flex flex-col items-center justify-between gap-6 p-6 text-center sm:p-8 lg:flex-row lg:items-center lg:px-10 lg:py-9 lg:text-left">
          {/* Left: Prominent Animated Round Discount Badge + Editorial Copy */}
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center lg:max-w-2xl">
            {/* Animated Round Circle Discount Badge */}
            <div className="flash-seal-bob relative flex h-32 w-32 shrink-0 items-center justify-center sm:h-36 sm:w-36">
              {/* Outer Glowing Pulse Ring */}
              <div
                aria-hidden="true"
                className="absolute inset-0 animate-ping rounded-full bg-amber-400/25 [animation-duration:2.6s]"
              />
              {/* Soft Radial Aura */}
              <div
                aria-hidden="true"
                className="absolute -inset-1 rounded-full bg-gradient-to-tr from-rose-500/60 via-amber-400/60 to-rose-500/60 blur-lg"
              />
              {/* Main Round Crimson-Gold Circle */}
              <div className="relative z-10 flex h-full w-full flex-col items-center justify-center rounded-full border-2 border-[#FEF08A] bg-gradient-to-br from-[#E11D48] via-[#B91C1C] to-[#58081B] px-3 text-center ring-4 ring-amber-400/40 shadow-[0_14px_34px_rgba(225,29,72,0.5)]">
                <span className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-0.5 text-[9px] font-extrabold tracking-[0.2em] text-amber-200 uppercase">
                  <Zap className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
                  {flashSale.discountType === "FLAT" ? "FLAT" : "SAVE"}
                </span>
                <span
                  className={`mt-1 font-black leading-none tracking-tight text-white drop-shadow-[0_3px_8px_rgba(0,0,0,0.45)] ${
                    flashSale.discountType === "FLAT"
                      ? "text-2xl sm:text-3xl"
                      : "text-3xl sm:text-4xl"
                  }`}
                >
                  {mainDiscountHero}
                </span>
                <span className="mt-1 inline-block rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B] px-3 py-0.5 text-[10px] font-black tracking-[0.22em] text-[#450A0A] uppercase shadow-sm">
                  OFF
                </span>
              </div>
            </div>

            {/* Editorial Copy */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11px] font-extrabold tracking-[0.18em] uppercase shadow-lg ${
                    evalState.isActiveNow
                      ? "animate-pulse border border-rose-300/60 bg-gradient-to-r from-rose-600 via-amber-500 to-rose-600 text-white shadow-[0_0_22px_rgba(244,63,94,0.55)]"
                      : "animate-pulse border border-amber-200/70 bg-gradient-to-r from-amber-500 via-orange-500 to-fuchsia-600 text-white shadow-[0_0_22px_rgba(245,158,11,0.5)]"
                  }`}
                >
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-85" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-200" />
                  </span>
                  <Zap className="h-3.5 w-3.5 fill-current" />
                  {evalState.isActiveNow
                    ? `${flashSale.badgeText} · LIVE NOW`
                    : `${flashSale.badgeText} · UPCOMING`}
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/60 bg-gradient-to-r from-teal-500 via-cyan-600 to-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-[0_0_18px_rgba(6,182,212,0.4)] transition duration-300 hover:scale-[1.03]">
                  <Clock className="h-3.5 w-3.5 animate-pulse text-amber-200" />
                  {evalState.scheduleSummary}
                </span>
              </div>

              <h2 className="flash-gradient-text font-editorial text-2xl font-bold leading-tight drop-shadow-[0_2px_10px_rgba(245,158,11,0.28)] sm:text-4xl">
                {flashSale.title}
              </h2>

              {flashSale.subtitle && (
                <p className="text-sm leading-relaxed text-slate-200 sm:text-[15px]">
                  {flashSale.subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Right: Prominent Live Countdown Timer + CTA */}
          <div className="flex shrink-0 flex-col items-center gap-4 lg:items-end">
            {countdown && (
              <div className="rounded-2xl border-2 border-[#E2B96F]/60 bg-[#08101E]/85 px-5 py-3.5 shadow-[0_0_28px_rgba(226,185,111,0.22)] backdrop-blur-md">
                <div className="mb-2 flex items-center justify-center gap-2 lg:justify-start">
                  <span
                    className={`h-2 w-2 animate-ping rounded-full ${
                      evalState.isActiveNow
                        ? "bg-rose-400"
                        : "bg-amber-300"
                    }`}
                  />
                  <span className="text-[11px] font-extrabold tracking-[0.22em] text-[#FDE68A] uppercase">
                    {evalState.isActiveNow ? "Deal Ends In" : "Sale Starts In"}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-white tabular-nums">
                  {countdown.days > 0 && (
                    <>
                      <div className="flex min-w-[56px] flex-col items-center rounded-xl border border-[#E2B96F]/40 bg-gradient-to-b from-[#1E3250] to-[#0B1526] px-2.5 py-2 shadow-inner">
                        <span
                          className="text-2xl font-black leading-none text-amber-300 sm:text-3xl"
                          suppressHydrationWarning
                        >
                          {mounted ? `${countdown.days}d` : "--"}
                        </span>
                        <span className="mt-1 text-[9px] font-bold tracking-wider text-slate-300">
                          DAYS
                        </span>
                      </div>
                      <span className="text-xl font-black text-[#E2B96F]">:</span>
                    </>
                  )}
                  {[
                    { val: countdown.hours, unit: "HRS" },
                    { val: countdown.minutes, unit: "MIN" },
                    { val: countdown.seconds, unit: "SEC" },
                  ].map((seg, i) => (
                    <div key={seg.unit} className="flex items-center gap-2">
                      {i > 0 && (
                        <span className="animate-pulse text-xl font-black text-[#E2B96F]">
                          :
                        </span>
                      )}
                      <div className="flex min-w-[58px] flex-col items-center rounded-xl border border-[#E2B96F]/40 bg-gradient-to-b from-[#1E3250] to-[#0B1526] px-2.5 py-2 shadow-inner sm:min-w-[64px]">
                        <span
                          className="text-2xl font-black leading-none text-white sm:text-3xl"
                          suppressHydrationWarning
                        >
                          {mounted ? seg.val : "--"}
                        </span>
                        <span className="mt-1 text-[9px] font-bold tracking-widest text-amber-200/90">
                          {seg.unit}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onExploreClick}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#FDE047] via-[#E2B96F] to-[#D1A35D] px-7 py-3.5 text-xs font-extrabold tracking-[0.16em] text-[#0B1526] uppercase shadow-lg transition duration-300 hover:scale-[1.03] hover:brightness-105"
            >
              <span>
                {evalState.isActiveNow
                  ? "Claim Flash Deals"
                  : "Preview Eligible Trips"}
              </span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
