"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Star,
} from "lucide-react";
import type { ReviewDTO } from "@/lib/queries";

function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.)\s+/i, "")
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  return cleaned || "EJ";
}

export function GuestChroniclesSlider({ reviews }: { reviews: ReviewDTO[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isDesktop, setIsDesktop] = useState(true);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const syncViewport = () => setIsDesktop(mq.matches);
    syncViewport();
    mq.addEventListener("change", syncViewport);
    return () => mq.removeEventListener("change", syncViewport);
  }, []);

  const visibleSlides = isDesktop ? 2 : 1;
  const maxIndex = Math.max(0, reviews.length - visibleSlides);
  const safeIndex = Math.min(activeIndex, maxIndex);

  useEffect(() => {
    if (isPaused || maxIndex <= 0) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
    }, 6000);
    return () => clearInterval(timer);
  }, [isPaused, maxIndex]);

  function handlePrev() {
    setActiveIndex((prev) => (prev <= 0 ? maxIndex : prev - 1));
  }

  function handleNext() {
    setActiveIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
  }

  const stepPercent = isDesktop ? 50 : 100;

  return (
    <section
      id="guest-chronicles"
      aria-label="Guest Chronicles"
      className="border-t border-slate-200/80 bg-white py-20 sm:py-24"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Editorial Header + Controls */}
        <div className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2.5 text-[11px] font-semibold tracking-[0.22em] text-[#8F6327] uppercase">
              <span className="h-px w-6 bg-[#B4833E]" />
              Guest Chronicles
            </span>
            <h2 className="font-editorial mt-2.5 text-3xl font-semibold leading-tight text-[#1E3250] sm:text-4xl lg:text-[2.65rem]">
              Reflections From Recent Voyages
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 lg:justify-end">
            <div className="flex items-center gap-2">
              <div className="flex gap-0.5">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star
                    key={idx}
                    className="h-3.5 w-3.5 fill-[#C79344] text-[#C79344]"
                  />
                ))}
              </div>
              <span className="font-semibold text-[#1E3250]">4.9 / 5.0</span>
              <span className="text-slate-400">·</span>
              <span>Verified Departures</span>
            </div>

            {maxIndex > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous guest chronicle"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#1E3250] shadow-2xs transition hover:border-[#B4833E] hover:bg-[#FAF6EE]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next guest chronicle"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#1E3250] shadow-2xs transition hover:border-[#B4833E] hover:bg-[#FAF6EE]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Slider Track */}
        <div className="-mx-2 mt-10 overflow-hidden md:-mx-3">
          <div
            data-testid="chronicles-track"
            className="flex items-stretch transition-transform duration-500 ease-out"
            style={{
              transform: `translateX(-${safeIndex * stepPercent}%)`,
            }}
          >
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="w-full shrink-0 px-2 md:w-1/2 md:px-3"
              >
                <blockquote className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-[#FAF9F6] p-7 transition hover:border-[#B4833E]/60 hover:bg-white hover:shadow-sm sm:p-8">
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star
                            key={idx}
                            className="h-3.5 w-3.5 fill-[#C79344] text-[#C79344]"
                          />
                        ))}
                      </div>
                      {rev.verified && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verified Traveler
                        </span>
                      )}
                    </div>

                    <div className="mt-4 flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="font-editorial -mt-1 text-4xl leading-none font-semibold text-[#D6B47A] select-none"
                      >
                        &ldquo;
                      </span>
                      <h3 className="font-editorial text-xl font-semibold leading-snug text-[#1E3250] sm:text-2xl">
                        {rev.title}
                      </h3>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      {rev.quote}
                    </p>
                  </div>

                  <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E7DEC9]/80 pt-5">
                    <div className="flex items-center gap-3">
                      <div
                        aria-hidden="true"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1E3250] font-editorial text-xs font-semibold tracking-wider text-[#F5E6C8]"
                      >
                        {getInitials(rev.guestName)}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#1E3250]">
                          {rev.guestName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {rev.guestLocation} · {rev.travelMonth}
                        </p>
                      </div>
                    </div>

                    {rev.packageTitle && (
                      <span className="text-[11px] font-semibold text-[#8F6327]">
                        {rev.packageTitle}
                      </span>
                    )}
                  </footer>
                </blockquote>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Pagination Dots & CTA */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {Array.from({ length: maxIndex + 1 }).map((_, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Go to chronicle slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    isActive
                      ? "w-7 bg-[#1E3250]"
                      : "w-2 bg-slate-300 hover:bg-[#B4833E]"
                  }`}
                />
              );
            })}
            <span className="ml-2 text-xs font-medium text-slate-500 tabular-nums">
              {String(safeIndex + 1).padStart(2, "0")} /{" "}
              {String(maxIndex + 1).padStart(2, "0")}
            </span>
          </div>

          <Link
            href="/inquire"
            className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.14em] text-[#1E3250] uppercase transition hover:text-[#8F6327]"
          >
            Plan Your Journey
            <ArrowRight className="h-3.5 w-3.5 text-[#B4833E]" />
          </Link>
        </div>
      </div>
    </section>
  );
}
