"use client";

import { useMemo, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { DestinationDTO, PackageDTO } from "@/lib/queries";
import { JourneyCard } from "@/components/JourneyCard";

const CATEGORIES = [
  "All",
  "Heritage & Palaces",
  "Wellness & Backwaters",
  "Himalayan Retreats",
  "Wildlife & Safari",
  "Cultural Immersion",
];

export function JourneysFilterClient({
  packages,
  destinations,
  initialCategory = "All",
  initialDestination = "All",
  initialExCity = "All",
  initialQuery = "",
}: {
  packages: PackageDTO[];
  destinations: DestinationDTO[];
  initialCategory?: string;
  initialDestination?: string;
  initialExCity?: string;
  initialQuery?: string;
}) {
  const [category, setCategory] = useState(
    CATEGORIES.includes(initialCategory) ? initialCategory : "All"
  );
  const [destination, setDestination] = useState(initialDestination || "All");
  const [exCity, setExCity] = useState(initialExCity || "All");
  const [query, setQuery] = useState(initialQuery);
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "days-desc">(
    "featured"
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = packages.filter((pkg) => {
      if (category !== "All" && pkg.category !== category) return false;
      if (destination !== "All" && pkg.destination.slug !== destination) {
        return false;
      }
      if (exCity !== "All" && !(pkg.exCities ?? []).includes(exCity)) {
        return false;
      }
      if (q) {
        const matches =
          pkg.title.toLowerCase().includes(q) ||
          pkg.subtitle.toLowerCase().includes(q) ||
          pkg.destination.name.toLowerCase().includes(q) ||
          pkg.destination.region.toLowerCase().includes(q) ||
          pkg.category.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

    if (sortBy === "price-asc") {
      return [...list].sort((a, b) => a.pricePerGuest - b.pricePerGuest);
    }
    if (sortBy === "days-desc") {
      return [...list].sort((a, b) => b.durationDays - a.durationDays);
    }
    return [...list].sort((a, b) => b.rating - a.rating);
  }, [packages, category, destination, exCity, query, sortBy]);

  const hasActiveFilters =
    category !== "All" ||
    destination !== "All" ||
    exCity !== "All" ||
    query.trim() !== "";

  return (
    <div>
      {/* Filter Controls Card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="grid gap-4 md:grid-cols-12 md:items-center">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-3.5 left-4 h-4 w-4 text-blue-600" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search packages, destinations, hotels, flights..."
              aria-label="Filter journeys by keyword"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pr-4 pl-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              aria-label="Filter by destination"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="All">All Destinations</option>
              {destinations.map((dest) => (
                <option key={dest.slug} value={dest.slug}>
                  {dest.name} ({dest.region})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 md:col-span-3">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-blue-600" />
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as "featured" | "price-asc" | "days-desc"
                )
              }
              aria-label="Sort journeys"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="featured">Highest Rated</option>
              <option value="price-asc">Investment: Low to High</option>
              <option value="days-desc">Duration: Longest First</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-wider uppercase transition ${
                  category === cat
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-600"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {["Ex-DEL", "Ex-BOM", "Ex-BLR"].map((city) => {
              const active = exCity === city;
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => setExCity(active ? "All" : city)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-blue-600 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 hover:text-blue-600"
                  }`}
                >
                  {city}
                </button>
              );
            })}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setCategory("All");
                  setDestination("All");
                  setExCity("All");
                  setQuery("");
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold tracking-wider text-blue-600 uppercase hover:text-blue-800"
              >
                <X className="h-3.5 w-3.5" />
                Reset Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="mt-8 flex items-center justify-between text-xs font-semibold tracking-[0.16em] text-slate-500 uppercase">
        <span>
          Showing {filtered.length} Curated{" "}
          {filtered.length === 1 ? "Journey" : "Journeys"}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-12 text-center">
          <h3 className="font-editorial text-2xl font-semibold text-slate-900">
            No exact matches in our published portfolio
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Every journey we operate can be tailored from scratch. Clear your
            filters or speak directly with a travel architect.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((pkg) => (
            <JourneyCard key={pkg.slug} pkg={pkg} />
          ))}
        </div>
      )}
    </div>
  );
}
