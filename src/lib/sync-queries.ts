import { prisma } from "@/lib/prisma";
import {
  resolvePackageFrontVisibility,
  type FrontVisibilityReason,
} from "@/lib/seat-availability";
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
  seatsLeft: number;
  hasMultiplePlans: boolean;
  showOnFront: boolean | null;
  removedFromLive: boolean;
  removedFromLiveAt: string | null;
  paymentCancellationLocked: boolean;
  isVisibleOnFront: boolean;
  frontVisibilityReason: FrontVisibilityReason;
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
  let logRows: Array<{
    id: string;
    sourceUrl: string;
    syncScope?: string | null;
    packageSlug?: string | null;
    packageTitle?: string | null;
    status: string;
    packagesFound: number;
    packagesSynced: number;
    imagesDownloaded: number;
    message: string | null;
    startedAt: Date;
    finishedAt: Date | null;
  }> = [];

  let pkgRows: Array<{
    id: string;
    slug: string;
    externalId: string | null;
    title: string;
    sourceUrl?: string | null;
    heroImage: string;
    pricePerGuest: number;
    seatsLeft?: number;
    hasMultiplePlans: boolean;
    lastSyncedAt?: Date | null;
    detailData?: unknown;
    destination?: { name: string } | null;
  }> = [];

  try {
    const [fetchedLogs, fetchedPkgs] = await Promise.all([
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
          seatsLeft: true,
          hasMultiplePlans: true,
          lastSyncedAt: true,
          detailData: true,
          destination: { select: { name: true } },
        },
      }),
    ]);
    logRows = fetchedLogs;
    pkgRows = fetchedPkgs;
  } catch {
    // Fallback for production databases with older schema columns
    try {
      logRows = await prisma.syncLog.findMany({
        orderBy: { startedAt: "desc" },
        select: {
          id: true,
          sourceUrl: true,
          status: true,
          packagesFound: true,
          packagesSynced: true,
          imagesDownloaded: true,
          message: true,
          startedAt: true,
          finishedAt: true,
        },
      });
    } catch {
      logRows = [];
    }

    try {
      pkgRows = await prisma.package.findMany({
        orderBy: { pricePerGuest: "asc" },
        select: {
          id: true,
          slug: true,
          externalId: true,
          title: true,
          heroImage: true,
          pricePerGuest: true,
          seatsLeft: true,
          hasMultiplePlans: true,
          destination: { select: { name: true } },
        },
      });
    } catch {
      pkgRows = [];
    }
  }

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
    const plans = Array.isArray(d?.plans) ? d.plans : [];
    const dates = Array.isArray(d?.departureDates) ? d.departureDates : [];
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

    const seatsLeft = Number(p.seatsLeft ?? 0);
    const frontState = resolvePackageFrontVisibility(
      seatsLeft,
      d?.showOnFront,
      d?.removedFromLive
    );

    return {
      id: p.id,
      slug: p.slug,
      externalId: p.externalId,
      title: p.title,
      destinationName: p.destination?.name ?? "India",
      sourceUrl: p.sourceUrl ?? null,
      heroImage: p.heroImage,
      pricePerGuest: p.pricePerGuest,
      seatsLeft,
      hasMultiplePlans: Boolean(p.hasMultiplePlans),
      showOnFront: d?.showOnFront ?? null,
      removedFromLive: Boolean(d?.removedFromLive),
      removedFromLiveAt: d?.removedFromLiveAt ?? null,
      paymentCancellationLocked: Boolean(d?.paymentCancellationLocked),
      isVisibleOnFront: frontState.visible,
      frontVisibilityReason: frontState.reason,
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
