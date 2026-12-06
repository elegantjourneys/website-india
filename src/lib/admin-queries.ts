import { prisma } from "@/lib/prisma";
import { getSyncDashboardSnapshot } from "@/lib/sync-queries";
import { getCommissionRule } from "@/lib/commission-server";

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
  guestsCount: number;
  budgetTier: string;
  travelStyle: string | null;
  notes: string | null;
  status: string;
  createdAt: string;
}

export interface AdminDestinationStat {
  id: string;
  slug: string;
  name: string;
  region: string;
  packageCount: number;
  startingPrice: number;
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

export async function getAdminDashboardData() {
  const [
    syncSnapshot,
    inquiriesRows,
    destinationsRows,
    subscribersRows,
    reviewsCount,
    journalCount,
    commissionRule,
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
            package: { select: { title: true, slug: true } },
          },
        }),
      []
    ),
    safeAdminQuery(
      () =>
        prisma.destination.findMany({
          orderBy: { sortOrder: "asc" },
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
    safeAdminQuery(() => prisma.journalArticle.count(), 0),
    getCommissionRule(),
  ]);

  const inquiries: AdminInquiryItem[] = inquiriesRows.map((i) => ({
    id: i.id,
    referenceCode: i.referenceCode,
    fullName: i.fullName,
    email: i.email,
    phone: i.phone,
    packageTitle: i.package?.title ?? null,
    packageSlug: i.package?.slug ?? null,
    destinationSlug: i.destinationSlug,
    travelDate: i.travelDate,
    guestsCount: i.guestsCount,
    budgetTier: i.budgetTier,
    travelStyle: i.travelStyle,
    notes: i.notes,
    status: i.status,
    createdAt: i.createdAt.toISOString(),
  }));

  const destinations: AdminDestinationStat[] = destinationsRows
    .map((d) => {
      const prices = d.packages.map((p) => p.pricePerGuest);
      return {
        id: d.id,
        slug: d.slug,
        name: d.name,
        region: d.region,
        packageCount: d.packages.length,
        startingPrice: prices.length > 0 ? Math.min(...prices) : 0,
      };
    })
    .filter((d) => d.packageCount > 0);

  const subscribers: AdminSubscriberItem[] = subscribersRows.map((s) => ({
    id: s.id,
    email: s.email,
    createdAt: s.createdAt.toISOString(),
  }));

  return {
    ...syncSnapshot,
    inquiries,
    destinations,
    subscribers,
    reviewsCount,
    journalCount,
    commissionRule,
  };
}
