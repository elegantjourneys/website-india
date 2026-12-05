"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { PackageDTO } from "@/lib/queries";
import { JourneyCard } from "@/components/JourneyCard";

const TABS = [
  "All",
  "Heritage & Palaces",
  "Wellness & Backwaters",
  "Himalayan Retreats",
  "Wildlife & Safari",
  "Cultural Immersion",
];

export function HomeSignatureJourneys({
  packages,
}: {
  packages: PackageDTO[];
}) {
  const [activeTab, setActiveTab] = useState("All");

  const filtered =
    activeTab === "All"
      ? packages.slice(0, 6)
      : packages.filter((p) => p.category === activeTab);

  return (
    <div>
      {/* Category Filter Pills */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
        {TABS.map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`rounded-full px-4 py-2 text-xs font-semibold tracking-wider uppercase transition ${
                isActive
                  ? "border border-[#C5A059] bg-[#0B1B34] text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-[#C5A059]/60 hover:text-[#0B1B34]"
              }`}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {/* Cards Grid */}
      <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((pkg) => (
          <JourneyCard key={pkg.slug} pkg={pkg} />
        ))}
      </div>

      <div className="mt-12 text-center">
        <Link
          href={
            activeTab === "All"
              ? "/journeys"
              : `/journeys?category=${encodeURIComponent(activeTab)}`
          }
          className="inline-flex items-center gap-2 rounded-full border border-[#0B1B34] px-7 py-3.5 text-xs font-semibold tracking-[0.16em] text-[#0B1B34] uppercase transition hover:bg-[#0B1B34] hover:text-white"
        >
          View Full Collection
          <ArrowRight className="h-4 w-4 text-[#C5A059]" />
        </Link>
      </div>
    </div>
  );
}
