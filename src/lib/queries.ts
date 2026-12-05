import {
  DESTINATIONS_DATA,
  JOURNAL_ARTICLES_DATA,
  PACKAGES_DATA,
  REVIEWS_DATA,
  type ItineraryDay,
} from "@/data/catalog";
import { prisma } from "@/lib/prisma";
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

export async function getDestinations(): Promise<{
  items: DestinationDTO[];
  fromDatabase: boolean;
}> {
  try {
    const rows = await prisma.destination.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { packages: true } } },
    });

    if (rows.length > 0) {
      return {
        fromDatabase: true,
        items: rows.map((d) => ({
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
          packageCount: d._count.packages,
        })),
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
        return {
          fromDatabase: true,
          items: rows.map((p) => ({
            id: p.id,
            slug: p.slug,
            externalId: p.externalId ?? null,
            title: p.title,
            subtitle: p.subtitle,
            category: p.category,
            planTier: p.planTier ?? "Most Popular",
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
            pricePerGuest: p.pricePerGuest,
            groupType: p.groupType,
            rating: p.rating,
            reviewCount: p.reviewCount,
            featured: p.featured,
            heroImage: p.heroImage,
            galleryImages: p.galleryImages,
            highlights: p.highlights,
            inclusions: p.inclusions,
            itinerary: (Array.isArray(p.itinerary) ? p.itinerary : []) as unknown as ItineraryDay[],
            detailData: (p.detailData ?? null) as unknown as PackageDetailData | null,
            overview: p.overview,
            destination: p.destination,
          })),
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

  return { fromDatabase: false, items };
}

export async function getPackageBySlug(slugOrExternalId: string): Promise<{
  item: PackageDTO | null;
  reviews: ReviewDTO[];
  fromDatabase: boolean;
}> {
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
      return {
        fromDatabase: true,
        item: {
          id: pkg.id,
          slug: pkg.slug,
          externalId: pkg.externalId ?? null,
          title: pkg.title,
          subtitle: pkg.subtitle,
          category: pkg.category,
          planTier: pkg.planTier ?? "Most Popular",
          exCities: Array.isArray(pkg.exCities) ? pkg.exCities : [],
          routeLabel: pkg.routeLabel ?? "",
          travelWindow: pkg.travelWindow ?? "",
          flightInfo: pkg.flightInfo ?? "",
          moreCitiesCount: pkg.moreCitiesCount ?? 0,
          hotelTier: pkg.hotelTier ?? "4 Star Hotels",
          mealPlan: pkg.mealPlan ?? null,
          sightseeingTag: pkg.sightseeingTag ?? null,
          seatsLeft: pkg.seatsLeft ?? 20,
          seatsTotal: pkg.seatsTotal ?? 40,
          seatDates: pkg.seatDates ?? null,
          badges: Array.isArray(pkg.badges) ? pkg.badges : [],
          hasMultiplePlans: Boolean(pkg.hasMultiplePlans),
          emiAvailable: Boolean(pkg.emiAvailable),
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
          itinerary: (Array.isArray(pkg.itinerary) ? pkg.itinerary : []) as unknown as ItineraryDay[],
          detailData: (pkg.detailData ?? null) as unknown as PackageDetailData | null,
          overview: pkg.overview,
          destination: pkg.destination,
        },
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

  const fallback =
    mapFallbackPackages().find(
      (p) => p.slug === slugOrExternalId || p.externalId === slugOrExternalId
    ) ?? null;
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
