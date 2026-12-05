import { prisma } from "@/lib/prisma";
import type { PackageDetailData } from "@/types/package-detail";

export interface SyncLogItem {
  id: string;
  sourceUrl: string;
  syncScope: string;
  packageSlug: string | null;
  packageTitle: string | null;
  status: string;
  packagesFound: number;
  packagesSynced: number;
  imagesDownloaded: number;
  message: string | null;
  startedAt: string;
  finishedAt: string | null;
}

export interface PackageSyncSummary {
  id: string;
  slug: string;
  externalId: string | null;
  title: string;
  destinationName: string;
  sourceUrl: string | null;
  heroImage: string;
  pricePerGuest: number;
  hasMultiplePlans: boolean;
  lastSyncedAt: string | null;
  plansCount: number;
  planLabels: string[];
  flightsCount: number;
  datesCount: number;
  openDatesCount: number;
  pickupCitiesCount: number;
  hotelsCount: number;
  addonsCount: number;
  itineraryDaysCount: number;
  hasExpert: boolean;
}

export async function getSyncDashboardSnapshot(): Promise<{
  logs: SyncLogItem[];
  packages: PackageSyncSummary[];
  packageCount: number;
}> {
  const [logRows, pkgRows] = await Promise.all([
    prisma.syncLog.findMany({
      orderBy: { startedAt: "desc" },
    }),
    prisma.package.findMany({
      orderBy: [
        { destination: { sortOrder: "asc" } },
        { pricePerGuest: "asc" },
      ],
      select: {
        id: true,
        slug: true,
        externalId: true,
        title: true,
        sourceUrl: true,
        heroImage: true,
        pricePerGuest: true,
        hasMultiplePlans: true,
        lastSyncedAt: true,
        detailData: true,
        destination: { select: { name: true } },
      },
    }),
  ]);

  const logs: SyncLogItem[] = logRows.map((r) => ({
    id: r.id,
    sourceUrl: r.sourceUrl,
    syncScope: r.syncScope ?? "ALL",
    packageSlug: r.packageSlug ?? null,
    packageTitle: r.packageTitle ?? null,
    status: r.status,
    packagesFound: r.packagesFound,
    packagesSynced: r.packagesSynced,
    imagesDownloaded: r.imagesDownloaded,
    message: r.message,
    startedAt: r.startedAt.toISOString(),
    finishedAt: r.finishedAt ? r.finishedAt.toISOString() : null,
  }));

  const packages: PackageSyncSummary[] = pkgRows.map((p) => {
    const d = (p.detailData ?? null) as PackageDetailData | null;
    const plans = d?.plans ?? [];
    const dates = d?.departureDates ?? [];
    const openDates = dates.filter(
      (dt) => dt.status !== "closed" && dt.seatsLeft > 0
    );

    const uniqueCityKeys = new Set<string>();
    for (const pu of d?.pickupOptions ?? []) {
      if (pu.cityLabel) uniqueCityKeys.add(pu.cityLabel.toLowerCase());
    }
    for (const cab of d?.connectingCabs ?? []) {
      if (cab.city) uniqueCityKeys.add(cab.city.toLowerCase());
    }

    const planHotelsMax = plans.reduce(
      (max, pl) => Math.max(max, pl.hotels?.length ?? 0),
      0
    );

    return {
      id: p.id,
      slug: p.slug,
      externalId: p.externalId,
      title: p.title,
      destinationName: p.destination.name,
      sourceUrl: p.sourceUrl,
      heroImage: p.heroImage,
      pricePerGuest: p.pricePerGuest,
      hasMultiplePlans: p.hasMultiplePlans,
      lastSyncedAt: p.lastSyncedAt ? p.lastSyncedAt.toISOString() : null,
      plansCount: plans.length,
      planLabels: plans.map((pl) => pl.name),
      flightsCount: d?.flightSegments?.length ?? 0,
      datesCount: dates.length,
      openDatesCount: openDates.length,
      pickupCitiesCount: uniqueCityKeys.size || 1,
      hotelsCount: Math.max(d?.hotels?.length ?? 0, planHotelsMax),
      addonsCount: d?.addons?.length ?? 0,
      itineraryDaysCount: d?.itineraryDays?.length ?? 0,
      hasExpert: Boolean(d?.expert),
    };
  });

  return {
    logs,
    packages,
    packageCount: packages.length,
  };
}
