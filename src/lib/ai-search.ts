import type { DestinationDTO, PackageDTO } from "@/lib/queries";

export interface ParsedAiSearch {
  rawQuery: string;
  durationDays: number | null;
  maxPrice: number | null;
  travellerStyle: string | null;
  departureCityCode: string | null;
  departureCityLabel: string | null;
  keywords: string[];
  chips: { label: string; value: string }[];
}

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "any",
  "best",
  "book",
  "budget",
  "cheap",
  "cheapest",
  "day",
  "days",
  "deal",
  "deals",
  "ex",
  "find",
  "flight",
  "flights",
  "for",
  "from",
  "getaway",
  "holiday",
  "holidays",
  "hotel",
  "hotels",
  "i",
  "in",
  "itinerary",
  "looking",
  "me",
  "my",
  "need",
  "night",
  "nights",
  "of",
  "on",
  "or",
  "package",
  "packages",
  "plan",
  "plans",
  "price",
  "show",
  "stay",
  "the",
  "to",
  "tour",
  "tours",
  "travel",
  "trip",
  "trips",
  "under",
  "below",
  "upto",
  "vacation",
  "vacations",
  "want",
  "with",
]);

const TRAVELLER_STYLE_KEYWORDS: { pattern: RegExp; label: string }[] = [
  { pattern: /\bfamily\b/i, label: "Family" },
  { pattern: /\bhoneymoon\b/i, label: "Honeymoon" },
  { pattern: /\bcouple\b/i, label: "Couple" },
  { pattern: /\bsolo\b/i, label: "Solo" },
  { pattern: /\bfriends?\b/i, label: "Friends" },
  { pattern: /\bluxury\b/i, label: "Luxury" },
  { pattern: /\badventure\b/i, label: "Adventure" },
  { pattern: /\bwellness\b/i, label: "Wellness" },
  { pattern: /\bwildlife\b|\bsafari\b/i, label: "Wildlife" },
  { pattern: /\bbeach\b|\bisland\b/i, label: "Beach & Island" },
];

const CITY_MAP: { pattern: RegExp; exCode: string; label: string }[] = [
  { pattern: /\b(?:new\s*)?delhi\b|\bdel\b/i, exCode: "Ex-DEL", label: "Delhi" },
  { pattern: /\bmumbai\b|\bbombay\b|\bbom\b/i, exCode: "Ex-BOM", label: "Mumbai" },
  { pattern: /\bbengaluru\b|\bbangalore\b|\bblr\b/i, exCode: "Ex-BLR", label: "Bengaluru" },
  { pattern: /\bhyderabad\b|\bhyd\b/i, exCode: "Ex-BLR", label: "Hyderabad" },
  { pattern: /\bchennai\b|\bmaa\b/i, exCode: "Ex-BLR", label: "Chennai" },
  { pattern: /\bkolkata\b|\bccu\b/i, exCode: "Ex-DEL", label: "Kolkata" },
  { pattern: /\bahmedabad\b|\bamd\b/i, exCode: "Ex-BOM", label: "Ahmedabad" },
  { pattern: /\bpune\b|\bpnq\b/i, exCode: "Ex-BOM", label: "Pune" },
  { pattern: /\bjaipur\b|\bjai\b/i, exCode: "Ex-DEL", label: "Jaipur" },
];

export function parseAiTravelQuery(rawQuery: string): ParsedAiSearch {
  const trimmed = rawQuery.trim();
  const chips: { label: string; value: string }[] = [];
  let working = trimmed;

  // 1. Duration (days or nights)
  let durationDays: number | null = null;
  const daysMatch = working.match(/\b(\d{1,2})\s*(?:days?|d)\b/i);
  const nightsMatch = working.match(/\b(\d{1,2})\s*(?:nights?|n)\b/i);
  if (daysMatch) {
    durationDays = Number.parseInt(daysMatch[1], 10);
    working = working.replace(daysMatch[0], " ");
    chips.push({ label: "Duration", value: `${durationDays} Days` });
  } else if (nightsMatch) {
    const nights = Number.parseInt(nightsMatch[1], 10);
    durationDays = nights + 1;
    working = working.replace(nightsMatch[0], " ");
    chips.push({ label: "Duration", value: `${nights}N / ${durationDays}D` });
  }

  // 2. Max Budget
  let maxPrice: number | null = null;
  const budgetMatch = working.match(
    /(?:under|below|within|upto|less\s+than|max)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*)\s*(k)?\b/i
  );
  if (budgetMatch) {
    const rawNum = Number.parseFloat(budgetMatch[1].replace(/,/g, ""));
    if (Number.isFinite(rawNum) && rawNum > 0) {
      maxPrice = budgetMatch[2] ? Math.round(rawNum * 1000) : Math.round(rawNum);
      working = working.replace(budgetMatch[0], " ");
      chips.push({
        label: "Budget",
        value: `Under ₹${maxPrice.toLocaleString("en-IN")}`,
      });
    }
  }

  // 3. Departure City
  let departureCityCode: string | null = null;
  let departureCityLabel: string | null = null;
  for (const city of CITY_MAP) {
    const m = working.match(city.pattern);
    if (m) {
      departureCityCode = city.exCode;
      departureCityLabel = city.label;
      working = working.replace(m[0], " ");
      chips.push({ label: "From", value: city.label });
      break;
    }
  }

  // 4. Traveller Style
  let travellerStyle: string | null = null;
  for (const style of TRAVELLER_STYLE_KEYWORDS) {
    const m = working.match(style.pattern);
    if (m) {
      travellerStyle = style.label;
      // Keep word for soft matching too, or remove from strict keywords
      working = working.replace(m[0], " ");
      chips.push({ label: "Style", value: style.label });
      break;
    }
  }

  // 5. Remaining meaningful keywords (destinations, hotels, activities)
  const keywords = Array.from(
    new Set(
      working
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
    )
  );

  if (keywords.length > 0) {
    chips.unshift({
      label: "Destination / Topic",
      value: keywords.map((k) => k.charAt(0).toUpperCase() + k.slice(1)).join(" "),
    });
  }

  return {
    rawQuery: trimmed,
    durationDays,
    maxPrice,
    travellerStyle,
    departureCityCode,
    departureCityLabel,
    keywords,
    chips,
  };
}

function buildPackageCorpus(pkg: PackageDTO): string {
  const parts: string[] = [
    pkg.title,
    pkg.subtitle,
    pkg.overview,
    pkg.routeLabel,
    pkg.destination.name,
    pkg.destination.slug,
    pkg.destination.region,
    pkg.category,
    pkg.groupType,
    pkg.planTier ?? "",
    ...(pkg.highlights ?? []),
    ...(pkg.inclusions ?? []),
    ...(pkg.badges ?? []),
    ...(pkg.exCities ?? []),
  ];

  if (pkg.detailData) {
    parts.push(...(pkg.detailData.sightseeingList ?? []));
    for (const h of pkg.detailData.hotels ?? []) {
      parts.push(h.name, h.location ?? "", h.roomType ?? "");
    }
    for (const d of pkg.detailData.itineraryDays ?? []) {
      parts.push(d.title, ...(d.activities ?? []));
    }
  }

  return parts.join(" ").toLowerCase();
}

export function scorePackageForAiQuery(
  pkg: PackageDTO,
  parsed: ParsedAiSearch
): number {
  if (!parsed.rawQuery) return 1;

  const corpus = buildPackageCorpus(pkg);
  const titleAndDest = `${pkg.title} ${pkg.destination.name} ${pkg.destination.region} ${pkg.routeLabel}`.toLowerCase();

  // Budget hard filter when explicit maxPrice is set
  if (parsed.maxPrice !== null && pkg.pricePerGuest > parsed.maxPrice) {
    return 0;
  }

  // Departure city hard filter when explicit city is set
  if (
    parsed.departureCityCode &&
    !(pkg.exCities ?? []).includes(parsed.departureCityCode) &&
    !corpus.includes((parsed.departureCityLabel ?? "").toLowerCase())
  ) {
    return 0;
  }

  // Every meaningful destination/topic keyword MUST match the package corpus
  // so searching "4 days family tour to japan" won't falsely show Bali or Thailand!
  let score = 0;
  for (const kw of parsed.keywords) {
    if (!corpus.includes(kw)) {
      return 0;
    }
    score += titleAndDest.includes(kw) ? 45 : 20;
  }

  // Duration score (soft match within ±2 days, exact gets big boost)
  if (parsed.durationDays !== null) {
    const diff = Math.abs(pkg.durationDays - parsed.durationDays);
    if (diff === 0) score += 35;
    else if (diff === 1) score += 20;
    else if (diff === 2) score += 10;
    else if (parsed.keywords.length === 0) {
      // If user only searched duration (e.g. "4 days tour"), require close duration
      return 0;
    }
  }

  // Traveller style score
  if (parsed.travellerStyle) {
    const s = parsed.travellerStyle.toLowerCase();
    if (corpus.includes(s)) {
      score += 25;
    } else if (
      s === "family" &&
      (corpus.includes("kid") ||
        corpus.includes("resort") ||
        corpus.includes("leisure") ||
        corpus.includes("universal") ||
        corpus.includes("safari"))
    ) {
      score += 12;
    } else if (s === "solo" && /solo/i.test(`${pkg.slug} ${pkg.title} ${pkg.groupType}`)) {
      score += 30;
    } else if (parsed.keywords.length === 0 && parsed.durationDays === null) {
      return 0;
    }
  }

  // Departure city boost
  if (parsed.departureCityCode) {
    score += 15;
  }

  return Math.max(1, score);
}

export function buildInquireUrlFromAiQuery(
  rawQuery: string,
  parsed: ParsedAiSearch,
  destinations: DestinationDTO[]
): string {
  const params = new URLSearchParams();
  const matchedDest = destinations.find((d) =>
    parsed.keywords.some(
      (kw) =>
        d.name.toLowerCase().includes(kw) ||
        d.slug.toLowerCase().includes(kw) ||
        d.region.toLowerCase().includes(kw)
    )
  );
  if (matchedDest) {
    params.set("destination", matchedDest.slug);
  }
  if (parsed.durationDays) {
    params.set("duration", String(parsed.durationDays));
  }
  if (parsed.departureCityLabel) {
    params.set("city", parsed.departureCityLabel);
  }
  if (parsed.travellerStyle === "Solo") {
    params.set("adults", "1");
  }
  if (rawQuery.trim()) {
    params.set("notes", `AI Trip Search Request: ${rawQuery.trim()}`);
  }
  const qs = params.toString();
  return qs ? `/inquire?${qs}` : "/inquire";
}
