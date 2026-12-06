"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { DestinationDTO, PackageDTO } from "@/lib/queries";
import { HeroSliderBanner } from "@/components/HeroSliderBanner";
import { JourneyCard } from "@/components/JourneyCard";

const TICKER_CITIES = [
  { name: "New Delhi", code: "DEL", exCode: "Ex-DEL" },
  { name: "Mumbai", code: "BOM", exCode: "Ex-BOM" },
  { name: "Bengaluru", code: "BLR", exCode: "Ex-BLR" },
  { name: "Hyderabad", code: "HYD", exCode: "Ex-BLR" },
  { name: "Chennai", code: "MAA", exCode: "Ex-BLR" },
  { name: "Kolkata", code: "CCU", exCode: "Ex-DEL" },
  { name: "Ahmedabad", code: "AMD", exCode: "Ex-BOM" },
  { name: "Pune", code: "PNQ", exCode: "Ex-BOM" },
  { name: "Jaipur", code: "JAI", exCode: "Ex-DEL" },
  { name: "Kochi", code: "COK", exCode: "Ex-BLR" },
  { name: "Goa", code: "GOI", exCode: "Ex-BOM" },
  { name: "Lucknow", code: "LKO", exCode: "Ex-DEL" },
  { name: "Chandigarh", code: "IXC", exCode: "Ex-DEL" },
  { name: "Srinagar", code: "SXR", exCode: "Ex-DEL" },
  { name: "Patna", code: "PAT", exCode: "Ex-DEL" },
  { name: "Udaipur", code: "UDR", exCode: "Ex-DEL" },
  { name: "Varanasi", code: "VNS", exCode: "Ex-DEL" },
  { name: "Amritsar", code: "ATQ", exCode: "Ex-DEL" },
  { name: "Indore", code: "IDR", exCode: "Ex-BOM" },
  { name: "Bhopal", code: "BHO", exCode: "Ex-DEL" },
  { name: "Nagpur", code: "NAG", exCode: "Ex-BOM" },
  { name: "Surat", code: "STV", exCode: "Ex-BOM" },
  { name: "Vadodara", code: "BDQ", exCode: "Ex-BOM" },
  { name: "Coimbatore", code: "CJB", exCode: "Ex-BLR" },
  { name: "Madurai", code: "IXM", exCode: "Ex-BLR" },
  { name: "Visakhapatnam", code: "VTZ", exCode: "Ex-BLR" },
  { name: "Bhubaneswar", code: "BBI", exCode: "Ex-DEL" },
  { name: "Guwahati", code: "GAU", exCode: "Ex-DEL" },
  { name: "Dehradun", code: "DED", exCode: "Ex-DEL" },
  { name: "Nashik", code: "", exCode: "Ex-BOM" },
  { name: "Mysuru", code: "", exCode: "Ex-BLR" },
  { name: "Ludhiana", code: "", exCode: "Ex-DEL" },
  { name: "Tirupati", code: "", exCode: "Ex-BLR" },
];

const FROM_CITIES = [
  { label: "Any city", value: "All", exCode: "All" },
  { label: "Bengaluru (BLR)", value: "Bengaluru", exCode: "Ex-BLR" },
  { label: "Mumbai (BOM)", value: "Mumbai", exCode: "Ex-BOM" },
  { label: "New Delhi (DEL)", value: "New Delhi", exCode: "Ex-DEL" },
  { label: "Lucknow (LKO)", value: "Lucknow", exCode: "Ex-DEL" },
  { label: "Pune (PNQ)", value: "Pune", exCode: "Ex-BOM" },
  { label: "Srinagar (SXR)", value: "Srinagar", exCode: "Ex-DEL" },
  { label: "Patna (PAT)", value: "Patna", exCode: "Ex-DEL" },
];

const PLAN_TIERS = [
  "All Plans",
  "Trusted Combo",
  "Trusted Saver",
  "Most Popular",
  "Grand Luxury",
];


const CATEGORIES = [
  "All",
  "Heritage & Palaces",
  "Wellness & Backwaters",
  "Himalayan Retreats",
  "Wildlife & Safari",
  "Cultural Immersion",
];

const GUARANTEES = [
  {
    icon: ShieldCheck,
    title: "Cancellation Guarantee",
    subtitle: "If we cancel or reschedule",
  },
  {
    icon: Lock,
    title: "No Last-Minute Price Hikes",
    subtitle: "The price you see is the price you book",
  },
  {
    icon: CheckCircle2,
    title: "Guaranteed Inventory",
    subtitle: "Confirmed Flights & Hotels",
  },
  {
    icon: Wallet,
    title: "Flexible EMI Options",
    subtitle: "Easy monthly payments available",
  },
];

export function TripFinderWorkbench({
  destinations,
  packages,
  initialDestSlug = "All",
  initialCity = "All",
}: {
  destinations: DestinationDTO[];
  packages: PackageDTO[];
  initialDestSlug?: string;
  initialCity?: string;
}) {
  const finderRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const [selectedDest, setSelectedDest] = useState(initialDestSlug);
  const [fromCity, setFromCity] = useState(() => {
    const matched = FROM_CITIES.find((c) => c.exCode === initialCity);
    return matched ? matched.value : "All";
  });
  const [travelDate, setTravelDate] = useState("");
  const [travellers, setTravellers] = useState("2 travellers");

  const [searchQuery, setSearchQuery] = useState("");
  const [planTier, setPlanTier] = useState("All Plans");
  const [exCity, setExCity] = useState(initialCity);
  const [category, setCategory] = useState("All");
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "days-desc">(
    "featured"
  );
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const activeDestinations = useMemo(() => {
    const slugsInPackages = new Set(packages.map((p) => p.destination.slug));
    const filtered = destinations.filter((d) => slugsInPackages.has(d.slug));
    if (filtered.length > 0) return filtered;
    const seen = new Map<string, { slug: string; name: string }>();
    for (const p of packages) {
      if (!seen.has(p.destination.slug)) {
        seen.set(p.destination.slug, {
          slug: p.destination.slug,
          name: p.destination.name,
        });
      }
    }
    return Array.from(seen.values());
  }, [destinations, packages]);

  const quickDestinations = useMemo(
    () => [
      { label: "All", slug: "All" },
      ...activeDestinations.map((d) => ({ label: d.name, slug: d.slug })),
    ],
    [activeDestinations]
  );

  const availableExCities = useMemo(() => {
    const citySet = new Set<string>();
    for (const p of packages) {
      for (const c of p.exCities ?? []) {
        if (c.trim()) citySet.add(c.trim());
      }
    }
    const sorted = Array.from(citySet).sort((a, b) => a.localeCompare(b));
    return sorted.length > 0 ? sorted : ["Ex-BLR", "Ex-BOM", "Ex-DEL"];
  }, [packages]);

  useEffect(() => {
    if (initialDestSlug !== "All" || initialCity !== "All") {
      requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }, [initialDestSlug, initialCity]);

  const filteredPackages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = packages.filter((pkg) => {
      if (selectedDest !== "All" && pkg.destination.slug !== selectedDest) {
        return false;
      }
      if (
        planTier !== "All Plans" &&
        !pkg.hasMultiplePlans &&
        (pkg.planTier ?? "Most Popular") !== planTier
      ) {
        return false;
      }
      if (exCity !== "All" && !(pkg.exCities ?? []).includes(exCity)) {
        return false;
      }
      if (category !== "All" && pkg.category !== category) {
        return false;
      }
      if (q) {
        const matches =
          pkg.title.toLowerCase().includes(q) ||
          pkg.subtitle.toLowerCase().includes(q) ||
          pkg.destination.name.toLowerCase().includes(q) ||
          pkg.destination.region.toLowerCase().includes(q) ||
          pkg.category.toLowerCase().includes(q) ||
          (pkg.planTier ?? "").toLowerCase().includes(q);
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
  }, [packages, selectedDest, planTier, exCity, category, searchQuery, sortBy]);

  const hasActiveFilters =
    selectedDest !== "All" ||
    planTier !== "All Plans" ||
    exCity !== "All" ||
    category !== "All" ||
    fromCity !== "All" ||
    searchQuery.trim() !== "";

  function clearAll() {
    setSelectedDest("All");
    setFromCity("All");
    setTravelDate("");
    setPlanTier("All Plans");
    setExCity("All");
    setCategory("All");
    setSearchQuery("");
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState(null, "", "/");
    }
  }

  function handleFindTrips(e: React.FormEvent) {
    e.preventDefault();
    const matchedCity = FROM_CITIES.find((c) => c.value === fromCity);
    if (matchedCity && matchedCity.exCode !== "All") {
      setExCity(matchedCity.exCode);
    }
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <section className="bg-[#F7F8FA] pb-20">
      {/* 0. Editorial Background Image Slider Banner */}
      <HeroSliderBanner
        onExploreClick={() =>
          finderRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
        }
      />

      {/* 1. Departure Cities Marquee Bar (Heritage Navy Ink) */}
      <div className="border-y border-[#15243B] bg-[#1E3250] text-slate-200">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2.5 text-xs sm:px-6 lg:px-8">
          <div className="flex shrink-0 items-center gap-2 font-semibold text-white">
            <MapPin className="h-3.5 w-3.5 text-[#E2B96F]" />
            <span>Book from 33 cities</span>
          </div>
          <div className="h-3.5 w-px shrink-0 bg-white/20" />
          <div className="relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]">
            <div className="animate-marquee items-center gap-6 whitespace-nowrap">
              {[...TICKER_CITIES, ...TICKER_CITIES].map((city, idx) => (
                <button
                  key={`${city.name}-${idx}`}
                  type="button"
                  onClick={() => {
                    setExCity(city.exCode);
                    resultsRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 text-slate-200 transition hover:text-white"
                >
                  <span>{city.name}</span>
                  {city.code && (
                    <span className="text-[10px] font-semibold text-[#E2B96F]">
                      {city.code}
                    </span>
                  )}
                  <span className="ml-3 text-white/25">·</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. 4-Column Trust & Guarantee Strip */}
      <div className="border-b border-slate-200 bg-white text-slate-800">
        <div className="mx-auto grid max-w-7xl divide-y divide-slate-100 px-4 sm:grid-cols-2 sm:divide-x sm:divide-y-0 sm:px-6 lg:grid-cols-4 lg:px-8">
          {GUARANTEES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-3.5 px-4 py-5 first:pl-0 last:pr-0"
              >
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E7DEC9] bg-[#FAF6EE] text-[#1E3250]">
                  <Icon className="h-4 w-4 text-[#8F6327]" strokeWidth={1.8} />
                </div>
                <div>
                  <p className="text-sm font-semibold leading-snug text-[#111827]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Main Trip Finder Card */}
      <div ref={finderRef} className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <form
          onSubmit={handleFindTrips}
          className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-editorial text-2xl font-semibold text-[#111827] sm:text-3xl">
              Find the right trip for your journey
            </h1>
            <span className="text-[11px] font-semibold tracking-[0.18em] text-[#8F6327] uppercase">
              Curated Departures · Live Availability
            </span>
          </div>

          <div className="mt-5 grid gap-3.5 md:grid-cols-12 md:items-end">
            <div className="md:col-span-3">
              <label
                htmlFor="finder-to"
                className="mb-1.5 block text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase"
              >
                To
              </label>
              <select
                id="finder-to"
                value={selectedDest}
                onChange={(e) => setSelectedDest(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-sm font-medium text-slate-900 focus:border-[#1E3250] focus:bg-white focus:outline-none"
              >
                <option value="All">Any destination</option>
                {activeDestinations.map((dest) => (
                  <option key={dest.slug} value={dest.slug}>
                    {dest.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="finder-from"
                className="mb-1.5 block text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase"
              >
                From
              </label>
              <select
                id="finder-from"
                value={fromCity}
                onChange={(e) => setFromCity(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-sm font-medium text-slate-900 focus:border-[#1E3250] focus:bg-white focus:outline-none"
              >
                {FROM_CITIES.map((city) => (
                  <option key={city.value} value={city.value}>
                    {city.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="finder-date"
                className="mb-1.5 block text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase"
              >
                Travel Dates
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-[#8F6327]" />
                <input
                  id="finder-date"
                  type="date"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-3 pr-3 pl-9 text-sm text-slate-900 focus:border-[#1E3250] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="finder-travellers"
                className="mb-1.5 block text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase"
              >
                Travellers
              </label>
              <div className="relative">
                <Users className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-[#8F6327]" />
                <select
                  id="finder-travellers"
                  value={travellers}
                  onChange={(e) => setTravellers(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-3 pr-3 pl-9 text-sm font-medium text-slate-900 focus:border-[#1E3250] focus:bg-white focus:outline-none"
                >
                  <option value="1 traveller">1 traveller</option>
                  <option value="2 travellers">2 travellers</option>
                  <option value="3 travellers">3 travellers</option>
                  <option value="4 travellers">4 travellers</option>
                  <option value="5+ travellers">5+ travellers</option>
                </select>
              </div>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E3250] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#15243B]"
              >
                <Search className="h-4 w-4 text-[#E2B96F]" />
                <span>Find Trips</span>
              </button>
            </div>
          </div>
        </form>

        {/* 4. Search Input + Multi-Row Pill Filter Matrix */}
        <div ref={resultsRef} className="mt-8 space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3.5 left-4 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search packages, destinations, hotels, activities..."
              aria-label="Search packages, destinations, hotels, activities"
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-11 text-sm text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-[#1E3250] focus:outline-none"
            />
          </div>

          <div className="space-y-3 pt-1">
            {/* Row 1: Curated Plan Tier */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-24 shrink-0 border-r border-slate-200 pr-3 text-xs font-medium text-slate-500">
                Curated Plan
              </span>
              {PLAN_TIERS.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setPlanTier(tier)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    planTier === tier
                      ? "bg-[#1E3250] text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-[#1E3250]/40 hover:text-[#1E3250]"
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>

            {/* Row 2: Destination */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-24 shrink-0 border-r border-slate-200 pr-3 text-xs font-medium text-slate-500">
                Destination
              </span>
              {quickDestinations.map((dest) => (
                <button
                  key={dest.slug}
                  type="button"
                  onClick={() => setSelectedDest(dest.slug)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    selectedDest === dest.slug
                      ? "bg-[#1E3250] text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-[#1E3250]/40 hover:text-[#1E3250]"
                  }`}
                >
                  {dest.label}
                </button>
              ))}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="ml-1 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-500 transition hover:text-[#1E3250]"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear all
                </button>
              )}
            </div>

            {/* Row 3: Ex City + More Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-24 shrink-0 border-r border-slate-200 pr-3 text-xs font-medium text-slate-500">
                  Ex City
                </span>
                {availableExCities.map((city) => {
                  const active = exCity === city;
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() => setExCity(active ? "All" : city)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "bg-[#1E3250] text-white shadow-xs"
                          : "border border-slate-200 bg-white text-slate-600 hover:border-[#1E3250]/40 hover:text-[#1E3250]"
                      }`}
                    >
                      {city}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowMoreFilters((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-[#1E3250] shadow-xs transition hover:bg-[#EEF2F7]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#8F6327]" />
                <span>More Filters</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    showMoreFilters ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>

            {/* Expandable More Filters Drawer */}
            {showMoreFilters && (
              <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Experience Style
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === "All" ? "All Experience Styles" : cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Sort Results
                  </label>
                  <select
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as "featured" | "price-asc" | "days-desc"
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  >
                    <option value="featured">Highest Guest Rating</option>
                    <option value="price-asc">Investment: Low to High</option>
                    <option value="days-desc">Duration: Longest First</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 5. Available Packages Section */}
        <div className="mt-8 flex flex-wrap items-end justify-between gap-3 border-t border-slate-200 pt-7">
          <div>
            <span className="text-[11px] font-semibold tracking-[0.22em] text-[#8F6327] uppercase">
              Confirmed Departures &amp; Curated Plans
            </span>
            <h2 className="font-editorial mt-1 text-3xl font-semibold text-[#111827] sm:text-4xl">
              Available Packages
            </h2>
          </div>
          <p className="text-xs font-semibold tracking-[0.16em] text-slate-500 uppercase">
            Showing {filteredPackages.length}{" "}
            {filteredPackages.length === 1 ? "Package" : "Packages"}
            {travelDate ? ` · Departing ${travelDate}` : ""}
            {` · ${travellers}`}
          </p>
        </div>

        {filteredPackages.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <h3 className="font-editorial text-2xl font-semibold text-slate-900">
              No published departures match those exact filters
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              Reset your filter selections or request a custom itinerary with
              our concierge team.
            </p>
            <button
              type="button"
              onClick={clearAll}
              className="mt-5 rounded-full bg-[#1E3250] px-6 py-2.5 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#15243B]"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="mt-6 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {filteredPackages.map((pkg) => (
              <JourneyCard key={pkg.slug} pkg={pkg} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
