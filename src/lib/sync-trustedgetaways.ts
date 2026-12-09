import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import puppeteer from "puppeteer-core";
import { prisma } from "@/lib/prisma";
import type {
  AddonDetail,
  ConnectingCabDetail,
  DepartureDateDetail,
  ExpertDetail,
  FlightSegmentDetail,
  HotelDetail,
  ItineraryDayDetail,
  PackageDetailData,
  PaymentCancellationDetail,
  PickupOptionDetail,
  PlanDetail,
  PriceComparisonDetail,
} from "@/types/package-detail";

const SOURCE_URL =
  process.env.SYNC_SOURCE_URL ?? "https://trustedgetaways.lovable.app/";

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  process.env.PUPPETEER_EXECUTABLE_PATH,
  // Windows
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  // Linux / Docker containers
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/snap/bin/chromium",
  "/usr/local/bin/chromium",
  "/usr/local/bin/google-chrome",
  // macOS
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
].filter((p): p is string => Boolean(p));

interface ExtractedCard {
  externalId: string;
  sourceUrl: string;
  imageUrl: string | null;
  textLines: string[];
  rawText: string;
}

export type SyncPartStatus =
  | "pending"
  | "syncing"
  | "updated"
  | "unchanged"
  | "created"
  | "error";

export interface SyncProgressEvent {
  type: "stage" | "package" | "complete" | "error";
  stage: "init" | "fetching" | "syncing" | "cleanup" | "complete" | "error";
  message: string;
  current: number;
  total: number;
  percent: number;
  packageSlug?: string;
  packageTitle?: string;
  homeStatus?: SyncPartStatus;
  detailStatus?: SyncPartStatus;
  changedFields?: string[];
  result?: SyncResult;
}

export interface SyncResult {
  logId: string;
  syncScope: "ALL" | "PACKAGE";
  packageSlug?: string | null;
  packageTitle?: string | null;
  status: "SUCCESS" | "FAILED";
  packagesFound: number;
  packagesSynced: number;
  imagesDownloaded: number;
  updatedSlugs?: string[];
  homeUpdatedCount?: number;
  detailUpdatedCount?: number;
  createdCount?: number;
  unchangedCount?: number;
  removedCount?: number;
  message: string;
}

function dedupeSyncFlightSegments(
  segments: FlightSegmentDetail[]
): FlightSegmentDetail[] {
  const result: FlightSegmentDetail[] = [];
  for (const dir of ["onward", "return"] as const) {
    const raw = segments
      .filter((s) => s.direction === dir)
      .sort(
        (a, b) =>
          (a.legOffsetDays ?? 0) - (b.legOffsetDays ?? 0) ||
          (a.legOrder ?? 1) - (b.legOrder ?? 1)
      );
    const complete = raw.filter(
      (s) => Boolean(s.depTime?.trim()) && Boolean(s.arrTime?.trim())
    );
    const pool = complete.length > 0 ? complete : raw;
    const seen = new Set<string>();
    for (const seg of pool) {
      const datesKey = (seg.appliesOnDates ?? []).slice().sort().join(",");
      const key = `${datesKey}|${seg.legOrder ?? 1}|${seg.fromLabel}|${seg.toLabel}|${seg.flightNo}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push(seg);
      }
    }
  }
  return result.sort(
    (a, b) =>
      (a.legOffsetDays ?? 0) - (b.legOffsetDays ?? 0) ||
      (a.legOrder ?? 1) - (b.legOrder ?? 1)
  );
}

function stableJsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

interface ExistingComparablePackage {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  planTier: string | null;
  exCities: string[];
  routeLabel: string | null;
  travelWindow: string | null;
  flightInfo: string | null;
  hotelTier: string | null;
  seatsLeft: number;
  seatsTotal: number;
  badges: string[];
  hasMultiplePlans: boolean;
  pricePerGuest: number;
  heroImage: string;
  highlights: string[];
  inclusions: string[];
  detailData: unknown;
}

function preserveAdminOverridesOnSync(
  nextDetail: PackageDetailData | null,
  prevDetail: PackageDetailData | null
): PackageDetailData | null {
  if (!nextDetail || !prevDetail) return nextDetail;
  const merged: PackageDetailData = { ...nextDetail };
  delete merged.removedFromLive;
  delete merged.removedFromLiveAt;
  if (prevDetail.showOnFront === true || prevDetail.showOnFront === false) {
    merged.showOnFront = prevDetail.showOnFront;
  }
  if (prevDetail.heroImageLocked) {
    merged.heroImageLocked = true;
  }
  if (prevDetail.paymentCancellationLocked) {
    merged.paymentCancellationLocked = true;
    if (prevDetail.paymentCancellation !== undefined) {
      merged.paymentCancellation = prevDetail.paymentCancellation;
    }
    if (prevDetail.termsConditions !== undefined) {
      merged.termsConditions = prevDetail.termsConditions;
    } else {
      delete merged.termsConditions;
    }
  }
  return merged;
}

function buildRemovedFromLiveDetail(
  prevDetail: PackageDetailData | null,
  pkg: {
    title: string;
    durationDays: number;
    highlights: string[];
    inclusions: string[];
  },
  removedAtIso: string
): PackageDetailData {
  if (prevDetail) {
    return {
      ...prevDetail,
      removedFromLive: true,
      removedFromLiveAt: prevDetail.removedFromLiveAt ?? removedAtIso,
    };
  }
  return {
    heroTitle: pkg.title,
    heroDurationLine: `${Math.max(1, pkg.durationDays - 1)} Nights / ${pkg.durationDays} Days`,
    plans: [],
    flightSegments: [],
    hotels: [],
    departureDates: [],
    pickupOptions: [],
    addons: [],
    sightseeingList: pkg.highlights ?? [],
    inclusions: pkg.inclusions ?? [],
    exclusions: [],
    priceComparison: null,
    expert: null,
    itineraryDays: [],
    removedFromLive: true,
    removedFromLiveAt: removedAtIso,
  };
}

function detectPackageChanges(
  existing: ExistingComparablePackage | null,
  nextPayload: {
    title: string;
    subtitle: string;
    planTier: string;
    exCities: string[];
    routeLabel: string;
    travelWindow: string;
    flightInfo: string;
    hotelTier: string;
    seatsLeft: number;
    seatsTotal: number;
    badges: string[];
    hasMultiplePlans: boolean;
    pricePerGuest: number;
    heroImage: string;
    highlights: string[];
    inclusions: string[];
    detailData: PackageDetailData | null;
  }
): {
  isNew: boolean;
  homeStatus: SyncPartStatus;
  detailStatus: SyncPartStatus;
  changedFields: string[];
} {
  if (!existing) {
    return {
      isNew: true,
      homeStatus: "created",
      detailStatus: "created",
      changedFields: ["New package & detail/plan pages added"],
    };
  }

  const changedFields: string[] = [];
  let homeChanged = false;
  let detailChanged = false;

  if (existing.pricePerGuest !== nextPayload.pricePerGuest) {
    homeChanged = true;
    changedFields.push(
      `Home Price (₹${existing.pricePerGuest.toLocaleString("en-IN")} → ₹${nextPayload.pricePerGuest.toLocaleString("en-IN")})`
    );
  }
  if (
    existing.seatsLeft !== nextPayload.seatsLeft ||
    existing.seatsTotal !== nextPayload.seatsTotal
  ) {
    homeChanged = true;
    changedFields.push(
      `Home Seats (${existing.seatsLeft}/${existing.seatsTotal} → ${nextPayload.seatsLeft}/${nextPayload.seatsTotal})`
    );
  }
  if (
    existing.title !== nextPayload.title ||
    existing.subtitle !== nextPayload.subtitle ||
    (existing.planTier ?? "") !== nextPayload.planTier ||
    (existing.travelWindow ?? "") !== nextPayload.travelWindow ||
    (existing.flightInfo ?? "") !== nextPayload.flightInfo ||
    (existing.hotelTier ?? "") !== nextPayload.hotelTier ||
    existing.hasMultiplePlans !== nextPayload.hasMultiplePlans ||
    existing.heroImage !== nextPayload.heroImage ||
    !stableJsonEqual(existing.badges, nextPayload.badges) ||
    !stableJsonEqual(existing.exCities, nextPayload.exCities)
  ) {
    homeChanged = true;
    changedFields.push("Home Card Info");
  }

  const prevDetail = (existing.detailData ?? null) as PackageDetailData | null;
  const nextDetail = nextPayload.detailData;

  if (!prevDetail && nextDetail) {
    detailChanged = true;
    changedFields.push("Full Detail & Plan Data");
  } else if (prevDetail && nextDetail) {
    if (!stableJsonEqual(prevDetail.plans, nextDetail.plans)) {
      detailChanged = true;
      changedFields.push("Plan Tiers & Pricing");
    }
    if (!stableJsonEqual(prevDetail.departureDates, nextDetail.departureDates)) {
      detailChanged = true;
      changedFields.push("Departure Dates & Seats");
    }
    if (!stableJsonEqual(prevDetail.flightSegments, nextDetail.flightSegments)) {
      detailChanged = true;
      changedFields.push("Flight Segments");
    }
    if (!stableJsonEqual(prevDetail.hotels, nextDetail.hotels)) {
      detailChanged = true;
      changedFields.push("Hotels");
    }
    if (
      !stableJsonEqual(prevDetail.pickupOptions, nextDetail.pickupOptions) ||
      !stableJsonEqual(prevDetail.connectingCabs, nextDetail.connectingCabs)
    ) {
      detailChanged = true;
      changedFields.push("Connecting Cities");
    }
    if (!stableJsonEqual(prevDetail.addons, nextDetail.addons)) {
      detailChanged = true;
      changedFields.push("Optional Add-ons");
    }
    if (!stableJsonEqual(prevDetail.itineraryDays, nextDetail.itineraryDays)) {
      detailChanged = true;
      changedFields.push("Day-by-Day Itinerary");
    }
    if (
      !stableJsonEqual(prevDetail.inclusions, nextDetail.inclusions) ||
      !stableJsonEqual(prevDetail.exclusions, nextDetail.exclusions) ||
      !stableJsonEqual(prevDetail.sightseeingList, nextDetail.sightseeingList)
    ) {
      detailChanged = true;
      changedFields.push("Inclusions & Sightseeing");
    }
    if (
      !stableJsonEqual(
        prevDetail.paymentCancellation ?? null,
        nextDetail.paymentCancellation ?? null
      ) ||
      !stableJsonEqual(
        prevDetail.termsConditions ?? [],
        nextDetail.termsConditions ?? []
      )
    ) {
      detailChanged = true;
      changedFields.push("Payment & Cancellation Policy");
    }
    if (prevDetail.removedFromLive && !nextDetail.removedFromLive) {
      detailChanged = true;
      changedFields.push("Restored on Live");
    }
  } else if (
    !stableJsonEqual(existing.highlights, nextPayload.highlights) ||
    !stableJsonEqual(existing.inclusions, nextPayload.inclusions)
  ) {
    detailChanged = true;
    changedFields.push("Highlights & Inclusions");
  }

  return {
    isNew: false,
    homeStatus: homeChanged ? "updated" : "unchanged",
    detailStatus: detailChanged ? "updated" : "unchanged",
    changedFields,
  };
}

function extractRemoteHeroImageCandidate(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  remotePkg: any
): string | null {
  if (!remotePkg || typeof remotePkg !== "object") return null;
  const candidate =
    remotePkg.image_url ??
    remotePkg.hero_image ??
    remotePkg.cover_image ??
    remotePkg.thumbnail_url ??
    remotePkg.banner_image ??
    remotePkg.photo_url ??
    null;
  return typeof candidate === "string" && candidate.trim()
    ? candidate.trim()
    : null;
}

async function resolveBrowserExecutable(): Promise<string> {
  for (const candidate of CHROME_CANDIDATES) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // try next browser path
    }
  }
  throw new Error(
    "Chrome/Edge executable not found. Set CHROME_PATH in .env to your chrome.exe path."
  );
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function parsePolicyLines(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        normalizeLabel(
          String(item ?? "")
            .replace(/^[\s•\-*]+/, "")
            .trim()
        )
      )
      .filter(Boolean);
  }
  if (typeof value !== "string") return [];
  return value
    .split(/\r?\n/)
    .map((line) =>
      normalizeLabel(
        line
          .replace(/^[\s•\-*]+/, "")
          .trim()
      )
    )
    .filter(Boolean);
}

function normalizeLabel(text: string): string {
  return text.replace(/Signature\s+(Combo|Saver|Popular|Premium)/gi, "Trusted $1");
}

function inferDestinationMeta(text: string): {
  slug: string;
  name: string;
  region: string;
  fallbackImage: string;
} {
  const lower = text.toLowerCase();
  if (
    lower.includes("pattaya") ||
    lower.includes("bangkok") ||
    lower.includes("phuket") ||
    lower.includes("krabi") ||
    lower.includes("thailand")
  ) {
    return {
      slug: "thailand",
      name: "Thailand",
      region: "Southeast Asia",
      fallbackImage: "/images/dest-thailand.jpg",
    };
  }
  if (lower.includes("japan") || lower.includes("osaka") || lower.includes("tokyo")) {
    return {
      slug: "japan",
      name: "Japan",
      region: "East Asia",
      fallbackImage: "/images/dest-japan.jpg",
    };
  }
  if (lower.includes("bali") || lower.includes("kuta") || lower.includes("ubud")) {
    return {
      slug: "bali",
      name: "Bali",
      region: "Indonesia",
      fallbackImage: "/images/dest-bali.jpg",
    };
  }
  if (lower.includes("kerala") || lower.includes("munnar") || lower.includes("alleppey")) {
    return {
      slug: "kerala-backwaters",
      name: "Kerala",
      region: "South India",
      fallbackImage: "/images/dest-kerala.jpg",
    };
  }
  if (lower.includes("singapore")) {
    return {
      slug: "singapore",
      name: "Singapore",
      region: "Southeast Asia",
      fallbackImage: "/images/dest-singapore.jpg",
    };
  }
  if (lower.includes("sri lanka") || lower.includes("kandy") || lower.includes("colombo")) {
    return {
      slug: "sri-lanka",
      name: "Sri Lanka",
      region: "Indian Ocean",
      fallbackImage: "/images/dest-srilanka.jpg",
    };
  }
  if (lower.includes("vietnam") || lower.includes("hanoi") || lower.includes("da nang") || lower.includes("phu quoc")) {
    return {
      slug: "vietnam",
      name: "Vietnam",
      region: "Southeast Asia",
      fallbackImage: "/images/dest-thailand.jpg",
    };
  }
  if (lower.includes("maldives") || lower.includes("male")) {
    return {
      slug: "maldives",
      name: "Maldives",
      region: "Indian Ocean",
      fallbackImage: "/images/dest-bali.jpg",
    };
  }
  if (lower.includes("dubai") || lower.includes("abu dhabi") || lower.includes("uae")) {
    return {
      slug: "dubai",
      name: "Dubai",
      region: "Middle East",
      fallbackImage: "/images/dest-singapore.jpg",
    };
  }
  if (lower.includes("malaysia") || lower.includes("kuala lumpur") || lower.includes("langkawi")) {
    return {
      slug: "malaysia",
      name: "Malaysia",
      region: "Southeast Asia",
      fallbackImage: "/images/dest-singapore.jpg",
    };
  }
  if (lower.includes("mauritius")) {
    return {
      slug: "mauritius",
      name: "Mauritius",
      region: "Indian Ocean",
      fallbackImage: "/images/dest-bali.jpg",
    };
  }
  if (lower.includes("bhutan") || lower.includes("paro") || lower.includes("thimphu")) {
    return {
      slug: "bhutan",
      name: "Bhutan",
      region: "Himalayas",
      fallbackImage: "/images/dest-ladakh.jpg",
    };
  }
  if (lower.includes("ladakh") || lower.includes("leh")) {
    return {
      slug: "ladakh-himalayas",
      name: "Ladakh & Himalayas",
      region: "North India",
      fallbackImage: "/images/dest-ladakh.jpg",
    };
  }
  if (lower.includes("jaipur") || lower.includes("udaipur") || lower.includes("rajasthan")) {
    return {
      slug: "udaipur-mewar",
      name: "Rajasthan",
      region: "North India",
      fallbackImage: "/images/hero-udaipur.jpg",
    };
  }
  return {
    slug: "udaipur-mewar",
    name: "India Classics",
    region: "India",
    fallbackImage: "/images/hero-udaipur.jpg",
  };
}

function parseCardDetails(card: ExtractedCard) {
  const lines = card.textLines.map((l) => l.trim()).filter(Boolean);
  const full = card.rawText;

  const badges: string[] = [];
  for (const line of lines) {
    if (
      /Available in Combo/i.test(line) ||
      /Solo Travel Special/i.test(line) ||
      /Christmas Departure Available/i.test(line) ||
      /Special December Prices/i.test(line)
    ) {
      badges.push(normalizeLabel(line));
    }
  }

  const titleLine =
    lines.find((l) => /\d+N\s+/i.test(l)) ??
    lines.find((l) => l.includes("|")) ??
    lines[0] ??
    `Curated Package ${card.externalId.slice(0, 6)}`;

  const nightsMatch = titleLine.match(/(\d+)\s*N\b/i);
  const nights = nightsMatch ? Number(nightsMatch[1]) : 5;
  const durationDays = nights + 1;

  const routeLine =
    lines.find(
      (l) =>
        l !== titleLine &&
        (l.includes(" + ") || l.includes("→")) &&
        !l.includes("|")
    ) ?? "";

  const travelWindow =
    lines.find((l) =>
      /(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}/i.test(l)
    ) ?? "";

  const flightInfo =
    lines.find((l) => /^From\s+/i.test(l) || /Flight/i.test(l)) ?? "";

  const moreCitiesMatch = full.match(/\+(\d+)\s+more\s+cities/i);
  const moreCitiesCount = moreCitiesMatch ? Number(moreCitiesMatch[1]) : 0;

  const hotelTier =
    lines.find((l) => /Star Hotels|★/i.test(l)) ?? "4 Star Hotels";

  const mealPlan = lines.find((l) => /All Meals Included/i.test(l)) ?? null;
  const sightseeingTag =
    lines.find((l) =>
      /Small Group|Private Sightseeing|Solo Travel friendly/i.test(l)
    ) ?? null;

  const seatsLeftMatch = full.match(/(?:Only\s+)?(\d+)\s+seats?\s+left/i);
  const seatsTotalMatch = full.match(/(\d+)\s+total/i);
  const seatsLeft = seatsLeftMatch ? Number(seatsLeftMatch[1]) : 20;
  const seatsTotal = seatsTotalMatch ? Number(seatsTotalMatch[1]) : 40;

  const seatDatesMatch = full.match(/Seats available on\s*([^\n₹]+)/i);
  const seatDates = seatDatesMatch ? seatDatesMatch[1].trim() : null;

  const priceMatch = full.match(/₹\s*([\d,]+)/);
  const pricePerGuest = priceMatch
    ? Number(priceMatch[1].replace(/,/g, ""))
    : 50000;

  const hasMultiplePlans =
    badges.some((b) => /Available in/i.test(b)) || /View Plans/i.test(full);

  const planMatch = full.match(
    /(?:Trusted|Signature|Curated)\s+(Combo|Saver|Popular|Premium)/i
  );
  let planTier = "Most Popular";
  if (planMatch) {
    const kind = planMatch[1].toLowerCase();
    if (kind === "combo") planTier = "Trusted Combo";
    else if (kind === "saver") planTier = "Trusted Saver";
    else if (kind === "popular") planTier = "Most Popular";
    else if (kind === "premium") planTier = "Grand Luxury";
  } else if (pricePerGuest >= 90000) {
    planTier = "Grand Luxury";
  } else if (pricePerGuest <= 48000) {
    planTier = "Trusted Saver";
  }

  const exCitySet = new Set<string>();
  const explicitExMatches = full.matchAll(/\bEx\s*-\s*([A-Z]{3})\b/gi);
  for (const m of explicitExMatches) {
    if (m[1]) exCitySet.add(`Ex-${m[1].toUpperCase()}`);
  }
  if (/Delhi/i.test(full)) exCitySet.add("Ex-DEL");
  if (/Mumbai/i.test(full)) exCitySet.add("Ex-BOM");
  if (/Bangalore|Bengaluru/i.test(full)) exCitySet.add("Ex-BLR");
  if (/Chennai/i.test(full)) exCitySet.add("Ex-MAA");
  if (/Hyderabad/i.test(full)) exCitySet.add("Ex-HYD");
  if (/Kolkata/i.test(full)) exCitySet.add("Ex-CCU");
  if (/Ahmedabad/i.test(full)) exCitySet.add("Ex-AMD");
  if (/Kochi|Cochin/i.test(full)) exCitySet.add("Ex-COK");
  const exCities = exCitySet.size > 0 ? Array.from(exCitySet) : ["Ex-DEL"];

  const destMeta = inferDestinationMeta(`${titleLine} ${routeLine}`);
  const category =
    destMeta.slug === "japan" || destMeta.slug === "singapore"
      ? "Cultural Immersion"
      : destMeta.slug === "sri-lanka"
      ? "Heritage & Palaces"
      : "Wellness & Backwaters";

  const cleanTitle = normalizeLabel(titleLine);
  const slug = slugify(`${cleanTitle}-${card.externalId.slice(0, 6)}`);

  return {
    externalId: card.externalId,
    sourceUrl: card.sourceUrl,
    slug,
    title: cleanTitle,
    subtitle: `${routeLine || destMeta.name} · ${travelWindow || `${nights} Nights`}`,
    category,
    planTier,
    exCities,
    routeLabel: routeLine || destMeta.name,
    travelWindow,
    flightInfo,
    moreCitiesCount,
    hotelTier,
    mealPlan,
    sightseeingTag,
    seatsLeft,
    seatsTotal,
    seatDates,
    badges,
    hasMultiplePlans,
    emiAvailable: /EMI available/i.test(full) || !hasMultiplePlans,
    durationDays,
    pricePerGuest,
    groupType: sightseeingTag ?? "Small Group of 10 people",
    destMeta,
  };
}

async function downloadImageToPublic(
  imageUrl: string,
  slugPrefix: string,
  cache: Map<string, string>
): Promise<{ path: string | null; newlyDownloaded: boolean }> {
  if (!imageUrl) return { path: null, newlyDownloaded: false };
  if (cache.has(imageUrl)) {
    return { path: cache.get(imageUrl) ?? null, newlyDownloaded: false };
  }

  const targetDir = path.join(process.cwd(), "public", "images", "synced");
  await fs.mkdir(targetDir, { recursive: true });

  if (imageUrl.startsWith("data:image/")) {
    const match = imageUrl.match(/^data:image\/(\w+);base64,(.+)$/);
    if (!match) return { path: null, newlyDownloaded: false };
    const ext = match[1] === "jpeg" ? "jpg" : match[1];
    const filename = `${slugPrefix}.${ext}`;
    await fs.writeFile(
      path.join(targetDir, filename),
      Buffer.from(match[2], "base64")
    );
    const publicPath = `/images/synced/${filename}`;
    cache.set(imageUrl, publicPath);
    return { path: publicPath, newlyDownloaded: true };
  }

  try {
    const resolvedUrl = imageUrl.startsWith("/")
      ? new URL(imageUrl, SOURCE_URL).toString()
      : imageUrl;
    const res = await fetch(resolvedUrl, {
      headers: { "User-Agent": "Mozilla/5.0 ElegantJourneysSync/1.0" },
    });
    if (!res.ok) return { path: null, newlyDownloaded: false };
    const contentType = res.headers.get("content-type") ?? "";
    let ext = "jpg";
    if (contentType.includes("webp")) ext = "webp";
    else if (contentType.includes("png")) ext = "png";
    else if (resolvedUrl.toLowerCase().includes(".webp")) ext = "webp";
    else if (resolvedUrl.toLowerCase().includes(".png")) ext = "png";

    const hash = crypto
      .createHash("sha1")
      .update(resolvedUrl)
      .digest("hex")
      .slice(0, 8);
    const filename = `${slugPrefix.slice(0, 46)}-${hash}.${ext}`;
    const bytes = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(path.join(targetDir, filename), bytes);
    const publicPath = `/images/synced/${filename}`;
    cache.set(imageUrl, publicPath);
    return { path: publicPath, newlyDownloaded: true };
  } catch {
    return { path: null, newlyDownloaded: false };
  }
}

function extractTextItem(value: unknown): string {
  if (typeof value === "string") return normalizeLabel(value.trim());
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const candidate =
      obj.label ?? obj.title ?? obj.name ?? obj.text ?? obj.description ?? "";
    if (typeof candidate === "string") {
      return normalizeLabel(candidate.trim());
    }
  }
  return "";
}

function mapTextArray(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  return arr.map(extractTextItem).filter(Boolean);
}

async function fetchRestJson<T>(
  restBase: string,
  apiKey: string,
  tableQuery: string
): Promise<T[]> {
  try {
    const res = await fetch(`${restBase}/${tableQuery}`, {
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as T[]) : [];
  } catch {
    return [];
  }
}

function mapExpertKey(destinationName: string): string {
  const lower = destinationName.toLowerCase();
  if (lower.includes("sri")) return "srilanka";
  if (lower.includes("japan")) return "japan";
  if (lower.includes("bali")) return "bali";
  if (lower.includes("kerala")) return "kerala";
  if (lower.includes("singapore")) return "singapore";
  if (lower.includes("phuket") || lower.includes("krabi") || lower.includes("pattaya") || lower.includes("thailand")) {
    return "thailand";
  }
  return "thailand";
}

async function mapHotelArray(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rawHotels: any[],
  slugPrefix: string,
  fallbackImg: string,
  imageCache: Map<string, string>
): Promise<{ hotels: HotelDetail[]; downloadedCount: number }> {
  let downloadedCount = 0;
  const hotels: HotelDetail[] = [];

  for (let i = 0; i < rawHotels.length; i++) {
    const h = rawHotels[i];
    if (!h) continue;
    let imgPath = fallbackImg;
    if (h.image) {
      const dl = await downloadImageToPublic(
        String(h.image),
        `${slugPrefix}-hotel-${i + 1}`,
        imageCache
      );
      if (dl.path) imgPath = dl.path;
      if (dl.newlyDownloaded) downloadedCount += 1;
    }

    hotels.push({
      location: String(h.location ?? ""),
      nights: Number(h.nights ?? 1),
      name: String(h.name ?? ""),
      star: Number(h.star ?? 4),
      roomType: String(h.roomType ?? "Deluxe Room"),
      meal: String(h.meal ?? "Bed & Breakfast"),
      image: imgPath,
      url: h.url ? String(h.url) : null,
    });
  }

  return { hotels, downloadedCount };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildCabHubMap(allCabPrices: any[]): Map<string, ConnectingCabDetail[]> {
  const cabsByHub = new Map<string, ConnectingCabDetail[]>();
  for (const cab of allCabPrices) {
    const hub = String(cab?.hub ?? "").trim().toUpperCase();
    if (!hub) continue;
    const list = cabsByHub.get(hub) ?? [];
    list.push({
      city: String(cab.city ?? ""),
      cityKey: String(cab.city_key ?? ""),
      hub,
      hubAirport: String(cab.hub_airport ?? `${hub} Airport`),
      oneWayHatchback: Number(cab.one_way_hatchback ?? 0),
      oneWaySedan: Number(cab.one_way_sedan ?? 0),
      oneWayXl: Number(cab.one_way_xl ?? 0),
      bothWaysHatchback: Number(cab.both_ways_hatchback ?? 0),
      bothWaysSedan: Number(cab.both_ways_sedan ?? 0),
      bothWaysXl: Number(cab.both_ways_xl ?? 0),
      bothWaysSedanSingle:
        cab.both_ways_sedan_single !== null &&
        cab.both_ways_sedan_single !== undefined
          ? Number(cab.both_ways_sedan_single)
          : null,
      bothWaysXlSingle:
        cab.both_ways_xl_single !== null && cab.both_ways_xl_single !== undefined
          ? Number(cab.both_ways_xl_single)
          : null,
    });
    cabsByHub.set(hub, list);
  }
  return cabsByHub;
}

const SOURCE_FETCH_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/javascript,text/javascript,*/*;q=0.9",
};

function extractHiddenPartnerIds(bundleJs: string): Set<string> {
  const hiddenIds = new Set<string>();
  const marker = "LISTING_GROUPS=";
  const idx = bundleJs.indexOf(marker);
  if (idx < 0) return hiddenIds;
  const slice = bundleJs.slice(idx + marker.length, idx + marker.length + 1200);
  const partnerBlockRegex = /partnerIds:\s*\[([^\]]*)\]/g;
  for (const m of slice.matchAll(partnerBlockRegex)) {
    const idMatches = m[1].matchAll(/["']([0-9a-f-]{36})["']/gi);
    for (const idMatch of idMatches) {
      hiddenIds.add(idMatch[1]);
    }
  }
  return hiddenIds;
}

async function discoverSourceCredentialsBrowserless(targetUrl: string): Promise<{
  restBase: string;
  restApiKey: string;
  hiddenIds: Set<string>;
  sourceOrigin: string;
}> {
  const parsedUrl = new URL(targetUrl);
  const sourceOrigin = parsedUrl.origin;

  const htmlRes = await fetch(sourceOrigin, {
    headers: SOURCE_FETCH_HEADERS,
    cache: "no-store",
  });
  if (!htmlRes.ok) {
    throw new Error(`Source HTML request failed (${htmlRes.status})`);
  }
  const html = await htmlRes.text();

  const scriptPaths = new Set<string>();
  for (const m of html.matchAll(/(?:src|href)=["']([^"']*assets\/[^"']+\.js)["']/gi)) {
    if (m[1]) scriptPaths.add(m[1]);
  }
  for (const m of html.matchAll(/<script[^>]+src=["']([^"']+\.js)["']/gi)) {
    if (m[1]) scriptPaths.add(m[1]);
  }

  let restBase: string | null = null;
  let restApiKey: string | null = null;
  const hiddenIds = new Set<string>();

  for (const scriptPath of scriptPaths) {
    const scriptUrl = new URL(scriptPath, sourceOrigin).toString();
    const jsRes = await fetch(scriptUrl, {
      headers: SOURCE_FETCH_HEADERS,
      cache: "no-store",
    });
    if (!jsRes.ok) continue;
    const js = await jsRes.text();

    if (!restBase) {
      const urlMatch = js.match(
        /https:\/\/[a-zA-Z0-9-]+\.(?:supabase\.co|lovable\.cloud)/
      );
      if (urlMatch?.[0]) {
        restBase = `${urlMatch[0]}/rest/v1`;
      }
    }
    if (!restApiKey) {
      const keyMatch = js.match(
        /sb_publishable_[A-Za-z0-9_-]{10,}|eyJ[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{20,}/
      );
      if (keyMatch?.[0]) {
        restApiKey = keyMatch[0];
      }
    }
    for (const hid of extractHiddenPartnerIds(js)) {
      hiddenIds.add(hid);
    }

    if (restBase && restApiKey) break;
  }

  if (!restBase || !restApiKey) {
    throw new Error(
      "Could not discover source REST endpoint and API key from frontend bundle."
    );
  }

  return { restBase, restApiKey, hiddenIds, sourceOrigin };
}

function formatCompactCardDates(dates: Array<{ date: string; seatsLeft: number; status: string }>): string | null {
  const openDates = dates
    .filter((d) => d.status !== "closed" && d.seatsLeft > 0)
    .map((d) => d.date)
    .sort();
  if (openDates.length === 0) return null;

  const formatted = openDates.slice(0, 4).map((iso) => {
    const dt = new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(dt.getTime())) return iso;
    const day = dt.getUTCDate();
    const mon = dt.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
    return `${day} ${mon}`;
  });
  return openDates.length > 4
    ? `Seats available on ${formatted.join(", ")} +${openDates.length - 4} more`
    : `Seats available on ${formatted.join(", ")}`;
}

async function fetchCardsBrowserless(
  restBase: string,
  restApiKey: string,
  sourceOrigin: string,
  hiddenIds: Set<string>
): Promise<ExtractedCard[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type AnyRow = Record<string, any>;

  const [
    liveDepartures,
    allImages,
    allDates,
    allPlans,
    allPlanPricing,
    allPaxPricing,
    allHotelPricing,
    allFlights,
    allPickups,
    allCabs,
  ] = await Promise.all([
    fetchRestJson<AnyRow>(
      restBase,
      restApiKey,
      "fixed_departures?select=*&status=eq.live&order=display_order.asc"
    ),
    fetchRestJson<AnyRow>(
      restBase,
      restApiKey,
      "fd_images?select=fixed_departure_id,image_url,alt_text,image_type,display_order&order=display_order.asc"
    ),
    fetchRestJson<AnyRow>(
      restBase,
      restApiKey,
      "departure_dates?select=fixed_departure_id,departure_date,total_seats,seats_left,status,price_per_person&order=departure_date.asc"
    ),
    fetchRestJson<AnyRow>(
      restBase,
      restApiKey,
      "fd_plans?select=fixed_departure_id,plan_code,label,tagline,is_default,display_order,is_active&is_active=eq.true&order=display_order.asc"
    ),
    fetchRestJson<AnyRow>(
      restBase,
      restApiKey,
      "fd_plan_pricing?select=fixed_departure_id,plan_code,pax_type,applies_on_date,price_delta&pax_type=like.adult*"
    ),
    fetchRestJson<AnyRow>(
      restBase,
      restApiKey,
      "pax_pricing?select=fixed_departure_id,pax_type,price_per_person"
    ),
    fetchRestJson<AnyRow>(
      restBase,
      restApiKey,
      "hotel_pricing?select=fixed_departure_id,price_per_person"
    ),
    fetchRestJson<AnyRow>(
      restBase,
      restApiKey,
      "flight_segments?select=fixed_departure_id,direction,leg_order,origin_city,airline,is_active&is_active=eq.true&order=leg_order.asc"
    ),
    fetchRestJson<AnyRow>(
      restBase,
      restApiKey,
      "pickup_options?select=fixed_departure_id,city_label,is_default,display_order&order=display_order.asc"
    ),
    fetchRestJson<AnyRow>(
      restBase,
      restApiKey,
      "connecting_cab_prices?select=hub,city,city_key,is_active&is_active=eq.true"
    ),
  ]);

  const imagesByFd = new Map<string, AnyRow[]>();
  for (const row of allImages) {
    const fdId = String(row.fixed_departure_id ?? "");
    if (!fdId) continue;
    const list = imagesByFd.get(fdId) ?? [];
    list.push(row);
    imagesByFd.set(fdId, list);
  }

  const datesByFd = new Map<string, AnyRow[]>();
  for (const row of allDates) {
    const fdId = String(row.fixed_departure_id ?? "");
    if (!fdId) continue;
    const list = datesByFd.get(fdId) ?? [];
    list.push(row);
    datesByFd.set(fdId, list);
  }

  const plansByFd = new Map<string, AnyRow[]>();
  for (const row of allPlans) {
    const fdId = String(row.fixed_departure_id ?? "");
    if (!fdId) continue;
    const list = plansByFd.get(fdId) ?? [];
    list.push(row);
    plansByFd.set(fdId, list);
  }

  const planPricingByFd = new Map<string, AnyRow[]>();
  for (const row of allPlanPricing) {
    const fdId = String(row.fixed_departure_id ?? "");
    if (!fdId) continue;
    const list = planPricingByFd.get(fdId) ?? [];
    list.push(row);
    planPricingByFd.set(fdId, list);
  }

  const paxMinByFd = new Map<string, number>();
  for (const row of allPaxPricing) {
    const fdId = String(row.fixed_departure_id ?? "");
    const paxType = String(row.pax_type ?? "");
    const price = Number(row.price_per_person ?? 0);
    if (!fdId || !paxType.startsWith("adult_") || !Number.isFinite(price) || price <= 0) {
      continue;
    }
    const prev = paxMinByFd.get(fdId);
    if (prev === undefined || price < prev) paxMinByFd.set(fdId, price);
  }

  const hotelMinByFd = new Map<string, number>();
  for (const row of allHotelPricing) {
    const fdId = String(row.fixed_departure_id ?? "");
    const price = Number(row.price_per_person ?? 0);
    if (!fdId || !Number.isFinite(price) || price <= 0) continue;
    const prev = hotelMinByFd.get(fdId);
    if (prev === undefined || price < prev) hotelMinByFd.set(fdId, price);
  }

  const onwardFlightByFd = new Map<string, AnyRow>();
  for (const row of allFlights) {
    const fdId = String(row.fixed_departure_id ?? "");
    if (!fdId || row.direction === "return") continue;
    if (!onwardFlightByFd.has(fdId)) onwardFlightByFd.set(fdId, row);
  }

  const pickupsByFd = new Map<string, AnyRow[]>();
  for (const row of allPickups) {
    const fdId = String(row.fixed_departure_id ?? "");
    if (!fdId) continue;
    const list = pickupsByFd.get(fdId) ?? [];
    list.push(row);
    pickupsByFd.set(fdId, list);
  }

  const cabCountByHub = new Map<string, number>();
  for (const row of allCabs) {
    const hub = String(row.hub ?? "").trim().toUpperCase();
    if (!hub) continue;
    cabCountByHub.set(hub, (cabCountByHub.get(hub) ?? 0) + 1);
  }

  const cards: ExtractedCard[] = [];

  for (const dep of liveDepartures) {
    const externalId = String(dep.id ?? "").trim();
    if (!externalId || hiddenIds.has(externalId)) continue;

    const imgs = imagesByFd.get(externalId) ?? [];
    const cardImg =
      imgs.find((img) => img.image_type === "card" && img.image_url) ??
      imgs.find((img) => Number(img.display_order) === 1 && img.image_url) ??
      imgs.find((img) => Boolean(img.image_url));
    const imageUrl = cardImg?.image_url ? String(cardImg.image_url) : null;

    const depDates = (datesByFd.get(externalId) ?? []).map((d) => ({
      date: String(d.departure_date ?? ""),
      totalSeats: Number(d.total_seats ?? 0),
      seatsLeft: Math.max(0, Number(d.seats_left ?? 0)),
      status: String(d.status ?? "open"),
      pricePerPerson: Number(d.price_per_person ?? 0),
    }));

    const seatsLeft = depDates.reduce((sum, d) => sum + d.seatsLeft, 0);
    const seatsTotal = depDates.reduce((sum, d) => sum + d.totalSeats, 0);
    const seatDatesLine = formatCompactCardDates(depDates);

    const openDateMinPrice = depDates
      .filter((d) => d.status === "open" && d.pricePerPerson > 0)
      .reduce<number | null>((min, d) => (min === null || d.pricePerPerson < min ? d.pricePerPerson : min), null);
    const anyDateMinPrice = depDates
      .filter((d) => d.pricePerPerson > 0)
      .reduce<number | null>((min, d) => (min === null || d.pricePerPerson < min ? d.pricePerPerson : min), null);

    const baseMinPrice =
      paxMinByFd.get(externalId) ??
      hotelMinByFd.get(externalId) ??
      openDateMinPrice ??
      anyDateMinPrice ??
      50000;

    const plans = plansByFd.get(externalId) ?? [];
    const planPricingRows = planPricingByFd.get(externalId) ?? [];
    let bestPlanPrice = baseMinPrice;
    let bestPlanCode = "";
    if (plans.length > 0 && planPricingRows.length > 0) {
      let lowest = Number.POSITIVE_INFINITY;
      for (const pl of plans) {
        const code = String(pl.plan_code ?? "");
        const matchingRows = planPricingRows.filter((r) => String(r.plan_code ?? "") === code);
        if (matchingRows.length === 0) continue;
        const minDelta = matchingRows.reduce((m, r) => Math.min(m, Number(r.price_delta ?? 0)), 0);
        const candidate = Math.max(0, baseMinPrice + minDelta);
        if (candidate > 0 && candidate < lowest) {
          lowest = candidate;
          bestPlanPrice = candidate;
          bestPlanCode = code;
        }
      }
    }

    const firstFlight = onwardFlightByFd.get(externalId);
    const cardFromLabel = dep.card_from_label ? String(dep.card_from_label).trim() : "";
    const flightLine = cardFromLabel
      ? cardFromLabel
      : dep.has_flight && firstFlight?.origin_city
      ? `From ${firstFlight.origin_city}${firstFlight.airline ? ` - ${firstFlight.airline} Flight` : ""}`
      : "";

    const extraPickupCount = Math.max(
      0,
      (pickupsByFd.get(externalId) ?? []).filter((p) => !p.is_default).length
    );
    const hub = String(dep.connecting_cab_hub ?? "").trim().toUpperCase();
    const moreCitiesCount = extraPickupCount + (hub ? cabCountByHub.get(hub) ?? 0 : 0);

    const pillLabel = dep.card_pill_label ? String(dep.card_pill_label).trim() : "";
    const title = String(dep.title ?? "").trim();
    const route = String(dep.route || dep.destination || "").trim();
    const travelWindow = String(dep.departure_period ?? "").trim();
    const hotelTier = String(dep.card_hotel_rating ?? "4 Star Hotels").trim();
    const mealPlan = dep.card_meals_label ? String(dep.card_meals_label).trim() : "";
    const sightseeingTag = dep.card_group_label
      ? String(dep.card_group_label).trim()
      : dep.private_sightseeing
      ? "Private Sightseeing"
      : "";

    const textLines = [
      pillLabel,
      route,
      title,
      travelWindow,
      flightLine,
      moreCitiesCount > 0 ? `+${moreCitiesCount} more cities` : "",
      hotelTier,
      mealPlan,
      sightseeingTag,
      `${seatsLeft} seats left`,
      `${seatsTotal} total`,
      seatDatesLine ?? "",
      `₹${Math.round(bestPlanPrice).toLocaleString("en-IN")}`,
      plans.length > 1 ? "View Plans" : "EMI available",
      bestPlanCode ? `Trusted ${bestPlanCode}` : "",
    ].filter(Boolean);

    const sourceUrl = `${sourceOrigin}/departure/${externalId}${
      bestPlanCode ? `?plan=${encodeURIComponent(bestPlanCode)}` : ""
    }`;

    cards.push({
      externalId,
      sourceUrl,
      imageUrl,
      textLines,
      rawText: textLines.join("\n"),
    });
  }

  return cards;
}

async function captureSourceSession(
  targetUrl: string,
  collectCards: boolean
): Promise<{
  restBase: string | null;
  restApiKey: string | null;
  cards: ExtractedCard[];
}> {
  let browserlessError: string | null = null;
  try {
    const { restBase, restApiKey, hiddenIds, sourceOrigin } =
      await discoverSourceCredentialsBrowserless(targetUrl);

    if (!collectCards) {
      return { restBase, restApiKey, cards: [] };
    }

    const cards = await fetchCardsBrowserless(
      restBase,
      restApiKey,
      sourceOrigin,
      hiddenIds
    );
    if (cards.length > 0) {
      return { restBase, restApiKey, cards };
    }
    browserlessError = "Browserless query returned 0 live packages.";
  } catch (err) {
    browserlessError =
      err instanceof Error ? err.message : "Browserless sync failed";
  }

  let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;
  try {
    let executablePath: string;
    try {
      executablePath = await resolveBrowserExecutable();
    } catch (browserErr) {
      const browserMsg =
        browserErr instanceof Error
          ? browserErr.message
          : "Chrome/Edge executable not found.";
      throw new Error(
        `Direct API sync unavailable (${browserlessError}) and fallback browser missing (${browserMsg})`
      );
    }
    browser = await puppeteer.launch({
      executablePath,
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 960 });

    let restBase: string | null = null;
    let restApiKey: string | null = null;

    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("/rest/v1/") && !restApiKey) {
        const headers = req.headers();
        const key = headers["apikey"] || headers["Apikey"];
        if (key) {
          restApiKey = key;
          restBase = url.split("/rest/v1/")[0] + "/rest/v1";
        }
      }
    });

    await page.goto(targetUrl, { waitUntil: "networkidle2", timeout: 45000 });

    if (!collectCards) {
      await new Promise((r) => setTimeout(r, 800));
      return { restBase, restApiKey, cards: [] };
    }

    await page.waitForSelector('a[href*="/departure/"]', { timeout: 25000 });

    await page.evaluate(async () => {
      window.scrollTo(0, document.body.scrollHeight / 2);
      await new Promise((r) => setTimeout(r, 700));
      window.scrollTo(0, document.body.scrollHeight);
      await new Promise((r) => setTimeout(r, 700));
    });

    const cards = await page.evaluate(() => {
      const anchors = Array.from(
        document.querySelectorAll<HTMLAnchorElement>('a[href*="/departure/"]')
      );
      const seen = new Set<string>();
      const results: ExtractedCard[] = [];

      for (const anchor of anchors) {
        const href = anchor.getAttribute("href") ?? "";
        const idMatch = href.match(/\/departure\/([a-zA-Z0-9-]+)/);
        if (!idMatch) continue;
        const externalId = idMatch[1];
        if (seen.has(externalId)) continue;
        seen.add(externalId);

        const cardRoot =
          anchor.closest("article, div[class*='card'], div[class*='rounded']") ??
          anchor;
        const img =
          anchor.querySelector("img") ?? cardRoot.querySelector("img");
        const imageUrl = img?.currentSrc || img?.getAttribute("src") || null;

        const rawText = (cardRoot.textContent ?? anchor.textContent ?? "").trim();
        const innerText =
          (cardRoot as HTMLElement).innerText ?? anchor.innerText ?? rawText;
        const textLines = innerText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);

        results.push({
          externalId,
          sourceUrl: new URL(href, window.location.origin).toString(),
          imageUrl,
          textLines,
          rawText: innerText,
        });
      }

      return results;
    });

    return { restBase, restApiKey, cards };
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}

async function buildPackageDetailData(params: {
  depId: string;
  slug: string;
  title: string;
  durationDays: number;
  pricePerGuest: number;
  localHeroImage: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  remotePkg: any;
  restBase: string;
  restApiKey: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  expertsByKey: Map<string, any>;
  cabsByHub: Map<string, ConnectingCabDetail[]>;
  imageCache: Map<string, string>;
}): Promise<{ detailData: PackageDetailData; downloadedCount: number }> {
  const {
    depId,
    slug,
    title,
    durationDays,
    pricePerGuest,
    localHeroImage,
    remotePkg,
    restBase,
    restApiKey,
    expertsByKey,
    cabsByHub,
    imageCache,
  } = params;

  let downloadedCount = 0;

  const [
    rawFlights,
    rawDates,
    rawPax,
    rawPlans,
    rawPlanPricing,
    rawPickups,
    rawAddons,
    rawComparison,
  ] = await Promise.all([
    fetchRestJson<Record<string, unknown>>(
      restBase,
      restApiKey,
      `flight_segments?select=*&fixed_departure_id=eq.${depId}&is_active=eq.true&order=leg_order.asc`
    ),
    fetchRestJson<Record<string, unknown>>(
      restBase,
      restApiKey,
      `departure_dates?select=*&fixed_departure_id=eq.${depId}&order=departure_date.asc`
    ),
    fetchRestJson<Record<string, unknown>>(
      restBase,
      restApiKey,
      `pax_pricing?select=*&fixed_departure_id=eq.${depId}`
    ),
    fetchRestJson<Record<string, unknown>>(
      restBase,
      restApiKey,
      `fd_plans?select=*&fixed_departure_id=eq.${depId}&is_active=eq.true&order=display_order.asc`
    ),
    fetchRestJson<Record<string, unknown>>(
      restBase,
      restApiKey,
      `fd_plan_pricing?select=*&fixed_departure_id=eq.${depId}`
    ),
    fetchRestJson<Record<string, unknown>>(
      restBase,
      restApiKey,
      `pickup_options?select=*&fixed_departure_id=eq.${depId}&order=display_order.asc`
    ),
    fetchRestJson<Record<string, unknown>>(
      restBase,
      restApiKey,
      `package_addons?select=*&fixed_departure_id=eq.${depId}&is_active=eq.true&order=display_order.asc`
    ),
    fetchRestJson<Record<string, unknown>>(
      restBase,
      restApiKey,
      `departure_price_comparison?select=*&departure_id=eq.${depId}&limit=1`
    ),
  ]);

  const flightSegments: FlightSegmentDetail[] = [];
  for (const f of rawFlights) {
    const flightNoStr = String(f.flight_no ?? "");
    const airlineStr = String(f.airline ?? "");
    const codeMatch = flightNoStr.trim().match(/^([A-Z0-9]{2})\b/i);
    const inferredByName = airlineStr.toLowerCase().includes("indigo")
      ? "6E"
      : airlineStr.toLowerCase().includes("air india")
      ? "AI"
      : airlineStr.toLowerCase().includes("akasa")
      ? "QP"
      : airlineStr.toLowerCase().includes("singapore")
      ? "SQ"
      : airlineStr.toLowerCase().includes("malaysia")
      ? "MH"
      : airlineStr.toLowerCase().includes("vietjet")
      ? "VJ"
      : airlineStr.toLowerCase().includes("srilankan")
      ? "UL"
      : "";
    const airlineCode = (codeMatch?.[1] || inferredByName).toUpperCase();
    let airlineLogo: string | null = null;
    if (airlineCode) {
      const logoRes = await downloadImageToPublic(
        `https://pics.avs.io/120/48/${airlineCode}.png`,
        `airline-${airlineCode.toLowerCase()}`,
        imageCache
      );
      if (logoRes.path) airlineLogo = logoRes.path;
      if (logoRes.newlyDownloaded) downloadedCount += 1;
    }

    flightSegments.push({
      direction: f.direction === "return" ? "return" : "onward",
      legOrder: Number(f.leg_order ?? 1),
      airline: airlineStr,
      flightNo: flightNoStr,
      fromLabel: String(f.from_label ?? ""),
      toLabel: String(f.to_label ?? ""),
      timeLabel: String(f.time_label ?? ""),
      depTime: String(f.dep_time ?? ""),
      depTz: String(f.dep_tz ?? ""),
      arrTime: String(f.arr_time ?? ""),
      arrTz: String(f.arr_tz ?? ""),
      note: f.note ? String(f.note) : null,
      legOffsetDays: Number(f.leg_offset_days ?? 0),
      appliesOnDates:
        Array.isArray(f.applies_on_dates) && f.applies_on_dates.length > 0
          ? f.applies_on_dates.map(String)
          : null,
      airlineCode,
      airlineLogo,
    });
  }

  const paxByDate = new Map<string, Record<string, number>>();
  for (const px of rawPax) {
    const d = String(px.applies_on_date ?? "default");
    const existing = paxByDate.get(d) ?? {};
    existing[String(px.pax_type)] = Number(px.price_per_person ?? 0);
    paxByDate.set(d, existing);
  }

  const departureDates: DepartureDateDetail[] = rawDates.map((d) => {
    const dateStr = String(d.departure_date ?? "");
    return {
      date: dateStr,
      status: String(d.status ?? "open"),
      seatsLeft: Number(d.seats_left ?? 0),
      totalSeats: Number(d.total_seats ?? 0),
      pricePerPerson: Number(d.price_per_person ?? pricePerGuest),
      paxPricing: paxByDate.get(dateStr) ?? paxByDate.get("default") ?? {},
    };
  });

  const baseHotelsRaw = Array.isArray(remotePkg.hotels_meal_plan)
    ? remotePkg.hotels_meal_plan
    : [];
  const baseHotelRes = await mapHotelArray(
    baseHotelsRaw,
    slug,
    localHeroImage,
    imageCache
  );
  downloadedCount += baseHotelRes.downloadedCount;

  const planDeltaIndex = new Map<
    string,
    Record<string, Record<string, number>>
  >();
  for (const pp of rawPlanPricing) {
    const pCode = String(pp.plan_code ?? "");
    const dStr = String(pp.applies_on_date ?? "default");
    const paxType = String(pp.pax_type ?? "adult_2");
    const delta = Number(pp.price_delta ?? 0);
    const byDate = planDeltaIndex.get(pCode) ?? {};
    const byPax = byDate[dStr] ?? {};
    byPax[paxType] = delta;
    byDate[dStr] = byPax;
    planDeltaIndex.set(pCode, byDate);
  }

  const plans: PlanDetail[] = [];
  for (const p of rawPlans) {
    const code = String(p.plan_code ?? "");
    const planHotelsRaw = Array.isArray(p.hotels) ? p.hotels : null;
    let planHotels: HotelDetail[] | null = null;
    if (planHotelsRaw) {
      const ph = await mapHotelArray(
        planHotelsRaw,
        `${slug}-${code}`,
        localHeroImage,
        imageCache
      );
      planHotels = ph.hotels;
      downloadedCount += ph.downloadedCount;
    }

    const priceDeltaByDate = planDeltaIndex.get(code) ?? {};
    const firstDateKey = Object.keys(priceDeltaByDate)[0];
    const defaultDelta =
      firstDateKey && priceDeltaByDate[firstDateKey]
        ? priceDeltaByDate[firstDateKey].adult_2 ??
          priceDeltaByDate[firstDateKey].adult_1 ??
          0
        : 0;

    const rawCompare =
      (p.extra_compare_rows as Record<string, unknown>) ?? {};
    const compareRows: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawCompare)) {
      compareRows[k] = normalizeLabel(String(v ?? ""));
    }

    plans.push({
      code,
      name: normalizeLabel(String(p.label ?? code)),
      tagline: normalizeLabel(String(p.tagline ?? "")),
      badge: p.badge ? normalizeLabel(String(p.badge)) : null,
      isDefault: Boolean(p.is_default),
      includesFlights: Boolean(p.includes_flights),
      includesStay: Boolean(p.includes_stay),
      sightseeing: mapTextArray(p.sightseeing),
      extras: mapTextArray(p.extras),
      compareRows,
      inclusions: mapTextArray(p.inclusions),
      exclusions: mapTextArray(p.exclusions),
      hotels: planHotels,
      itinerary: Array.isArray(p.itinerary)
        ? (p.itinerary as ItineraryDayDetail[])
        : null,
      priceDeltaByDate,
      defaultDelta,
    });
  }

  const pickupOptions: PickupOptionDetail[] = rawPickups.map((pu) => ({
    cityCode: String(pu.city_code ?? ""),
    cityLabel: String(pu.city_label ?? ""),
    addOnPrice: Number(pu.add_on_price ?? 0),
    isDefault: Boolean(pu.is_default),
    note: pu.note ? String(pu.note) : null,
    transferType: pu.transfer_type ? String(pu.transfer_type) : null,
    airline: pu.airline ? String(pu.airline) : null,
    onwardFlightNo: pu.onward_flight_no ? String(pu.onward_flight_no) : null,
    onwardDep: pu.onward_dep ? String(pu.onward_dep) : null,
    onwardArr: pu.onward_arr ? String(pu.onward_arr) : null,
    returnFlightNo: pu.return_flight_no ? String(pu.return_flight_no) : null,
    returnDep: pu.return_dep ? String(pu.return_dep) : null,
    returnArr: pu.return_arr ? String(pu.return_arr) : null,
    addOnPriceRules: Array.isArray(pu.add_on_price_rules)
      ? pu.add_on_price_rules.map((r: Record<string, unknown>) => ({
          from: String(r.from ?? ""),
          price: Number(r.price ?? 0),
        }))
      : null,
  }));

  const cabHub = remotePkg.connecting_cab_hub
    ? String(remotePkg.connecting_cab_hub).trim().toUpperCase()
    : null;
  const connectingCabs = cabHub ? cabsByHub.get(cabHub) ?? [] : [];

  const addons: AddonDetail[] = rawAddons.map((a) => ({
    code: String(a.addon_code ?? ""),
    title: String(a.title ?? ""),
    pricePerPerson: Number(a.price_per_person ?? 0),
    inclusions: mapTextArray(a.inclusions),
    subtitle: a.subtitle ? String(a.subtitle) : null,
    type: String(a.type ?? "paid_addon"),
  }));

  const comp = rawComparison[0];
  const priceComparison: PriceComparisonDetail | null = comp
    ? {
        flightsMarketPrice: Number(comp.flights_market_price ?? 0),
        hotelsMarketPrice: Number(comp.hotels_market_price ?? 0),
        sightseeingMarketPrice: Number(comp.sightseeing_market_price ?? 0),
        totalMarketPrice: Number(comp.total_market_price ?? 0),
        packagePrice: Number(comp.package_price ?? 0),
        totalSavings: Number(comp.total_savings ?? 0),
        savingsPercent: Number(comp.savings_percent ?? 0),
      }
    : null;

  const expertKey = mapExpertKey(`${remotePkg.destination ?? ""} ${title}`);
  const rawExp = expertsByKey.get(expertKey);
  let expert: ExpertDetail | null = null;
  if (rawExp) {
    let expImg = localHeroImage;
    if (rawExp.image_url) {
      const dl = await downloadImageToPublic(
        String(rawExp.image_url),
        `expert-${expertKey}`,
        imageCache
      );
      if (dl.path) expImg = dl.path;
      if (dl.newlyDownloaded) downloadedCount += 1;
    }
    expert = {
      name: String(rawExp.name ?? "Travel Specialist"),
      roleTitle: String(rawExp.role_title ?? "Destination Expert"),
      phone: String(rawExp.phone ?? ""),
      email: "sales@elegantjourneys.in",
      image: expImg,
    };
  }

  const itineraryDays: ItineraryDayDetail[] = Array.isArray(remotePkg.itinerary)
    ? remotePkg.itinerary.map((d: Record<string, unknown>) => ({
        day: Number(d.day ?? 1),
        title: String(d.title ?? ""),
        activities: mapTextArray(d.activities),
      }))
    : [];

  const rawPaymentCancellation =
    remotePkg.payment_cancellation &&
    typeof remotePkg.payment_cancellation === "object"
      ? (remotePkg.payment_cancellation as Record<string, unknown>)
      : null;

  const paymentTerms = parsePolicyLines(
    rawPaymentCancellation?.paymentTerms ??
      rawPaymentCancellation?.payment_policy
  );
  const cancellationPolicy = parsePolicyLines(
    rawPaymentCancellation?.cancellationPolicy ??
      rawPaymentCancellation?.cancellation_policy
  );
  const refundPolicy = parsePolicyLines(
    rawPaymentCancellation?.refundPolicy ??
      rawPaymentCancellation?.refund_policy
  );

  const paymentCancellation: PaymentCancellationDetail | null =
    paymentTerms.length > 0 ||
    cancellationPolicy.length > 0 ||
    refundPolicy.length > 0
      ? {
          paymentTerms,
          cancellationPolicy,
          ...(refundPolicy.length > 0 ? { refundPolicy } : {}),
        }
      : null;

  const termsConditions = parsePolicyLines(remotePkg.terms_conditions);

  const detailData: PackageDetailData = {
    fdCode: remotePkg.fd_code ? String(remotePkg.fd_code) : undefined,
    heroTitle: remotePkg.hero_title
      ? normalizeLabel(String(remotePkg.hero_title))
      : title,
    heroDurationLine: remotePkg.hero_duration_line
      ? String(remotePkg.hero_duration_line)
      : `${durationDays - 1} Nights / ${durationDays} Days`,
    heroHighlights: Array.isArray(remotePkg.hero_highlights)
      ? remotePkg.hero_highlights.map((hh: Record<string, unknown>) => ({
          icon: String(hh.icon ?? "check"),
          label: String(hh.label ?? ""),
        }))
      : [],
    nights: Number(remotePkg.nights ?? Math.max(1, durationDays - 1)),
    whyFlights:
      remotePkg.why_notes &&
      Array.isArray((remotePkg.why_notes as Record<string, unknown>).flights)
        ? (
            (remotePkg.why_notes as Record<string, unknown>).flights as Record<
              string,
              unknown
            >[]
          ).map((wf) => ({
            icon: String(wf.icon ?? "check"),
            text: String(wf.text ?? ""),
          }))
        : [],
    minPax: Number(remotePkg.min_pax ?? 2),
    childWbLabel: remotePkg.child_wb_age_label
      ? String(remotePkg.child_wb_age_label)
      : "Up to 9 Years",
    childWobLabel: remotePkg.child_wob_age_label
      ? String(remotePkg.child_wob_age_label)
      : "Up to 9 Years",
    plans,
    flightSegments: dedupeSyncFlightSegments(flightSegments),
    hotels: baseHotelRes.hotels,
    departureDates,
    pickupOptions,
    connectingCabHub: cabHub,
    connectingCabs,
    addons,
    sightseeingList: mapTextArray(remotePkg.sightseeing_list),
    inclusions: mapTextArray(remotePkg.inclusions_list),
    exclusions: mapTextArray(remotePkg.exclusions_list),
    priceComparison,
    expert,
    itineraryDays,
    paymentCancellation,
    ...(termsConditions.length > 0 ? { termsConditions } : {}),
  };

  return { detailData, downloadedCount };
}

export async function syncTrustedGetaways(
  onProgress?: (event: SyncProgressEvent) => void
): Promise<SyncResult> {
  const log = await prisma.syncLog.create({
    data: {
      sourceUrl: SOURCE_URL,
      syncScope: "ALL",
      status: "RUNNING",
    },
  });

  onProgress?.({
    type: "stage",
    stage: "init",
    message: "Connecting to live source catalog...",
    current: 0,
    total: 0,
    percent: 4,
  });

  try {
    const { restBase, restApiKey, cards } = await captureSourceSession(
      SOURCE_URL,
      true
    );

    onProgress?.({
      type: "stage",
      stage: "fetching",
      message: `Found ${cards.length} package(s) on source site. Loading plan & departure tables...`,
      current: 0,
      total: cards.length,
      percent: 12,
    });

    // Fetch bulk REST datasets when restBase & restApiKey were captured
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const remoteById = new Map<string, any>();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const expertsByKey = new Map<string, any>();
    let cabsByHub = new Map<string, ConnectingCabDetail[]>();

    if (restBase && restApiKey) {
      const [allDeps, allExperts, allCabPrices] = await Promise.all([
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchRestJson<any>(restBase, restApiKey, "fixed_departures?select=*"),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchRestJson<any>(restBase, restApiKey, "destination_experts?select=*"),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchRestJson<any>(
          restBase,
          restApiKey,
          "connecting_cab_prices?select=*&is_active=eq.true&order=display_order.asc"
        ),
      ]);
      for (const row of allDeps) {
        if (row?.id) remoteById.set(String(row.id), row);
      }
      for (const exp of allExperts) {
        if (exp?.expert_key) expertsByKey.set(String(exp.expert_key), exp);
      }
      cabsByHub = buildCabHubMap(allCabPrices);
    }

    const imageCache = new Map<string, string>();
    const syncedExternalIds: string[] = [];
    const updatedSlugs: string[] = [];
    let packagesSynced = 0;
    let imagesDownloaded = 0;
    let homeUpdatedCount = 0;
    let detailUpdatedCount = 0;
    let createdCount = 0;
    let unchangedCount = 0;
    let removedCount = 0;

    for (let idx = 0; idx < cards.length; idx++) {
      const card = cards[idx];
      const parsed = parseCardDetails(card);
      const total = cards.length;
      const startPercent = Math.min(94, 14 + Math.round((idx / Math.max(1, total)) * 80));

      onProgress?.({
        type: "package",
        stage: "syncing",
        message: `Checking ${parsed.title} (${idx + 1}/${total})...`,
        current: idx + 1,
        total,
        percent: startPercent,
        packageSlug: parsed.slug,
        packageTitle: parsed.title,
        homeStatus: "syncing",
        detailStatus: "syncing",
        changedFields: [],
      });

      const destination = await prisma.destination.upsert({
        where: { slug: parsed.destMeta.slug },
        update: {},
        create: {
          slug: parsed.destMeta.slug,
          name: parsed.destMeta.name,
          region: parsed.destMeta.region,
          tagline: `Curated departures & boutique stays across ${parsed.destMeta.name}.`,
          description: `Explore vetted luxury packages and confirmed flights to ${parsed.destMeta.name}.`,
          heroImage: parsed.destMeta.fallbackImage,
          bestSeason: parsed.travelWindow || "Year-round",
          featured: true,
          sortOrder: 10,
        },
      });

      const remotePkg = remoteById.get(parsed.externalId);
      const effectiveSourceImgUrl =
        card.imageUrl || extractRemoteHeroImageCandidate(remotePkg);

      let localHeroImage = parsed.destMeta.fallbackImage;
      if (effectiveSourceImgUrl) {
        const dl = await downloadImageToPublic(
          effectiveSourceImgUrl,
          parsed.slug,
          imageCache
        );
        if (dl.path) localHeroImage = dl.path;
        if (dl.newlyDownloaded) imagesDownloaded += 1;
      }

      // Build rich PackageDetailData from REST tables if available
      let detailData: PackageDetailData | null = null;

      if (restBase && restApiKey && remotePkg) {
        const built = await buildPackageDetailData({
          depId: parsed.externalId,
          slug: parsed.slug,
          title: parsed.title,
          durationDays: parsed.durationDays,
          pricePerGuest: parsed.pricePerGuest,
          localHeroImage,
          remotePkg,
          restBase,
          restApiKey,
          expertsByKey,
          cabsByHub,
          imageCache,
        });
        detailData = built.detailData;
        imagesDownloaded += built.downloadedCount;
      }

      const simpleItinerary =
        detailData && detailData.itineraryDays.length > 0
          ? detailData.itineraryDays.map((d) => ({
              day: d.day,
              title: d.title,
              location: parsed.routeLabel.split("+")[0]?.trim() || parsed.destMeta.name,
              description: d.activities.join(" "),
              stay: parsed.hotelTier,
            }))
          : parsed.routeLabel
              .split(/\s*[+→]\s*/)
              .filter(Boolean)
              .map((stop, idx) => ({
                day: idx + 1,
                title: `Curated Discovery in ${stop}`,
                location: stop,
                description: `Guided experiences, hotel stay, and private transfers in ${stop}.`,
                stay: parsed.hotelTier,
              }));

      const pkgPayload = {
        slug: parsed.slug,
        externalId: parsed.externalId,
        sourceUrl: parsed.sourceUrl,
        sourceImageUrl: effectiveSourceImgUrl,
        lastSyncedAt: new Date(),
        title: parsed.title,
        subtitle: parsed.subtitle,
        category: parsed.category,
        planTier: parsed.planTier,
        exCities: parsed.exCities,
        routeLabel: parsed.routeLabel,
        travelWindow: parsed.travelWindow,
        flightInfo: parsed.flightInfo,
        moreCitiesCount: parsed.moreCitiesCount,
        hotelTier: parsed.hotelTier,
        mealPlan: parsed.mealPlan,
        sightseeingTag: parsed.sightseeingTag,
        seatsLeft: parsed.seatsLeft,
        seatsTotal: parsed.seatsTotal,
        seatDates: parsed.seatDates,
        badges: parsed.badges,
        hasMultiplePlans: parsed.hasMultiplePlans,
        emiAvailable: parsed.emiAvailable,
        durationDays: parsed.durationDays,
        pricePerGuest: parsed.pricePerGuest,
        groupType: parsed.groupType,
        featured: true,
        heroImage: localHeroImage,
        galleryImages: [localHeroImage],
        highlights:
          detailData && detailData.sightseeingList.length > 0
            ? detailData.sightseeingList.slice(0, 6)
            : [
                parsed.flightInfo || "Confirmed return flights",
                parsed.hotelTier,
                parsed.sightseeingTag || "Curated sightseeing",
                parsed.travelWindow || "Flexible seasonal departures",
              ],
        inclusions:
          detailData && detailData.inclusions.length > 0
            ? detailData.inclusions
            : [
                parsed.flightInfo || "Round-trip airfare",
                parsed.hotelTier,
                parsed.mealPlan || "Daily gourmet breakfast",
                "Airport transfers & concierge assistance",
              ],
        itinerary: simpleItinerary as unknown as object[],
        detailData: (detailData ?? null) as unknown as object,
        overview: `${parsed.title} featuring ${parsed.routeLabel} (${parsed.travelWindow}). ${parsed.flightInfo}.`,
        destinationId: destination.id,
      };

      const existing = await prisma.package.findFirst({
        where: {
          OR: [{ externalId: parsed.externalId }, { slug: parsed.slug }],
        },
        select: {
          id: true,
          slug: true,
          title: true,
          subtitle: true,
          planTier: true,
          exCities: true,
          routeLabel: true,
          travelWindow: true,
          flightInfo: true,
          hotelTier: true,
          seatsLeft: true,
          seatsTotal: true,
          badges: true,
          hasMultiplePlans: true,
          pricePerGuest: true,
          heroImage: true,
          galleryImages: true,
          highlights: true,
          inclusions: true,
          detailData: true,
        },
      });

      const prevDetailTyped = (existing?.detailData ?? null) as PackageDetailData | null;
      if (existing && prevDetailTyped?.heroImageLocked) {
        pkgPayload.heroImage = existing.heroImage;
        pkgPayload.galleryImages =
          existing.galleryImages.length > 0
            ? existing.galleryImages
            : [existing.heroImage];
      }

      detailData = preserveAdminOverridesOnSync(
        detailData,
        prevDetailTyped
      );

      const diff = detectPackageChanges(existing, {
        title: parsed.title,
        subtitle: parsed.subtitle,
        planTier: parsed.planTier,
        exCities: parsed.exCities,
        routeLabel: parsed.routeLabel,
        travelWindow: parsed.travelWindow,
        flightInfo: parsed.flightInfo,
        hotelTier: parsed.hotelTier,
        seatsLeft: parsed.seatsLeft,
        seatsTotal: parsed.seatsTotal,
        badges: parsed.badges,
        hasMultiplePlans: parsed.hasMultiplePlans,
        pricePerGuest: parsed.pricePerGuest,
        heroImage: pkgPayload.heroImage,
        highlights: pkgPayload.highlights,
        inclusions: pkgPayload.inclusions,
        detailData,
      });

      if (existing) {
        if (diff.homeStatus === "updated" || diff.detailStatus === "updated") {
          await prisma.package.update({
            where: { id: existing.id },
            data: {
              ...pkgPayload,
              detailData: (detailData ?? null) as unknown as object,
            },
          });
          updatedSlugs.push(parsed.slug);
          if (diff.homeStatus === "updated") homeUpdatedCount += 1;
          if (diff.detailStatus === "updated") detailUpdatedCount += 1;
        } else {
          await prisma.package.update({
            where: { id: existing.id },
            data: { lastSyncedAt: new Date() },
          });
          unchangedCount += 1;
        }
      } else {
        await prisma.package.create({ data: pkgPayload });
        createdCount += 1;
        updatedSlugs.push(parsed.slug);
      }
      packagesSynced += 1;
      syncedExternalIds.push(parsed.externalId);

      const donePercent = Math.min(96, 14 + Math.round(((idx + 1) / Math.max(1, total)) * 82));
      onProgress?.({
        type: "package",
        stage: "syncing",
        message:
          diff.changedFields.length > 0
            ? `Updated ${parsed.title}: ${diff.changedFields.join(", ")}`
            : `Checked ${parsed.title} — no changes found`,
        current: idx + 1,
        total,
        percent: donePercent,
        packageSlug: parsed.slug,
        packageTitle: parsed.title,
        homeStatus: diff.homeStatus,
        detailStatus: diff.detailStatus,
        changedFields: diff.changedFields,
      });
    }

    if (syncedExternalIds.length > 0) {
      const missingPackages = await prisma.package.findMany({
        where: {
          OR: [
            { externalId: null },
            { externalId: { notIn: syncedExternalIds } },
          ],
        },
        select: {
          id: true,
          slug: true,
          title: true,
          durationDays: true,
          highlights: true,
          inclusions: true,
          detailData: true,
        },
      });

      const removedAtIso = new Date().toISOString();
      for (const missingPkg of missingPackages) {
        const prevDetail = (missingPkg.detailData ?? null) as PackageDetailData | null;
        if (prevDetail?.removedFromLive === true) {
          continue;
        }
        const nextDetail = buildRemovedFromLiveDetail(
          prevDetail,
          missingPkg,
          removedAtIso
        );

        await prisma.package.update({
          where: { id: missingPkg.id },
          data: {
            detailData: nextDetail as unknown as object,
          },
        });
        removedCount += 1;
        updatedSlugs.push(missingPkg.slug);
      }
    }

    const removedSuffix =
      removedCount > 0
        ? `, ${removedCount} removed from live (hidden from front)`
        : "";
    const message = `Checked ${packagesSynced} packages: ${createdCount} new, ${homeUpdatedCount} home updated, ${detailUpdatedCount} detail/plan updated, ${unchangedCount} unchanged${removedSuffix} (${imagesDownloaded} images downloaded).`;
    await prisma.syncLog.update({
      where: { id: log.id },
      data: {
        status: "SUCCESS",
        packagesFound: cards.length,
        packagesSynced,
        imagesDownloaded,
        message,
        finishedAt: new Date(),
      },
    });

    const result: SyncResult = {
      logId: log.id,
      syncScope: "ALL",
      status: "SUCCESS",
      packagesFound: cards.length,
      packagesSynced,
      imagesDownloaded,
      updatedSlugs,
      homeUpdatedCount,
      detailUpdatedCount,
      createdCount,
      unchangedCount,
      removedCount,
      message,
    };

    onProgress?.({
      type: "complete",
      stage: "complete",
      message,
      current: cards.length,
      total: cards.length,
      percent: 100,
      result,
    });

    return result;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown sync error";
    await prisma.syncLog.update({
      where: { id: log.id },
      data: {
        status: "FAILED",
        message,
        finishedAt: new Date(),
      },
    });
    onProgress?.({
      type: "error",
      stage: "error",
      message,
      current: 0,
      total: 0,
      percent: 100,
    });
    throw error;
  }
}

export async function syncSinglePackage(
  identifier: string,
  onProgress?: (event: SyncProgressEvent) => void
): Promise<SyncResult> {
  const pkg = await prisma.package.findFirst({
    where: {
      OR: [
        { slug: identifier },
        { externalId: identifier },
        { id: identifier },
      ],
    },
    select: {
      id: true,
      slug: true,
      externalId: true,
      sourceUrl: true,
      sourceImageUrl: true,
      title: true,
      subtitle: true,
      planTier: true,
      exCities: true,
      routeLabel: true,
      travelWindow: true,
      flightInfo: true,
      hotelTier: true,
      seatsLeft: true,
      seatsTotal: true,
      badges: true,
      hasMultiplePlans: true,
      durationDays: true,
      pricePerGuest: true,
      heroImage: true,
      galleryImages: true,
      highlights: true,
      inclusions: true,
      detailData: true,
    },
  });

  if (!pkg || !pkg.externalId) {
    throw new Error(
      "Package not found or missing external departure ID for detail sync."
    );
  }

  const targetUrl =
    pkg.sourceUrl || `${SOURCE_URL.replace(/\/$/, "")}/departure/${pkg.externalId}`;

  const log = await prisma.syncLog.create({
    data: {
      sourceUrl: targetUrl,
      syncScope: "PACKAGE",
      packageSlug: pkg.slug,
      packageTitle: pkg.title,
      status: "RUNNING",
    },
  });

  onProgress?.({
    type: "package",
    stage: "syncing",
    message: `Checking ${pkg.title} & its detail/plan page...`,
    current: 1,
    total: 1,
    percent: 20,
    packageSlug: pkg.slug,
    packageTitle: pkg.title,
    homeStatus: "syncing",
    detailStatus: "syncing",
    changedFields: [],
  });

  try {
    const { restBase, restApiKey } = await captureSourceSession(targetUrl, false);
    if (!restBase || !restApiKey) {
      throw new Error("Could not resolve source REST API credentials.");
    }

    onProgress?.({
      type: "stage",
      stage: "fetching",
      message: `Comparing live detail & plan pricing for ${pkg.title}...`,
      current: 1,
      total: 1,
      percent: 55,
      packageSlug: pkg.slug,
      packageTitle: pkg.title,
      homeStatus: "syncing",
      detailStatus: "syncing",
    });

    const [remoteRows, allExperts, allCabPrices] = await Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      fetchRestJson<any>(
        restBase,
        restApiKey,
        `fixed_departures?select=*&id=eq.${pkg.externalId}&limit=1`
      ),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      fetchRestJson<any>(restBase, restApiKey, "destination_experts?select=*"),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      fetchRestJson<any>(
        restBase,
        restApiKey,
        "connecting_cab_prices?select=*&is_active=eq.true&order=display_order.asc"
      ),
    ]);

    const remotePkg = remoteRows[0];
    if (!remotePkg) {
      const prevDetail = (pkg.detailData ?? null) as PackageDetailData | null;
      const removedDetail = buildRemovedFromLiveDetail(
        prevDetail,
        pkg,
        new Date().toISOString()
      );

      await prisma.package.update({
        where: { id: pkg.id },
        data: {
          lastSyncedAt: new Date(),
          detailData: removedDetail as unknown as object,
        },
      });

      const removedMessage = `${pkg.title}: Removed from live source — kept in database and hidden from storefront.`;
      await prisma.syncLog.update({
        where: { id: log.id },
        data: {
          status: "SUCCESS",
          packagesFound: 0,
          packagesSynced: 1,
          imagesDownloaded: 0,
          message: removedMessage,
          finishedAt: new Date(),
        },
      });

      const removedResult: SyncResult = {
        logId: log.id,
        syncScope: "PACKAGE",
        packageSlug: pkg.slug,
        packageTitle: pkg.title,
        status: "SUCCESS",
        packagesFound: 0,
        packagesSynced: 1,
        imagesDownloaded: 0,
        updatedSlugs: [pkg.slug],
        homeUpdatedCount: 0,
        detailUpdatedCount: 1,
        createdCount: 0,
        unchangedCount: 0,
        removedCount: 1,
        message: removedMessage,
      };

      onProgress?.({
        type: "package",
        stage: "syncing",
        message: removedMessage,
        current: 1,
        total: 1,
        percent: 100,
        packageSlug: pkg.slug,
        packageTitle: pkg.title,
        homeStatus: "updated",
        detailStatus: "updated",
        changedFields: ["Removed from Live (Hidden from Front)"],
      });

      onProgress?.({
        type: "complete",
        stage: "complete",
        message: removedMessage,
        current: 1,
        total: 1,
        percent: 100,
        result: removedResult,
      });

      return removedResult;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const expertsByKey = new Map<string, any>();
    for (const exp of allExperts) {
      if (exp?.expert_key) expertsByKey.set(String(exp.expert_key), exp);
    }
    const cabsByHub = buildCabHubMap(allCabPrices);

    const prevDetailTyped = (pkg.detailData ?? null) as PackageDetailData | null;
    const isHeroLocked = Boolean(prevDetailTyped?.heroImageLocked);
    const effectiveSourceImgUrl =
      pkg.sourceImageUrl || extractRemoteHeroImageCandidate(remotePkg);

    const imageCache = new Map<string, string>();
    let imagesDownloaded = 0;
    let localHeroImage = pkg.heroImage;
    if (!isHeroLocked && effectiveSourceImgUrl) {
      const dl = await downloadImageToPublic(
        effectiveSourceImgUrl,
        pkg.slug,
        imageCache
      );
      if (dl.path) localHeroImage = dl.path;
      if (dl.newlyDownloaded) imagesDownloaded += 1;
    }

    const built = await buildPackageDetailData({
      depId: pkg.externalId,
      slug: pkg.slug,
      title: pkg.title,
      durationDays: pkg.durationDays,
      pricePerGuest: pkg.pricePerGuest,
      localHeroImage,
      remotePkg,
      restBase,
      restApiKey,
      expertsByKey,
      cabsByHub,
      imageCache,
    });
    imagesDownloaded += built.downloadedCount;
    const d =
      preserveAdminOverridesOnSync(
        built.detailData,
        (pkg.detailData ?? null) as PackageDetailData | null
      ) ?? built.detailData;

    const simpleItinerary =
      d.itineraryDays.length > 0
        ? d.itineraryDays.map((dayItem) => ({
            day: dayItem.day,
            title: dayItem.title,
            location: pkg.routeLabel.split("+")[0]?.trim() || pkg.title,
            description: dayItem.activities.join(" "),
            stay: pkg.hotelTier,
          }))
        : undefined;

    const nextHighlights =
      d.sightseeingList.length > 0 ? d.sightseeingList.slice(0, 6) : pkg.highlights;
    const nextInclusions =
      d.inclusions.length > 0 ? d.inclusions : pkg.inclusions;
    const nextTitle = remotePkg.title
      ? normalizeLabel(String(remotePkg.title))
      : pkg.title;
    const nextHasMultiplePlans = d.plans.length > 1;
    const nextPricePerGuest = Number(
      remotePkg.base_price ?? remotePkg.starting_price ?? pkg.pricePerGuest
    );
    const nextSeatsLeft =
      d.departureDates
        .filter((dt) => dt.status !== "closed" && dt.seatsLeft > 0)
        .reduce((sum, dt) => sum + dt.seatsLeft, 0) || pkg.seatsLeft;

    const diff = detectPackageChanges(pkg, {
      title: nextTitle,
      subtitle: pkg.subtitle,
      planTier: pkg.planTier ?? "Most Popular",
      exCities: pkg.exCities,
      routeLabel: pkg.routeLabel ?? "",
      travelWindow: pkg.travelWindow ?? "",
      flightInfo: pkg.flightInfo ?? "",
      hotelTier: pkg.hotelTier ?? "4 Star Hotels",
      seatsLeft: nextSeatsLeft,
      seatsTotal: pkg.seatsTotal,
      badges: pkg.badges,
      hasMultiplePlans: nextHasMultiplePlans,
      pricePerGuest: nextPricePerGuest > 0 ? nextPricePerGuest : pkg.pricePerGuest,
      heroImage: localHeroImage,
      highlights: nextHighlights,
      inclusions: nextInclusions,
      detailData: d,
    });

    if (diff.homeStatus === "updated" || diff.detailStatus === "updated") {
      await prisma.package.update({
        where: { id: pkg.id },
        data: {
          lastSyncedAt: new Date(),
          ...(effectiveSourceImgUrl && effectiveSourceImgUrl !== pkg.sourceImageUrl
            ? { sourceImageUrl: effectiveSourceImgUrl }
            : {}),
          title: nextTitle,
          heroImage: localHeroImage,
          seatsLeft: nextSeatsLeft,
          pricePerGuest:
            nextPricePerGuest > 0 ? nextPricePerGuest : pkg.pricePerGuest,
          hasMultiplePlans: nextHasMultiplePlans,
          detailData: d as unknown as object,
          highlights: nextHighlights,
          inclusions: nextInclusions,
          ...(simpleItinerary
            ? { itinerary: simpleItinerary as unknown as object[] }
            : {}),
        },
      });
    } else {
      await prisma.package.update({
        where: { id: pkg.id },
        data: { lastSyncedAt: new Date() },
      });
    }

    const citiesCount =
      (d.pickupOptions?.length || 1) + (d.connectingCabs?.length || 0);
    const changeSummary =
      diff.changedFields.length > 0
        ? `Updated: ${diff.changedFields.join(", ")}`
        : "No changes detected on home or detail/plan pages";
    const message = `${pkg.title}: ${changeSummary}. (${d.plans.length || 1} plan(s), ${d.departureDates.length} date(s), ${d.flightSegments.length} flight leg(s), ${citiesCount} city option(s)).`;

    await prisma.syncLog.update({
      where: { id: log.id },
      data: {
        status: "SUCCESS",
        packagesFound: 1,
        packagesSynced: 1,
        imagesDownloaded,
        message,
        finishedAt: new Date(),
      },
    });

    const result: SyncResult = {
      logId: log.id,
      syncScope: "PACKAGE",
      packageSlug: pkg.slug,
      packageTitle: pkg.title,
      status: "SUCCESS",
      packagesFound: 1,
      packagesSynced: 1,
      imagesDownloaded,
      updatedSlugs:
        diff.homeStatus === "updated" || diff.detailStatus === "updated"
          ? [pkg.slug]
          : [],
      homeUpdatedCount: diff.homeStatus === "updated" ? 1 : 0,
      detailUpdatedCount: diff.detailStatus === "updated" ? 1 : 0,
      createdCount: 0,
      unchangedCount:
        diff.homeStatus === "unchanged" && diff.detailStatus === "unchanged"
          ? 1
          : 0,
      message,
    };

    onProgress?.({
      type: "package",
      stage: "syncing",
      message,
      current: 1,
      total: 1,
      percent: 100,
      packageSlug: pkg.slug,
      packageTitle: pkg.title,
      homeStatus: diff.homeStatus,
      detailStatus: diff.detailStatus,
      changedFields: diff.changedFields,
    });

    onProgress?.({
      type: "complete",
      stage: "complete",
      message,
      current: 1,
      total: 1,
      percent: 100,
      result,
    });

    return result;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Single-package sync failed";
    await prisma.syncLog.update({
      where: { id: log.id },
      data: {
        status: "FAILED",
        message,
        finishedAt: new Date(),
      },
    });
    onProgress?.({
      type: "error",
      stage: "error",
      message,
      current: 1,
      total: 1,
      percent: 100,
      packageSlug: pkg.slug,
      packageTitle: pkg.title,
      homeStatus: "error",
      detailStatus: "error",
    });
    throw error;
  }
}

export async function syncPackageImagesOnly(identifier: string): Promise<{
  heroImage: string;
  galleryImages: string[];
  sourceImageUrl: string | null;
  detailData: PackageDetailData | null;
  downloadedCount: number;
  message: string;
}> {
  const pkg = await prisma.package.findFirst({
    where: {
      OR: [{ id: identifier }, { slug: identifier }, { externalId: identifier }],
    },
    select: {
      id: true,
      slug: true,
      externalId: true,
      sourceUrl: true,
      sourceImageUrl: true,
      title: true,
      heroImage: true,
      galleryImages: true,
      detailData: true,
    },
  });

  if (!pkg) {
    throw new Error("Package not found.");
  }

  const imageCache = new Map<string, string>();
  let downloadedCount = 0;
  let nextSourceImageUrl = pkg.sourceImageUrl;
  let nextHeroImage = pkg.heroImage;
  let syncedHeroOk = false;

  if (nextSourceImageUrl) {
    const dl = await downloadImageToPublic(
      nextSourceImageUrl,
      pkg.slug,
      imageCache
    );
    if (dl.path) {
      nextHeroImage = dl.path;
      syncedHeroOk = true;
      if (dl.newlyDownloaded) downloadedCount += 1;
    }
  }

  if (!syncedHeroOk && pkg.externalId) {
    const targetUrl =
      pkg.sourceUrl ||
      `${SOURCE_URL.replace(/\/$/, "")}/departure/${pkg.externalId}`;
    const session = await captureSourceSession(SOURCE_URL, true).catch(() =>
      captureSourceSession(targetUrl, false)
    );
    const matchedCard = session.cards.find(
      (c) => c.externalId === pkg.externalId
    );
    let candidateUrl = matchedCard?.imageUrl ?? null;

    if (!candidateUrl && session.restBase && session.restApiKey) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rows = await fetchRestJson<any>(
        session.restBase,
        session.restApiKey,
        `fixed_departures?select=*&id=eq.${pkg.externalId}&limit=1`
      ).catch(() => []);
      candidateUrl = extractRemoteHeroImageCandidate(rows[0]);
    }

    if (candidateUrl) {
      const dl = await downloadImageToPublic(
        candidateUrl,
        pkg.slug,
        imageCache
      );
      if (dl.path) {
        nextSourceImageUrl = candidateUrl;
        nextHeroImage = dl.path;
        syncedHeroOk = true;
        if (dl.newlyDownloaded) downloadedCount += 1;
      }
    }
  }

  const prevDetail = (pkg.detailData ?? null) as PackageDetailData | null;
  const nextDetail: PackageDetailData | null = prevDetail
    ? { ...prevDetail }
    : null;

  if (nextDetail) {
    if (syncedHeroOk) {
      delete nextDetail.heroImageLocked;
    }

    if (Array.isArray(nextDetail.hotels) && nextDetail.hotels.length > 0) {
      nextDetail.hotels = await Promise.all(
        nextDetail.hotels.map(async (h, idx) => {
          if (h.image && /^https?:\/\//i.test(h.image)) {
            const dl = await downloadImageToPublic(
              h.image,
              `${pkg.slug}-hotel-${idx + 1}`,
              imageCache
            );
            if (dl.path) {
              if (dl.newlyDownloaded) downloadedCount += 1;
              return { ...h, image: dl.path };
            }
          }
          return h;
        })
      );
    }

    if (Array.isArray(nextDetail.plans) && nextDetail.plans.length > 0) {
      nextDetail.plans = await Promise.all(
        nextDetail.plans.map(async (pl) => {
          if (!Array.isArray(pl.hotels) || pl.hotels.length === 0) return pl;
          const nextHotels = await Promise.all(
            pl.hotels.map(async (h, idx) => {
              if (h.image && /^https?:\/\//i.test(h.image)) {
                const dl = await downloadImageToPublic(
                  h.image,
                  `${pkg.slug}-${pl.code}-hotel-${idx + 1}`,
                  imageCache
                );
                if (dl.path) {
                  if (dl.newlyDownloaded) downloadedCount += 1;
                  return { ...h, image: dl.path };
                }
              }
              return h;
            })
          );
          return { ...pl, hotels: nextHotels };
        })
      );
    }

    if (nextDetail.expert?.image && /^https?:\/\//i.test(nextDetail.expert.image)) {
      const dl = await downloadImageToPublic(
        nextDetail.expert.image,
        `${pkg.slug}-expert`,
        imageCache
      );
      if (dl.path) {
        if (dl.newlyDownloaded) downloadedCount += 1;
        nextDetail.expert = { ...nextDetail.expert, image: dl.path };
      }
    }
  }

  if (!syncedHeroOk && downloadedCount === 0) {
    throw new Error(
      "No live source image URL found for this package. Please upload or paste a custom image URL instead."
    );
  }

  const nextGallery = syncedHeroOk
    ? Array.from(
        new Set(
          [
            nextHeroImage,
            ...(pkg.galleryImages ?? []).filter((g) => g && g !== pkg.heroImage),
          ].filter(Boolean)
        )
      )
    : pkg.galleryImages;

  await prisma.package.update({
    where: { id: pkg.id },
    data: {
      heroImage: nextHeroImage,
      galleryImages: nextGallery,
      ...(nextSourceImageUrl !== pkg.sourceImageUrl
        ? { sourceImageUrl: nextSourceImageUrl }
        : {}),
      ...(nextDetail ? { detailData: nextDetail as unknown as object } : {}),
    },
  });

  return {
    heroImage: nextHeroImage,
    galleryImages: nextGallery,
    sourceImageUrl: nextSourceImageUrl,
    detailData: nextDetail,
    downloadedCount,
    message: syncedHeroOk
      ? `Synced cover image from live source (${downloadedCount} new file downloaded).`
      : `Synced ${downloadedCount} hotel/expert image(s) from source.`,
  };
}
