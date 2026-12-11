import { prisma } from "@/lib/prisma";
import { getSyncDashboardSnapshot } from "@/lib/sync-queries";
import { calculateCommissionBreakdown } from "@/lib/commission";
import { getCommissionRule } from "@/lib/commission-server";
import { getFlashSaleRule } from "@/lib/flash-sale-server";
import {
  getSeatHoldReminderConfig,
  getSeatHoldReminderLogs,
} from "@/lib/seat-hold-reminder-server";
import {
  resolvePackageFrontVisibility,
  type FrontVisibilityReason,
} from "@/lib/seat-availability";
import type { BookingSelectionSnapshot } from "@/lib/package-pricing";
import type {
  PackageDetailData,
  PaymentCancellationDetail,
} from "@/types/package-detail";

export type InquiryPackageStatus = "LIVE" | "HIDDEN_FROM_FRONT" | "REMOVED";

export interface AdminInquiryPackageDetails {
  status: InquiryPackageStatus;
  visibilityReason: FrontVisibilityReason | "removed";
  slug: string | null;
  title: string;
  subtitle: string;
  overview: string;
  heroImage: string | null;
  destinationName: string;
  routeLabel: string;
  travelWindow: string;
  flightInfo: string;
  hotelTier: string;
  mealPlan: string | null;
  sightseeingTag: string | null;
  pricePerGuest: number | null;
  durationDays: number | null;
  seatsLeft: number | null;
  seatsTotal: number | null;
  highlights: string[];
  inclusions: string[];
  exclusions: string[];
  itineraryDays: Array<{ day: number; title: string; activities: string[] }>;
  paymentCancellation: PaymentCancellationDetail | null;
}

export interface AdminInquiryPricingSnapshot {
  basePricePerGuest: number;
  commissionAmount: number;
  commissionPricePerGuest: number;
  commissionAppliedType: "NONE" | "PERCENT" | "FLAT";
  commissionAppliedLabel: string;
  commissionRuleMode: string;
  selectedPlan: string | null;
  capturedAt: string | null;
  isLockedSnapshot: boolean;
}

export interface AdminInquiryItem {
  id: string;
  referenceCode: string;
  fullName: string;
  email: string;
  phone: string | null;
  packageTitle: string | null;
  packageSlug: string | null;
  destinationSlug: string | null;
  travelDate: string | null;
  durationDays: number | null;
  guestsCount: number;
  budgetTier: string;
  travelStyle: string | null;
  notes: string | null;
  status: string;
  createdAt: string;
  pricingSnapshot: AdminInquiryPricingSnapshot | null;
  bookingSummary: BookingSelectionSnapshot | null;
  packageDetails: AdminInquiryPackageDetails | null;
}

export interface AdminDestinationStat {
  id: string;
  slug: string;
  name: string;
  region: string;
  tagline: string;
  description: string;
  heroImage: string;
  bestSeason: string;
  featured: boolean;
  sortOrder: number;
  packageCount: number;
  startingPrice: number;
}

export interface AdminJournalArticleItem {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  readTime: string;
  coverImage: string;
  authorName: string;
  authorRole: string;
  publishedAt: string;
}

export interface AdminSubscriberItem {
  id: string;
  email: string;
  createdAt: string;
}

async function safeAdminQuery<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

function extractLockedPricingSnapshot(
  rawSnapshot: unknown
): AdminInquiryPricingSnapshot | null {
  if (!rawSnapshot || typeof rawSnapshot !== "object") return null;
  const s = rawSnapshot as Record<string, unknown>;
  const rawBase =
    typeof s.basePricePerGuest === "number"
      ? s.basePricePerGuest
      : typeof s.pricePerGuest === "number"
      ? s.pricePerGuest
      : null;
  const rawCommFinal =
    typeof s.commissionPricePerGuest === "number"
      ? s.commissionPricePerGuest
      : null;

  if (rawBase === null && rawCommFinal === null) return null;

  const basePricePerGuest = Math.max(0, Math.round(rawBase ?? rawCommFinal ?? 0));
  const commissionPricePerGuest = Math.max(
    0,
    Math.round(rawCommFinal ?? basePricePerGuest)
  );
  const commissionAmount =
    typeof s.commissionAmount === "number"
      ? Math.max(0, Math.round(s.commissionAmount))
      : Math.max(0, commissionPricePerGuest - basePricePerGuest);

  const rawType = s.commissionAppliedType;
  const commissionAppliedType: "NONE" | "PERCENT" | "FLAT" =
    rawType === "PERCENT" || rawType === "FLAT" || rawType === "NONE"
      ? rawType
      : commissionAmount > 0
      ? "FLAT"
      : "NONE";

  return {
    basePricePerGuest,
    commissionAmount,
    commissionPricePerGuest,
    commissionAppliedType,
    commissionAppliedLabel:
      typeof s.commissionAppliedLabel === "string" &&
      s.commissionAppliedLabel.trim()
        ? s.commissionAppliedLabel
        : commissionAmount > 0
        ? `Commission +₹${commissionAmount.toLocaleString("en-IN")}`
        : "Base Price (No Commission)",
    commissionRuleMode:
      typeof s.commissionRuleMode === "string"
        ? s.commissionRuleMode
        : "SNAPSHOT",
    selectedPlan: typeof s.selectedPlan === "string" ? s.selectedPlan : null,
    capturedAt:
      typeof s.pricingCapturedAt === "string" ? s.pricingCapturedAt : null,
    isLockedSnapshot: rawCommFinal !== null,
  };
}

function extractBookingSummary(
  rawSnapshot: unknown
): BookingSelectionSnapshot | null {
  if (!rawSnapshot || typeof rawSnapshot !== "object") return null;
  const s = rawSnapshot as Record<string, unknown>;
  const b = s.bookingSummary;
  if (!b || typeof b !== "object") return null;
  const rec = b as Record<string, unknown>;
  if (typeof rec.totalPackageCost !== "number") return null;
  return b as BookingSelectionSnapshot;
}

function buildSnapshotPackageDetails(
  rawSnapshot: unknown,
  fallbackDestinationName: string | null,
  fallbackDurationDays: number | null
): AdminInquiryPackageDetails | null {
  if (!rawSnapshot || typeof rawSnapshot !== "object") {
    return null;
  }
  const s = rawSnapshot as Record<string, unknown>;
  const title = typeof s.title === "string" && s.title.trim() ? s.title : null;
  if (!title) return null;

  return {
    status: "REMOVED",
    visibilityReason: "removed",
    slug: typeof s.slug === "string" ? s.slug : null,
    title,
    subtitle: typeof s.subtitle === "string" ? s.subtitle : "",
    overview: typeof s.overview === "string" ? s.overview : "",
    heroImage: typeof s.heroImage === "string" ? s.heroImage : null,
    destinationName:
      typeof s.destinationName === "string" && s.destinationName
        ? s.destinationName
        : fallbackDestinationName || "India",
    routeLabel: typeof s.routeLabel === "string" ? s.routeLabel : "",
    travelWindow: typeof s.travelWindow === "string" ? s.travelWindow : "",
    flightInfo: typeof s.flightInfo === "string" ? s.flightInfo : "",
    hotelTier: typeof s.hotelTier === "string" ? s.hotelTier : "",
    mealPlan: typeof s.mealPlan === "string" ? s.mealPlan : null,
    sightseeingTag:
      typeof s.sightseeingTag === "string" ? s.sightseeingTag : null,
    pricePerGuest:
      typeof s.pricePerGuest === "number" ? s.pricePerGuest : null,
    durationDays:
      typeof s.durationDays === "number" ? s.durationDays : fallbackDurationDays,
    seatsLeft: typeof s.seatsLeft === "number" ? s.seatsLeft : null,
    seatsTotal: typeof s.seatsTotal === "number" ? s.seatsTotal : null,
    highlights: Array.isArray(s.highlights) ? s.highlights.map(String) : [],
    inclusions: Array.isArray(s.inclusions) ? s.inclusions.map(String) : [],
    exclusions: Array.isArray(s.exclusions) ? s.exclusions.map(String) : [],
    itineraryDays: Array.isArray(s.itineraryDays)
      ? (s.itineraryDays as Array<{
          day?: number;
          title?: string;
          activities?: string[];
        }>).map((d, idx) => ({
          day: Number(d.day ?? idx + 1),
          title: String(d.title ?? `Day ${idx + 1}`),
          activities: Array.isArray(d.activities)
            ? d.activities.map(String)
            : [],
        }))
      : [],
    paymentCancellation:
      s.paymentCancellation && typeof s.paymentCancellation === "object"
        ? (s.paymentCancellation as PaymentCancellationDetail)
        : null,
  };
}

export async function getAdminDashboardData() {
  const [
    syncSnapshot,
    inquiriesRows,
    snapshotRows,
    destinationsRows,
    subscribersRows,
    reviewsCount,
    journalRows,
    commissionRule,
    flashSale,
    seatHoldReminderConfig,
    seatHoldReminderLogs,
  ] = await Promise.all([
    safeAdminQuery(
      () => getSyncDashboardSnapshot(),
      { logs: [], packages: [], packageCount: 0 }
    ),
    safeAdminQuery(
      () =>
        prisma.inquiry.findMany({
          orderBy: { createdAt: "desc" },
          include: {
            package: {
              select: {
                id: true,
                slug: true,
                title: true,
                subtitle: true,
                overview: true,
                heroImage: true,
                routeLabel: true,
                travelWindow: true,
                flightInfo: true,
                hotelTier: true,
                mealPlan: true,
                sightseeingTag: true,
                pricePerGuest: true,
                durationDays: true,
                seatsLeft: true,
                seatsTotal: true,
                highlights: true,
                inclusions: true,
                itinerary: true,
                detailData: true,
                destination: { select: { name: true, slug: true } },
              },
            },
          },
        }),
      []
    ),
    safeAdminQuery(
      () =>
        prisma.$queryRaw<Array<{ id: string; packageSnapshot: unknown }>>`
          SELECT "id", "packageSnapshot" FROM "Inquiry" WHERE "packageSnapshot" IS NOT NULL
        `,
      []
    ),
    safeAdminQuery(
      () =>
        prisma.destination.findMany({
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          include: {
            packages: { select: { pricePerGuest: true } },
          },
        }),
      []
    ),
    safeAdminQuery(
      () =>
        prisma.newsletterSubscriber.findMany({
          orderBy: { createdAt: "desc" },
        }),
      []
    ),
    safeAdminQuery(() => prisma.review.count(), 0),
    safeAdminQuery(
      () =>
        prisma.journalArticle.findMany({
          orderBy: { publishedAt: "desc" },
        }),
      []
    ),
    getCommissionRule(),
    getFlashSaleRule(),
    getSeatHoldReminderConfig(),
    getSeatHoldReminderLogs(),
  ]);

  const snapshotById = new Map<string, unknown>();
  for (const row of snapshotRows) {
    if (row?.id && row.packageSnapshot) {
      snapshotById.set(row.id, row.packageSnapshot);
    }
  }

  const destNameBySlug = new Map(
    destinationsRows.map((d) => [d.slug, d.name])
  );

  const inquiries: AdminInquiryItem[] = inquiriesRows.map((i) => {
    const pkg = i.package;
    const rawSnapshot = snapshotById.get(i.id);
    const destName = i.destinationSlug
      ? destNameBySlug.get(i.destinationSlug) ?? i.destinationSlug
      : null;

    let packageDetails: AdminInquiryPackageDetails | null = null;
    if (pkg) {
      const d = (pkg.detailData ?? null) as PackageDetailData | null;
      const frontState = resolvePackageFrontVisibility(
        pkg.seatsLeft,
        d?.showOnFront,
        d?.removedFromLive
      );
      const rawItinerary = Array.isArray(pkg.itinerary)
        ? (pkg.itinerary as Array<{
            day?: number;
            title?: string;
            description?: string;
          }>)
        : [];
      const itineraryDays =
        d?.itineraryDays && d.itineraryDays.length > 0
          ? d.itineraryDays
          : rawItinerary.map((dayItem, idx) => ({
              day: Number(dayItem.day ?? idx + 1),
              title: String(dayItem.title ?? `Day ${idx + 1}`),
              activities: dayItem.description ? [String(dayItem.description)] : [],
            }));

      packageDetails = {
        status: frontState.visible ? "LIVE" : "HIDDEN_FROM_FRONT",
        visibilityReason: frontState.reason,
        slug: pkg.slug,
        title: pkg.title,
        subtitle: pkg.subtitle,
        overview: pkg.overview,
        heroImage: pkg.heroImage,
        destinationName: pkg.destination?.name ?? destName ?? "India",
        routeLabel: pkg.routeLabel,
        travelWindow: pkg.travelWindow,
        flightInfo: pkg.flightInfo,
        hotelTier: pkg.hotelTier,
        mealPlan: pkg.mealPlan,
        sightseeingTag: pkg.sightseeingTag,
        pricePerGuest: pkg.pricePerGuest,
        durationDays: pkg.durationDays,
        seatsLeft: pkg.seatsLeft,
        seatsTotal: pkg.seatsTotal,
        highlights: pkg.highlights,
        inclusions:
          d?.inclusions && d.inclusions.length > 0
            ? d.inclusions
            : pkg.inclusions,
        exclusions: d?.exclusions ?? [],
        itineraryDays,
        paymentCancellation: d?.paymentCancellation ?? null,
      };
    } else {
      packageDetails = buildSnapshotPackageDetails(
        rawSnapshot,
        destName,
        i.durationDays
      );
    }

    let pricingSnapshot = extractLockedPricingSnapshot(rawSnapshot);
    if (!pricingSnapshot && pkg) {
      const fallbackComm = calculateCommissionBreakdown(
        pkg.pricePerGuest,
        commissionRule
      );
      pricingSnapshot = {
        basePricePerGuest: fallbackComm.basePrice,
        commissionAmount: fallbackComm.commissionAmount,
        commissionPricePerGuest: fallbackComm.finalPrice,
        commissionAppliedType: fallbackComm.appliedType,
        commissionAppliedLabel: fallbackComm.appliedLabel,
        commissionRuleMode: commissionRule.enabled
          ? commissionRule.mode
          : "PAUSED",
        selectedPlan: null,
        capturedAt: null,
        isLockedSnapshot: false,
      };
    }

    return {
      id: i.id,
      referenceCode: i.referenceCode,
      fullName: i.fullName,
      email: i.email,
      phone: i.phone,
      packageTitle: packageDetails?.title ?? null,
      packageSlug: packageDetails?.slug ?? null,
      destinationSlug: i.destinationSlug,
      travelDate: i.travelDate,
      durationDays: i.durationDays,
      guestsCount: i.guestsCount,
      budgetTier: i.budgetTier,
      travelStyle: i.travelStyle,
      notes: i.notes,
      status: i.status,
      createdAt: i.createdAt.toISOString(),
      pricingSnapshot,
      bookingSummary: extractBookingSummary(rawSnapshot),
      packageDetails,
    };
  });

  const destinations: AdminDestinationStat[] = destinationsRows.map((d) => {
    const prices = d.packages.map((p) => p.pricePerGuest);
    return {
      id: d.id,
      slug: d.slug,
      name: d.name,
      region: d.region,
      tagline: d.tagline,
      description: d.description,
      heroImage: d.heroImage,
      bestSeason: d.bestSeason,
      featured: d.featured,
      sortOrder: d.sortOrder,
      packageCount: d.packages.length,
      startingPrice: prices.length > 0 ? Math.min(...prices) : 0,
    };
  });

  const journalArticles: AdminJournalArticleItem[] = journalRows.map((a) => ({
    id: a.id,
    slug: a.slug,
    title: a.title,
    excerpt: a.excerpt,
    content: a.content,
    category: a.category,
    readTime: a.readTime,
    coverImage: a.coverImage,
    authorName: a.authorName,
    authorRole: a.authorRole,
    publishedAt: a.publishedAt.toISOString(),
  }));

  const subscribers: AdminSubscriberItem[] = subscribersRows.map((s) => ({
    id: s.id,
    email: s.email,
    createdAt: s.createdAt.toISOString(),
  }));

  return {
    ...syncSnapshot,
    inquiries,
    destinations,
    journalArticles,
    subscribers,
    reviewsCount,
    journalCount: journalArticles.length,
    commissionRule,
    flashSale,
    seatHoldReminderConfig,
    seatHoldReminderLogs,
  };
}
