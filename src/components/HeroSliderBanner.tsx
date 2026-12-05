"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";

interface BannerSlide {
  image: string;
  region: string;
  title: string;
  accent: string;
  subtitle: string;
  href: string;
}

const SLIDES: BannerSlide[] = [
  {
    image: "/images/hero-udaipur.jpg",
    region: "Udaipur & Mewar · India",
    title: "Timeless Palaces &",
    accent: "Lakefront Sanctuaries",
    subtitle:
      "Private twilight cruises, heritage suites, and guaranteed luxury itineraries curated around your pace.",
    href: "/?country=Rajasthan",
  },
  {
    image: "/images/dest-thailand.jpg",
    region: "Phuket & Krabi · Thailand",
    title: "Secluded Island Villas &",
    accent: "Andaman Horizons",
    subtitle:
      "Handpicked oceanfront pool sanctuaries paired with private longtail charters across limestone bays.",
    href: "/?country=Thailand",
  },
  {
    image: "/images/dest-japan.jpg",
    region: "Kyoto & Hakone · Japan",
    title: "Quiet Cedar Ryokans &",
    accent: "Artisan Heritage",
    subtitle:
      "Private Zen garden mornings, Michelin kaiseki counters, and alpine onsen retreats.",
    href: "/?country=Japan",
  },
  {
    image: "/images/dest-bali.jpg",
    region: "Ubud & Uluwatu · Bali",
    title: "Misty Jungle Pavilions &",
    accent: "Coastal Stillness",
    subtitle:
      "Suspended infinity villas above emerald rice valleys and tranquil ocean cliff retreats.",
    href: "/?country=Bali",
  },
  {
    image: "/images/dest-srilanka.jpg",
    region: "Hatton & Galle · Sri Lanka",
    title: "Misty Tea Estates &",
    accent: "Colonial Ramparts",
    subtitle:
      "Restored 1920s planter bungalows, highland seaplanes, and private Yala leopard safaris.",
    href: "/?country=Sri%20Lanka",
  },
];

export function HeroSliderBanner({
  onExploreClick,
}: {
  onExploreClick?: () => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [isPaused]);

  const current = SLIDES[activeIndex];

  function prevSlide() {
    setActiveIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  }

  function nextSlide() {
    setActiveIndex((prev) => (prev + 1) % SLIDES.length);
  }

  return (
    <div
      className="relative h-[430px] w-full overflow-hidden bg-slate-100 sm:h-[490px] lg:h-[520px]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Background Sliding Images */}
      {SLIDES.map((slide, index) => {
        const isActive = index === activeIndex;
        return (
          <div
            key={slide.image}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              isActive ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            <Image
              src={slide.image}
              alt={`${slide.title} ${slide.accent}`}
              fill
              priority={index === 0}
              className={`object-cover object-center brightness-110 contrast-[1.02] transition-transform duration-[6000ms] ease-out ${
                isActive ? "scale-105" : "scale-100"
              }`}
              sizes="100vw"
            />
          </div>
        );
      })}

      {/* Light Left-Only Scrim so Photo Stays Bright */}
      <div className="absolute inset-0 bg-gradient-to-r from-slate-900/45 via-slate-900/15 to-transparent" />

      {/* Foreground Content */}
      <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-center px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl rounded-3xl border border-white/80 bg-white/92 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#EEF2F7] px-3.5 py-1 text-[11px] font-semibold tracking-[0.16em] text-[#1E3250] uppercase">
            <Sparkles className="h-3 w-3 text-[#B4833E]" />
            {current.region}
          </span>

          <h2 className="font-editorial mt-3 text-3xl font-semibold leading-[1.08] tracking-tight text-[#111827] sm:text-5xl">
            {current.title}{" "}
            <span className="block font-medium italic text-[#8F6327]">
              {current.accent}
            </span>
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            {current.subtitle}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {onExploreClick ? (
              <button
                type="button"
                onClick={onExploreClick}
                className="inline-flex items-center gap-2 rounded-full bg-[#1E3250] px-6 py-3 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-sm transition hover:bg-[#15243B]"
              >
                Explore Departures
                <ArrowRight className="h-3.5 w-3.5 text-[#E2B96F]" />
              </button>
            ) : null}

            <Link
              href={current.href}
              className="inline-flex items-center gap-2 rounded-full border border-[#1E3250]/25 bg-white px-6 py-3 text-xs font-semibold tracking-[0.14em] text-[#1E3250] uppercase transition hover:border-[#1E3250] hover:bg-[#EEF2F7]"
            >
              View Destination
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom Slide Controls */}
      <div className="absolute right-0 bottom-5 left-0 z-20 mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 shadow-sm backdrop-blur-sm">
          {SLIDES.map((slide, idx) => (
            <button
              key={slide.region}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Go to slide ${idx + 1}: ${slide.region}`}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === activeIndex
                  ? "w-7 bg-[#1E3250]"
                  : "w-2 bg-slate-300 hover:bg-slate-400"
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={prevSlide}
            aria-label="Previous slide"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-sm backdrop-blur-sm transition hover:bg-blue-600 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={nextSlide}
            aria-label="Next slide"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-sm backdrop-blur-sm transition hover:bg-blue-600 hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
