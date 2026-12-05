"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Compass, MapPin, Search } from "lucide-react";
import type { DestinationDTO } from "@/lib/queries";

const CATEGORIES = [
  "All",
  "Heritage & Palaces",
  "Wellness & Backwaters",
  "Himalayan Retreats",
  "Wildlife & Safari",
  "Cultural Immersion",
];

export function HeroSearchBar({
  destinations,
}: {
  destinations: DestinationDTO[];
}) {
  const router = useRouter();
  const [destination, setDestination] = useState("All");
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (destination !== "All") params.set("destination", destination);
    if (category !== "All") params.set("category", category);
    if (query.trim()) params.set("q", query.trim());
    const qs = params.toString();
    router.push(qs ? `/journeys?${qs}` : "/journeys");
  }

  return (
    <form
      onSubmit={handleSearch}
      className="mx-auto mt-10 max-w-4xl rounded-2xl border border-white/25 bg-white/95 p-3 shadow-2xl backdrop-blur-md sm:rounded-full sm:p-2"
    >
      <div className="grid gap-2 sm:grid-cols-12 sm:items-center sm:gap-0">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-2 sm:col-span-4 sm:border-r sm:border-b-0">
          <MapPin className="h-4 w-4 shrink-0 text-[#9C7936]" />
          <div className="w-full">
            <label
              htmlFor="hero-destination"
              className="block text-[10px] font-semibold tracking-[0.16em] text-slate-500 uppercase"
            >
              Destination
            </label>
            <select
              id="hero-destination"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="w-full bg-transparent text-sm font-medium text-[#0B1B34] focus:outline-none"
            >
              <option value="All">All Regions of India</option>
              {destinations.map((dest) => (
                <option key={dest.slug} value={dest.slug}>
                  {dest.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-2 sm:col-span-4 sm:border-r sm:border-b-0">
          <Compass className="h-4 w-4 shrink-0 text-[#9C7936]" />
          <div className="w-full">
            <label
              htmlFor="hero-style"
              className="block text-[10px] font-semibold tracking-[0.16em] text-slate-500 uppercase"
            >
              Travel Style
            </label>
            <select
              id="hero-style"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-transparent text-sm font-medium text-[#0B1B34] focus:outline-none"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "All" ? "Any Curated Style" : cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 sm:col-span-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Keyword..."
            aria-label="Search keyword"
            className="w-full bg-transparent text-sm text-[#0B1B34] placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2 sm:flex sm:justify-end">
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B1B34] px-5 py-3.5 text-xs font-semibold tracking-[0.14em] text-white uppercase transition hover:bg-[#122647] sm:rounded-full"
          >
            <Search className="h-3.5 w-3.5 text-[#D6B87C]" />
            <span>Explore</span>
          </button>
        </div>
      </div>
    </form>
  );
}
