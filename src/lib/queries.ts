import {
  DESTINATIONS_DATA,
  JOURNAL_ARTICLES_DATA,
  PACKAGES_DATA,
  REVIEWS_DATA,
  type ItineraryDay,
} from "@/data/catalog";
import { prisma } from "@/lib/prisma";
import { getCommissionRule } from "@/lib/commission-server";
import {
  isFlashSaleApplicableToPackage,
  type FlashSaleDTO,
} from "@/lib/flash-sale";
import { getFlashSaleRule } from "@/lib/flash-sale-server";
import { resolvePackageFrontVisibility } from "@/lib/seat-availability";
import {
  applyCommissionToDetailData,
  calculateCommissionBreakdown,
  resolveStartingOffer,
  type CommissionRuleDTO,
} from "@/lib/commission";
import type { PackageDetailData } from "@/types/package-detail";

export interface DestinationDTO {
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
  packageCount?: number;
}

export interface PackageDTO {
  id: string;
  slug: string;
  externalId: string | null;
  title: string;
  subtitle: string;
  category: string;
  planTier: string;
  startingPlanCode?: string | null;
  exCities: string[];
  routeLabel: string;
  travelWindow: string;
  flightInfo: string;
  moreCitiesCount: number;
  hotelTier: string;
  mealPlan: string | null;
  sightseeingTag: string | null;
  seatsLeft: number;
  seatsTotal: number;
  seatDates: string | null;
  badges: string[];
  hasMultiplePlans: boolean;
  emiAvailable: boolean;
  durationDays: number;
  pricePerGuest: number;
  groupType: string;
  rating: number;
  reviewCount: number;
  featured: boolean;
  heroImage: string;
  galleryImages: string[];
  highlights: string[];
  inclusions: string[];
  itinerary: ItineraryDay[];
  detailData: PackageDetailData | null;
  flashSale?: FlashSaleDTO | null;
  overview: string;
  destination: {
    slug: string;
    name: string;
    region: string;
  };
}

export interface ReviewDTO {
  id: string;
  guestName: string;
  guestLocation: string;
  rating: number;
  title: string;
  quote: string;
  travelMonth: string;
  verified: boolean;
  packageTitle?: string;
}

export interface JournalDTO {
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

function mapFallbackPackages(): PackageDTO[] {
  return PACKAGES_DATA.map((pkg, idx) => {
    const dest = DESTINATIONS_DATA.find((d) => d.slug === pkg.destinationSlug);
    return {
      id: `fallback-pkg-${idx + 1}`,
      slug: pkg.slug,
      externalId: null,
      title: pkg.title,
      subtitle: pkg.subtitle,
      category: pkg.category,
      planTier: pkg.planTier,
      exCities: pkg.exCities,
      routeLabel: pkg.routeLabel,
      travelWindow: pkg.travelWindow,
      flightInfo: pkg.flightInfo,
      moreCitiesCount: pkg.moreCitiesCount,
      hotelTier: pkg.hotelTier,
      mealPlan: pkg.mealPlan ?? null,
      sightseeingTag: pkg.sightseeingTag ?? null,
      seatsLeft: pkg.seatsLeft,
      seatsTotal: pkg.seatsTotal,
      seatDates: pkg.seatDates ?? null,
      badges: pkg.badges,
      hasMultiplePlans: pkg.hasMultiplePlans,
      emiAvailable: pkg.emiAvailable,
      durationDays: pkg.durationDays,
      pricePerGuest: pkg.pricePerGuest,
      groupType: pkg.groupType,
      rating: pkg.rating,
      reviewCount: pkg.reviewCount,
      featured: pkg.featured,
      heroImage: pkg.heroImage,
      galleryImages: pkg.galleryImages,
      highlights: pkg.highlights,
      inclusions: pkg.inclusions,
      itinerary: pkg.itinerary,
      detailData: null,
      overview: pkg.overview,
      destination: {
        slug: dest?.slug ?? pkg.destinationSlug,
        name: dest?.name ?? pkg.destinationSlug,
        region: dest?.region ?? "India",
      },
    };
  });
}

interface RawDbPackageRow {
  id: string;
  slug: string;
  externalId: string | null;
  title: string;
  subtitle: string;
  category: string;
  planTier: string | null;
  exCities: string[];
  routeLabel: string | null;
  travelWindow: string | null;
  flightInfo: string | null;
  moreCitiesCount: number;
  hotelTier: string | null;
  mealPlan: string | null;
  sightseeingTag: string | null;
  seatsLeft: number;
  seatsTotal: number;
  seatDates: string | null;
  badges: string[];
  hasMultiplePlans: boolean;
  emiAvailable: boolean;
  durationDays: number;
  pricePerGuest: number;
  groupType: string;
  rating: number;
  reviewCount: number;
  featured: boolean;
  heroImage: string;
  galleryImages: string[];
  highlights: string[];
  inclusions: string[];
  itinerary: unknown;
  detailData: unknown;
  overview: string;
  destination: {
    slug: string;
    name: string;
    region: string;
  };
}

function hydratePackageRecord(
  p: RawDbPackageRow,
  commissionRule: CommissionRuleDTO,
  todayIso: string,
  flashSaleRule?: FlashSaleDTO | null
): PackageDTO {
  const rawDetail = (p.detailData ?? null) as unknown as PackageDetailData | null;
  const commissionedDetail = applyCommissionToDetailData(
    rawDetail,
    p.pricePerGuest,
    commissionRule
  );
  const fallbackCommissionedPrice = calculateCommissionBreakdown(
    p.pricePerGuest,
    commissionRule
  ).finalPrice;
  const startingOffer = resolveStartingOffer(
    commissionedDetail,
    fallbackCommissionedPrice,
    p.planTier ?? "Most Popular",
    undefined,
    todayIso
  );

  return {
    id: p.id,
    slug: p.slug,
    externalId: p.externalId ?? null,
    title: p.title,
    subtitle: p.subtitle,
    category: p.category,
    planTier: startingOffer.planName,
    startingPlanCode: startingOffer.planCode,
    exCities: Array.isArray(p.exCities) ? p.exCities : [],
    routeLabel: p.routeLabel ?? "",
    travelWindow: p.travelWindow ?? "",
    flightInfo: p.flightInfo ?? "",
    moreCitiesCount: p.moreCitiesCount ?? 0,
    hotelTier: p.hotelTier ?? "4 Star Hotels",
    mealPlan: p.mealPlan ?? null,
    sightseeingTag: p.sightseeingTag ?? null,
    seatsLeft: p.seatsLeft ?? 20,
    seatsTotal: p.seatsTotal ?? 40,
    seatDates: p.seatDates ?? null,
    badges: Array.isArray(p.badges) ? p.badges : [],
    hasMultiplePlans: Boolean(p.hasMultiplePlans),
    emiAvailable: Boolean(p.emiAvailable),
    durationDays: p.durationDays,
    pricePerGuest: startingOffer.pricePerPerson,
    groupType: p.groupType,
    rating: p.rating,
    reviewCount: p.reviewCount,
    featured: p.featured,
    heroImage: p.heroImage,
    galleryImages: p.galleryImages,
    highlights: p.highlights,
    inclusions: p.inclusions,
    itinerary: (Array.isArray(p.itinerary) ? p.itinerary : []) as unknown as ItineraryDay[],
    detailData: commissionedDetail,
    flashSale:
      flashSaleRule && isFlashSaleApplicableToPackage(flashSaleRule, p.slug)
        ? flashSaleRule
        : null,
    overview: p.overview,
    destination: p.destination,
  };
}

export async function getDestinations(): Promise<{
  items: DestinationDTO[];
  fromDatabase: boolean;
}> {
  try {
    const rows = await prisma.destination.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        packages: {
          select: {
            seatsLeft: true,
            detailData: true,
          },
        },
      },
    });

    if (rows.length > 0) {
      return {
        fromDatabase: true,
        items: rows.map((d) => {
          const visibleCount = d.packages.filter((p) => {
            const rawDetail = (p.detailData ?? null) as PackageDetailData | null;
            return resolvePackageFrontVisibility(
              p.seatsLeft ?? 20,
              rawDetail?.showOnFront,
              rawDetail?.removedFromLive
            ).visible;
          }).length;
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
            packageCount: visibleCount,
          };
        }),
      };
    }
  } catch {
    // Fallback
  }

  return {
    fromDatabase: false,
    items: DESTINATIONS_DATA.map((d, idx) => ({
      id: `fallback-dest-${idx + 1}`,
      ...d,
      packageCount: PACKAGES_DATA.filter((p) => p.destinationSlug === d.slug).length,
    })),
  };
}

export async function getPackages(filters?: {
  category?: string;
  destination?: string;
  q?: string;
  featuredOnly?: boolean;
}): Promise<{ items: PackageDTO[]; fromDatabase: boolean }> {
  const category = filters?.category?.trim();
  const destination = filters?.destination?.trim();
  const q = filters?.q?.trim().toLowerCase();

  const [commissionRule, flashSaleRule] = await Promise.all([
    getCommissionRule(),
    getFlashSaleRule(),
  ]);

  try {
    const rows = await prisma.package.findMany({
      where: {
        ...(filters?.featuredOnly ? { featured: true } : {}),
        ...(category && category !== "All" ? { category } : {}),
        ...(destination && destination !== "All"
          ? { destination: { slug: destination } }
          : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { subtitle: { contains: q, mode: "insensitive" } },
                { routeLabel: { contains: q, mode: "insensitive" } },
                { category: { contains: q, mode: "insensitive" } },
                { destination: { name: { contains: q, mode: "insensitive" } } },
                { destination: { region: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      orderBy: [{ featured: "desc" }, { pricePerGuest: "asc" }],
      include: {
        destination: {
          select: { slug: true, name: true, region: true },
        },
      },
    });

    if (rows.length > 0 || category || destination || q) {
      const dbCount = await prisma.package.count();
      if (dbCount > 0) {
        const todayIso = new Date().toISOString().slice(0, 10);
        const hydrated = rows
          .map((p) =>
            hydratePackageRecord(p, commissionRule, todayIso, flashSaleRule)
          )
          .filter(
            (item) =>
              resolvePackageFrontVisibility(
                item.seatsLeft,
                item.detailData?.showOnFront,
                item.detailData?.removedFromLive
              ).visible
          );
        hydrated.sort(
          (a, b) =>
            Number(b.featured) - Number(a.featured) ||
            a.pricePerGuest - b.pricePerGuest
        );
        return {
          fromDatabase: true,
          items: hydrated,
        };
      }
    }
  } catch {
    // Fallback
  }

  let items = mapFallbackPackages();
  if (filters?.featuredOnly) {
    items = items.filter((p) => p.featured);
  }
  if (category && category !== "All") {
    items = items.filter((p) => p.category === category);
  }
  if (destination && destination !== "All") {
    items = items.filter((p) => p.destination.slug === destination);
  }
  if (q) {
    items = items.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.routeLabel.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.destination.name.toLowerCase().includes(q) ||
        p.destination.region.toLowerCase().includes(q)
    );
  }

  return {
    fromDatabase: false,
    items: items.map((p) => ({
      ...p,
      pricePerGuest: calculateCommissionBreakdown(
        p.pricePerGuest,
        commissionRule
      ).finalPrice,
      detailData: applyCommissionToDetailData(
        p.detailData,
        p.pricePerGuest,
        commissionRule
      ),
    })),
  };
}

export async function getPackageBySlug(slugOrExternalId: string): Promise<{
  item: PackageDTO | null;
  reviews: ReviewDTO[];
  fromDatabase: boolean;
}> {
  const [commissionRule, flashSaleRule] = await Promise.all([
    getCommissionRule(),
    getFlashSaleRule(),
  ]);

  try {
    const pkg = await prisma.package.findFirst({
      where: {
        OR: [{ slug: slugOrExternalId }, { externalId: slugOrExternalId }],
      },
      include: {
        destination: { select: { slug: true, name: true, region: true } },
        reviews: { orderBy: { createdAt: "desc" } },
      },
    });

    if (pkg) {
      const rawDetail = (pkg.detailData ?? null) as PackageDetailData | null;
      if (rawDetail?.removedFromLive) {
        return { fromDatabase: true, item: null, reviews: [] };
      }
      const todayIso = new Date().toISOString().slice(0, 10);
      return {
        fromDatabase: true,
        item: hydratePackageRecord(pkg, commissionRule, todayIso, flashSaleRule),
        reviews: pkg.reviews.map((r) => ({
          id: r.id,
          guestName: r.guestName,
          guestLocation: r.guestLocation,
          rating: r.rating,
          title: r.title,
          quote: r.quote,
          travelMonth: r.travelMonth,
          verified: r.verified,
          packageTitle: pkg.title,
        })),
      };
    }
  } catch {
    // Fallback
  }

  const rawFallback =
    mapFallbackPackages().find(
      (p) => p.slug === slugOrExternalId || p.externalId === slugOrExternalId
    ) ?? null;
  const fallback = rawFallback
    ? {
        ...rawFallback,
        pricePerGuest: calculateCommissionBreakdown(
          rawFallback.pricePerGuest,
          commissionRule
        ).finalPrice,
        detailData: applyCommissionToDetailData(
          rawFallback.detailData,
          rawFallback.pricePerGuest,
          commissionRule
        ),
      }
    : null;
  const reviews = REVIEWS_DATA.filter((r) => r.packageSlug === slugOrExternalId).map((r, idx) => ({
    id: `fallback-rev-${idx + 1}`,
    guestName: r.guestName,
    guestLocation: r.guestLocation,
    rating: r.rating,
    title: r.title,
    quote: r.quote,
    travelMonth: r.travelMonth,
    verified: r.verified,
    packageTitle: fallback?.title,
  }));

  return { fromDatabase: false, item: fallback, reviews };
}

export async function getFeaturedReviews(): Promise<{
  items: ReviewDTO[];
  fromDatabase: boolean;
}> {
  try {
    const rows = await prisma.review.findMany({
      where: { featured: true },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { package: { select: { title: true } } },
    });

    if (rows.length > 0) {
      return {
        fromDatabase: true,
        items: rows.map((r) => ({
          id: r.id,
          guestName: r.guestName,
          guestLocation: r.guestLocation,
          rating: r.rating,
          title: r.title,
          quote: r.quote,
          travelMonth: r.travelMonth,
          verified: r.verified,
          packageTitle: r.package?.title,
        })),
      };
    }
  } catch {
    // Fallback
  }

  return {
    fromDatabase: false,
    items: REVIEWS_DATA.map((r, idx) => ({
      id: `fallback-rev-${idx + 1}`,
      guestName: r.guestName,
      guestLocation: r.guestLocation,
      rating: r.rating,
      title: r.title,
      quote: r.quote,
      travelMonth: r.travelMonth,
      verified: r.verified,
      packageTitle: PACKAGES_DATA.find((p) => p.slug === r.packageSlug)?.title,
    })),
  };
}

export interface NavSubmenuItem {
  label: string;
  cityCode: string | null;
  href: string;
}

export interface NavDestinationMenu {
  slug: string;
  label: string;
  submenus: NavSubmenuItem[];
}

export async function getNavigationMenus(): Promise<NavDestinationMenu[]> {
  let rows: Array<{
    exCities: string[];
    seatsLeft?: number;
    detailData?: unknown;
    destination: { slug: string; name: string; sortOrder: number };
  }> = [];

  try {
    rows = await prisma.package.findMany({
      select: {
        exCities: true,
        seatsLeft: true,
        detailData: true,
        destination: {
          select: {
            slug: true,
            name: true,
            sortOrder: true,
          },
        },
      },
      orderBy: [
        { destination: { sortOrder: "asc" } },
        { destination: { name: "asc" } },
      ],
    });
  } catch {
    rows = mapFallbackPackages().map((pkg, idx) => ({
      exCities: pkg.exCities,
      seatsLeft: pkg.seatsLeft,
      detailData: null,
      destination: {
        slug: pkg.destination.slug,
        name: pkg.destination.name,
        sortOrder: idx + 1,
      },
    }));
  }

  const bySlug = new Map<
    string,
    { slug: string; label: string; sortOrder: number; cities: Set<string> }
  >();

  for (const row of rows) {
    const rawDetail = (row.detailData ?? null) as PackageDetailData | null;
    if (
      !resolvePackageFrontVisibility(
        row.seatsLeft ?? 20,
        rawDetail?.showOnFront,
        rawDetail?.removedFromLive
      ).visible
    ) {
      continue;
    }
    const slug = row.destination.slug;
    const label = row.destination.name;
    let group = bySlug.get(slug);
    if (!group) {
      group = {
        slug,
        label,
        sortOrder: row.destination.sortOrder,
        cities: new Set<string>(),
      };
      bySlug.set(slug, group);
    }
    for (const c of row.exCities ?? []) {
      const trimmed = c.trim();
      if (trimmed) group.cities.add(trimmed);
    }
  }

  return Array.from(bySlug.values())
    .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label))
    .map((group) => {
      const sortedCities = Array.from(group.cities).sort((a, b) =>
        a.localeCompare(b)
      );
      return {
        slug: group.slug,
        label: group.label,
        submenus: [
          {
            label: `All ${group.label} departures`,
            cityCode: null,
            href: `/?country=${encodeURIComponent(group.label)}`,
          },
          ...sortedCities.map((city) => ({
            label: city,
            cityCode: city,
            href: `/?country=${encodeURIComponent(group.label)}&city=${encodeURIComponent(city)}`,
          })),
        ],
      };
    });
}

export async function getJournalArticles(): Promise<{
  items: JournalDTO[];
  fromDatabase: boolean;
}> {
  try {
    const rows = await prisma.journalArticle.findMany({
      orderBy: { publishedAt: "desc" },
    });

    if (rows.length > 0) {
      return {
        fromDatabase: true,
        items: rows.map((a) => ({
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
        })),
      };
    }
  } catch {
    // Fallback
  }

  return {
    fromDatabase: false,
    items: JOURNAL_ARTICLES_DATA.map((a, idx) => ({
      id: `fallback-art-${idx + 1}`,
      ...a,
      publishedAt: "2026-02-15T00:00:00.000Z",
    })),
  };
}
