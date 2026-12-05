"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  MapPin,
  Play,
  Sparkles,
  Star,
  X,
} from "lucide-react";

export interface VideoTestimonialItem {
  id: string;
  guestName: string;
  initial: string;
  country: string;
  duration: string;
  snippet: string;
  posterUrl: string;
  videoUrl: string;
}

const TESTIMONIAL_VIDEOS: VideoTestimonialItem[] = [
  {
    id: "alex-olga",
    guestName: "Alex Olga J.",
    initial: "A",
    country: "USA",
    duration: "0:55",
    snippet:
      "A journey of a lifetime from the USA to the heart of iconic heritage sites, seamless private logistics, and gracious local hosts.",
    posterUrl: "/images/testimonials/alex-olga.png",
    videoUrl: "/videos/testimonials/alex-olga.mp4",
  },
  {
    id: "clay-juan",
    guestName: "Clay Y. Juan C.",
    initial: "C",
    country: "USA",
    duration: "0:45",
    snippet:
      "Every detail—from airport arrivals and heritage palaces to expert local guides—ran with remarkable warmth and precision.",
    posterUrl: "/images/testimonials/clay-juan.png",
    videoUrl: "/videos/testimonials/clay-juan.mp4",
  },
  {
    id: "doraliz-delis",
    guestName: "Doraliz Delis O.",
    initial: "D",
    country: "UAE & Puerto Rico",
    duration: "0:57",
    snippet:
      "An unforgettable curated voyage crafted around our comfort, culinary discoveries, and timeless architectural wonders.",
    posterUrl: "/images/testimonials/doraliz-delis.png",
    videoUrl: "/videos/testimonials/doraliz-delis.mp4",
  },
  {
    id: "evelyn-c",
    guestName: "Evelyn C.",
    initial: "E",
    country: "USA",
    duration: "1:34",
    snippet:
      "A beautifully organized and inspiring journey blending spiritual traditions, handpicked sanctuaries, and relaxed unhurried pacing.",
    posterUrl: "/images/testimonials/evelyn-c.png",
    videoUrl: "/videos/testimonials/evelyn-c.mp4",
  },
  {
    id: "gemma-vincent",
    guestName: "Gemma Vincent R.",
    initial: "G",
    country: "Australia",
    duration: "1:22",
    snippet:
      "Traveling from Australia, we felt genuinely looked after every single day with thoughtful concierge touches and memorable cultural access.",
    posterUrl: "/images/testimonials/gemma-vincent.png",
    videoUrl: "/videos/testimonials/gemma-vincent.mp4",
  },
];

export function VideoTestimonialsSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeVideo = TESTIMONIAL_VIDEOS[activeIndex] ?? TESTIMONIAL_VIDEOS[0];

  useEffect(() => {
    if (!modalOpen) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setModalOpen(false);
      } else if (e.key === "ArrowRight") {
        setActiveIndex((prev) => (prev + 1) % TESTIMONIAL_VIDEOS.length);
      } else if (e.key === "ArrowLeft") {
        setActiveIndex(
          (prev) =>
            (prev - 1 + TESTIMONIAL_VIDEOS.length) % TESTIMONIAL_VIDEOS.length
        );
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [modalOpen]);

  function openVideoAt(index: number) {
    setActiveIndex(index);
    setModalOpen(true);
  }

  function closeModal() {
    if (videoRef.current) {
      videoRef.current.pause();
    }
    setModalOpen(false);
  }

  return (
    <section
      id="video-testimonials"
      aria-label="Guest Video Testimonials"
      className="relative overflow-hidden border-t border-[#E5DEC9] bg-gradient-to-b from-[#FAF8F3] via-white to-[#F7F8FA] py-20 sm:py-24"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 left-10 h-72 w-72 rounded-full bg-[#B4833E]/[0.08] blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#E7DEC9] bg-white px-4 py-1.5 text-[11px] font-semibold tracking-[0.2em] text-[#8F6327] uppercase shadow-2xs">
              <Film className="h-3.5 w-3.5 text-[#B4833E]" />
              Guest Video Testimonials
            </span>
            <h2 className="font-editorial mt-3 text-4xl font-semibold text-[#1E3250] sm:text-5xl">
              Real Travelers,{" "}
              <span className="font-medium italic text-[#B4833E]">
                Unforgettable Journeys
              </span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Hear firsthand reflections from international guests who explored
              our signature escapes with private chauffeurs, vetted stays, and
              dedicated concierge care.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#E5DEC9] bg-white px-4 py-2 text-xs font-semibold text-[#1E3250] shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-[#B4833E]" />
              Showing {TESTIMONIAL_VIDEOS.length} Featured Stories
            </span>
            <Link
              href="/inquire"
              className="inline-flex items-center gap-2 rounded-full bg-[#1E3250] px-5 py-2.5 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-xs transition hover:bg-[#15243B]"
            >
              Plan Your Story
              <ArrowRight className="h-3.5 w-3.5 text-[#E2B96F]" />
            </Link>
          </div>
        </div>

        {/* 2-Column Cinema Stage: Featured Player + Playlist */}
        <div className="mt-10 grid gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Left: Featured Video Showcase */}
          <div className="flex flex-col overflow-hidden rounded-3xl border border-[#E5E0D5] bg-white shadow-[0_18px_45px_-16px_rgba(30,50,80,0.16)] lg:col-span-7">
            <div
              role="button"
              tabIndex={0}
              onClick={() => openVideoAt(activeIndex)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openVideoAt(activeIndex);
                }
              }}
              aria-label={`Play video testimonial from ${activeVideo.guestName}`}
              className="group relative aspect-video w-full cursor-pointer overflow-hidden bg-[#0B1C36]"
            >
              <Image
                src={activeVideo.posterUrl}
                alt={`${activeVideo.guestName} video testimonial`}
                fill
                className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                sizes="(max-width: 1024px) 100vw, 58vw"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#081427]/80 via-[#081427]/20 to-[#081427]/35" />

              {/* Top Overlay Badges */}
              <div className="pointer-events-none absolute top-4 right-4 left-4 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DEC9]/70 bg-white/95 px-3 py-1 text-[11px] font-bold tracking-wider text-[#1E3250] uppercase shadow-xs backdrop-blur-sm">
                  <Sparkles className="h-3 w-3 text-[#B4833E]" />
                  Featured Story · {String(activeIndex + 1).padStart(2, "0")} /{" "}
                  {String(TESTIMONIAL_VIDEOS.length).padStart(2, "0")}
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#08162C]/80 px-3 py-1 text-xs font-semibold text-white tabular-nums backdrop-blur-sm">
                  <Clock className="h-3 w-3 text-[#E2B96F]" />
                  {activeVideo.duration}
                </span>
              </div>

              {/* Center Play Button */}
              <span
                aria-hidden="true"
                className="absolute top-1/2 left-1/2 flex h-18 w-18 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white/90 bg-gradient-to-br from-[#DFB76C] to-[#B4833E] pl-1 text-[#1E3250] shadow-[0_0_0_10px_rgba(255,255,255,0.24),0_14px_30px_rgba(0,0,0,0.35)] transition duration-300 group-hover:scale-110 group-hover:shadow-[0_0_0_14px_rgba(255,255,255,0.32),0_18px_36px_rgba(0,0,0,0.45)]"
              >
                <Play className="h-7 w-7 fill-[#1E3250]" />
              </span>

              <div className="pointer-events-none absolute right-4 bottom-4 left-4 flex items-center justify-between text-xs text-white/90">
                <span className="rounded-full bg-black/45 px-3 py-1 font-medium backdrop-blur-xs">
                  Click to watch guest film
                </span>
              </div>
            </div>

            {/* Guest Caption Footer */}
            <div className="flex flex-1 flex-col justify-between gap-4 p-6">
              <div className="flex items-start gap-3.5">
                <div
                  aria-hidden="true"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#E7DEC9] bg-[#FAF6EE] font-editorial text-xl font-semibold text-[#1E3250]"
                >
                  {activeVideo.initial}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-editorial text-2xl font-semibold text-[#1E3250]">
                      {activeVideo.guestName}
                    </h3>
                    <div className="flex items-center gap-0.5" aria-label="5 out of 5 stars">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className="h-3.5 w-3.5 fill-[#C79344] text-[#C79344]"
                        />
                      ))}
                    </div>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-[#8F6327]">
                    <MapPin className="h-3.5 w-3.5" />
                    {activeVideo.country}
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    &ldquo;{activeVideo.snippet}&rdquo;
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => openVideoAt(activeIndex)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#B4833E] px-5 py-2.5 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-xs transition hover:bg-[#96692C]"
                >
                  <Play className="h-3.5 w-3.5 fill-white" />
                  Watch Video Story
                </button>
                <Link
                  href="/inquire"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#1E3250] uppercase transition hover:text-[#8F6327]"
                >
                  Customize a Similar Trip
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right: 5-Video Playlist Queue */}
          <div className="flex flex-col rounded-3xl border border-[#E5E0D5] bg-white p-4 shadow-sm sm:p-5 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2">
                <Film className="h-4 w-4 text-[#B4833E]" />
                <h3 className="font-editorial text-xl font-semibold text-[#1E3250]">
                  Guest Video Playlist
                </h3>
              </div>
              <span className="rounded-full border border-[#E7DEC9] bg-[#FAF6EE] px-2.5 py-0.5 text-xs font-bold text-[#8F6327] tabular-nums">
                {String(activeIndex + 1).padStart(2, "0")} /{" "}
                {String(TESTIMONIAL_VIDEOS.length).padStart(2, "0")}
              </span>
            </div>

            <div className="mt-3.5 flex-1 space-y-2.5">
              {TESTIMONIAL_VIDEOS.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openVideoAt(idx)}
                    className={`group flex w-full items-center gap-3.5 rounded-2xl border p-2.5 text-left transition ${
                      isActive
                        ? "border-[#1E3250] bg-[#FAF7F2] ring-1 ring-[#1E3250]/20"
                        : "border-slate-200/80 bg-white hover:border-[#B4833E] hover:bg-[#FAF9F6]"
                    }`}
                  >
                    <div className="relative h-18 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                      <Image
                        src={item.posterUrl}
                        alt={`${item.guestName} thumbnail`}
                        fill
                        className="object-cover transition duration-300 group-hover:scale-105"
                        sizes="112px"
                      />
                      <div className="absolute inset-0 bg-black/25 transition group-hover:bg-black/15" />
                      <span
                        aria-hidden="true"
                        className={`absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full shadow-sm transition ${
                          isActive
                            ? "bg-[#B4833E] text-white"
                            : "bg-white/90 text-[#1E3250] group-hover:bg-[#B4833E] group-hover:text-white"
                        }`}
                      >
                        <Play className="h-3 w-3 fill-current pl-0.5" />
                      </span>
                      <span className="absolute right-1.5 bottom-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                        {item.duration}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <span
                        className={`inline-block text-[10px] font-bold tracking-wider uppercase ${
                          isActive ? "text-[#8F6327]" : "text-slate-400"
                        }`}
                      >
                        {isActive ? "Now Selected" : `Story 0${idx + 1}`}
                      </span>
                      <h4 className="truncate text-sm font-semibold text-[#1E3250]">
                        {item.guestName}
                      </h4>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                        <MapPin className="h-3 w-3 shrink-0 text-[#B4833E]" />
                        <span>{item.country}</span>
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Cinema Video Popup Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Video testimonial by ${activeVideo.guestName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060F1F]/85 p-4 backdrop-blur-md"
        >
          <div className="flex w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#DFB76C]/45 bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E7DEC9] bg-[#FAF6EE] font-editorial text-base font-semibold text-[#1E3250]">
                  {activeVideo.initial}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate font-editorial text-lg font-semibold text-[#1E3250]">
                    {activeVideo.guestName}
                  </h3>
                  <p className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{activeVideo.country}</span>
                    <span>·</span>
                    <span>{activeVideo.duration}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex(
                      (prev) =>
                        (prev - 1 + TESTIMONIAL_VIDEOS.length) %
                        TESTIMONIAL_VIDEOS.length
                    )
                  }
                  aria-label="Previous testimonial video"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-[#1E3250] transition hover:border-[#B4833E] hover:bg-[#FAF6EE]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex(
                      (prev) => (prev + 1) % TESTIMONIAL_VIDEOS.length
                    )
                  }
                  aria-label="Next testimonial video"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-[#1E3250] transition hover:border-[#B4833E] hover:bg-[#FAF6EE]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Close video modal"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1E3250] text-white transition hover:bg-[#15243B]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* HTML5 Video Player */}
            <div className="relative aspect-video w-full bg-black">
              <video
                ref={videoRef}
                key={activeVideo.videoUrl}
                src={activeVideo.videoUrl}
                poster={activeVideo.posterUrl}
                controls
                autoPlay
                playsInline
                className="h-full w-full object-contain"
              />
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F3] px-5 py-3.5 text-xs text-slate-600">
              <p className="max-w-xl leading-relaxed">
                &ldquo;{activeVideo.snippet}&rdquo;
              </p>
              <Link
                href="/inquire"
                onClick={closeModal}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#B4833E] px-4 py-2 font-semibold tracking-wider text-white uppercase transition hover:bg-[#96692C]"
              >
                Plan a Similar Trip
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
