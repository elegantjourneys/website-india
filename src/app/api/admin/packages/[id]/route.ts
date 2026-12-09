import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { resolvePackageFrontVisibility } from "@/lib/seat-availability";
import type { PackageSyncSummary } from "@/lib/sync-queries";
import type { PackageDetailData } from "@/types/package-detail";

const cleanStringArraySchema = z
  .array(z.unknown())
  .transform((arr) =>
    arr
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object") {
          const rec = item as Record<string, unknown>;
          return String(
            rec.title ?? rec.name ?? rec.label ?? rec.text ?? ""
          ).trim();
        }
        return "";
      })
      .filter(Boolean)
  );

const optString = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .nullable()
    .optional()
    .transform((v) => (v === undefined || v === null ? undefined : v));

const itineraryDaySchema = z.object({
  day: z.coerce.number().int().min(1).max(60),
  title: z.string().trim().max(500).default(""),
  activities: cleanStringArraySchema.default([]),
});

const hotelSchema = z.object({
  name: z.string().trim().min(1).max(300),
  star: z.coerce.number().int().min(1).max(7).default(4),
  nights: z.coerce.number().int().min(0).max(60).default(1),
  location: z
    .string()
    .trim()
    .max(300)
    .nullable()
    .optional()
    .transform((v) => v ?? ""),
  roomType: z
    .string()
    .trim()
    .max(300)
    .nullable()
    .optional()
    .transform((v) => v ?? "Standard Room"),
  meal: z
    .string()
    .trim()
    .max(300)
    .nullable()
    .optional()
    .transform((v) => v ?? "Breakfast"),
  image: z
    .string()
    .nullable()
    .optional()
    .transform((v) => v ?? ""),
  url: z.string().nullable().optional(),
});

const planPatchSchema = z.object({
  code: z.string().trim().min(1),
  name: z.string().trim().min(1).max(200),
  tagline: z
    .string()
    .trim()
    .max(400)
    .nullable()
    .optional()
    .transform((v) => v ?? ""),
  badge: z.string().trim().max(120).nullable().optional(),
  defaultDelta: z.coerce.number().int().min(-500000).max(5000000),
  includesFlights: z.boolean().default(true),
  includesStay: z.boolean().default(true),
  inclusions: cleanStringArraySchema.default([]),
  exclusions: cleanStringArraySchema.default([]),
  sightseeing: cleanStringArraySchema.default([]),
  itinerary: z.array(itineraryDaySchema).nullable().optional(),
  hotels: z.array(hotelSchema).nullable().optional(),
});

const datePatchSchema = z.object({
  date: z.string().trim().min(1),
  seatsLeft: z.coerce.number().int().min(0).max(500),
  totalSeats: z.coerce.number().int().min(1).max(500),
  pricePerPerson: z.coerce.number().int().min(0).max(5000000),
  status: z.enum(["open", "closed"]),
});

const addonPatchSchema = z.object({
  code: z.string().trim().min(1),
  title: z.string().trim().min(1).max(300),
  pricePerPerson: z.coerce.number().int().min(0).max(1000000),
  subtitle: z.string().trim().max(500).nullable().optional(),
  inclusions: cleanStringArraySchema.default([]),
  type: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => v || "paid_addon"),
});

const updatePackageSchema = z.object({
  showOnFront: z.boolean().nullable().optional(),
  title: z.string().trim().min(1).max(300).optional(),
  subtitle: optString(1000),
  overview: optString(15000),
  heroTitle: optString(500),
  heroDurationLine: optString(200),
  routeLabel: optString(500),
  travelWindow: optString(200),
  flightInfo: optString(500),
  hotelTier: optString(200),
  mealPlan: z.string().trim().max(200).nullable().optional(),
  sightseeingTag: z.string().trim().max(200).nullable().optional(),
  pricePerGuest: z.coerce.number().int().min(0).max(10000000).optional(),
  seatsLeft: z.coerce.number().int().min(0).max(2000).optional(),
  seatsTotal: z.coerce.number().int().min(1).max(2000).optional(),
  heroImage: z.string().trim().min(1).max(2000).optional(),
  galleryImages: cleanStringArraySchema.optional(),
  heroImageLocked: z.boolean().nullable().optional(),
  highlights: cleanStringArraySchema.optional(),
  sightseeingList: cleanStringArraySchema.optional(),
  inclusions: cleanStringArraySchema.optional(),
  exclusions: cleanStringArraySchema.optional(),
  itineraryDays: z.array(itineraryDaySchema).optional(),
  paymentCancellation: z
    .object({
      paymentTerms: cleanStringArraySchema.default([]),
      cancellationPolicy: cleanStringArraySchema.default([]),
      refundPolicy: cleanStringArraySchema.default([]),
    })
    .nullable()
    .optional(),
  paymentCancellationLocked: z.boolean().nullable().optional(),
  applyPolicyToAll: z.boolean().optional(),
  termsConditions: cleanStringArraySchema.optional(),
  hotels: z.array(hotelSchema).optional(),
  plans: z.array(planPatchSchema).optional(),
  departureDates: z.array(datePatchSchema).optional(),
  addons: z.array(addonPatchSchema).optional(),
});

function buildSummaryFromPackage(p: {
  id: string;
  slug: string;
  externalId: string | null;
  title: string;
  sourceUrl: string | null;
  heroImage: string;
  pricePerGuest: number;
  seatsLeft: number;
  hasMultiplePlans: boolean;
  lastSyncedAt: Date | null;
  detailData: unknown;
  destination: { name: string } | null;
}): PackageSyncSummary {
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

  const frontState = resolvePackageFrontVisibility(
    p.seatsLeft,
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
    seatsLeft: p.seatsLeft,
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
}

function makeEmptyDetailData(pkg: {
  title: string;
  durationDays: number;
  highlights: string[];
  inclusions: string[];
  itinerary: unknown;
}): PackageDetailData {
  const fallbackDays = Array.isArray(pkg.itinerary)
    ? (pkg.itinerary as Array<{
        day?: number;
        title?: string;
        description?: string;
      }>).map((d, idx) => ({
        day: Number(d.day ?? idx + 1),
        title: String(d.title ?? `Day ${idx + 1}`),
        activities: d.description ? [String(d.description)] : [],
      }))
    : [];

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
    itineraryDays: fallbackDays,
  };
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const pkg = await prisma.package.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      include: { destination: { select: { name: true, slug: true } } },
    });

    if (!pkg) {
      return NextResponse.json({ error: "Package not found." }, { status: 404 });
    }

    const baseDetail =
      ((pkg.detailData ?? null) as PackageDetailData | null) ??
      makeEmptyDetailData(pkg);

    const itineraryDays =
      baseDetail.itineraryDays && baseDetail.itineraryDays.length > 0
        ? baseDetail.itineraryDays
        : makeEmptyDetailData(pkg).itineraryDays;

    const normalizedDetail: PackageDetailData = {
      ...baseDetail,
      showOnFront: baseDetail.showOnFront ?? null,
      paymentCancellationLocked: Boolean(baseDetail.paymentCancellationLocked),
      heroTitle: baseDetail.heroTitle ?? pkg.title,
      heroDurationLine:
        baseDetail.heroDurationLine ??
        `${Math.max(1, pkg.durationDays - 1)} Nights / ${pkg.durationDays} Days`,
      inclusions:
        baseDetail.inclusions && baseDetail.inclusions.length > 0
          ? baseDetail.inclusions
          : pkg.inclusions,
      exclusions: baseDetail.exclusions ?? [],
      sightseeingList:
        baseDetail.sightseeingList && baseDetail.sightseeingList.length > 0
          ? baseDetail.sightseeingList
          : pkg.highlights,
      itineraryDays,
      paymentCancellation: baseDetail.paymentCancellation ?? {
        paymentTerms: ["30% at the time of booking", "Remaining at D-25"],
        cancellationPolicy: [
          "15% chargeable - If cancelled 46+ days from travel",
          "30% chargeable - If cancelled between 25-45 days from travel",
          "100% chargeable - If cancelled within 25 days from travel",
        ],
        refundPolicy: [],
      },
      termsConditions: baseDetail.termsConditions ?? [],
    };

    return NextResponse.json({
      ok: true,
      package: {
        id: pkg.id,
        slug: pkg.slug,
        title: pkg.title,
        subtitle: pkg.subtitle,
        overview: pkg.overview,
        destinationName: pkg.destination?.name ?? "India",
        routeLabel: pkg.routeLabel,
        travelWindow: pkg.travelWindow,
        flightInfo: pkg.flightInfo,
        hotelTier: pkg.hotelTier,
        mealPlan: pkg.mealPlan,
        sightseeingTag: pkg.sightseeingTag,
        pricePerGuest: pkg.pricePerGuest,
        seatsLeft: pkg.seatsLeft,
        seatsTotal: pkg.seatsTotal,
        durationDays: pkg.durationDays,
        heroImage: pkg.heroImage,
        galleryImages: pkg.galleryImages ?? [],
        sourceImageUrl: pkg.sourceImageUrl ?? null,
        externalId: pkg.externalId ?? null,
        highlights: pkg.highlights,
        showOnFront: normalizedDetail.showOnFront ?? null,
        heroImageLocked: Boolean(normalizedDetail.heroImageLocked),
        removedFromLive: Boolean(normalizedDetail.removedFromLive),
        removedFromLiveAt: normalizedDetail.removedFromLiveAt ?? null,
        detailData: normalizedDetail,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load package.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = updatePackageSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const pathStr = issue?.path?.length ? `${issue.path.join(".")}: ` : "";
    return NextResponse.json(
      {
        error: `Invalid package update payload (${pathStr}${issue?.message ?? "validation failed"}).`,
      },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.package.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      include: { destination: { select: { name: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Package not found." }, { status: 404 });
    }

    const input = parsed.data;
    const prevDetail: PackageDetailData =
      ((existing.detailData ?? null) as PackageDetailData | null) ??
      makeEmptyDetailData(existing);

    const nextDetail: PackageDetailData = { ...prevDetail };

    if (input.showOnFront !== undefined) {
      if (input.showOnFront === null) {
        delete nextDetail.showOnFront;
      } else {
        nextDetail.showOnFront = input.showOnFront;
      }
    }
    if (input.heroTitle !== undefined) {
      nextDetail.heroTitle = input.heroTitle || (input.title ?? existing.title);
    }
    if (input.heroDurationLine !== undefined) {
      nextDetail.heroDurationLine = input.heroDurationLine;
    }
    if (input.sightseeingList !== undefined) {
      nextDetail.sightseeingList = input.sightseeingList;
    }
    if (input.inclusions !== undefined) {
      nextDetail.inclusions = input.inclusions;
    }
    if (input.exclusions !== undefined) {
      nextDetail.exclusions = input.exclusions;
    }
    if (input.itineraryDays !== undefined) {
      nextDetail.itineraryDays = input.itineraryDays.map((d, idx) => ({
        day: d.day || idx + 1,
        title: d.title,
        activities: d.activities,
      }));
    }
    if (input.paymentCancellation) {
      nextDetail.paymentCancellation = {
        paymentTerms: input.paymentCancellation.paymentTerms,
        cancellationPolicy: input.paymentCancellation.cancellationPolicy,
        ...(input.paymentCancellation.refundPolicy.length > 0
          ? { refundPolicy: input.paymentCancellation.refundPolicy }
          : {}),
      };
    }
    if (input.termsConditions !== undefined) {
      nextDetail.termsConditions = input.termsConditions;
    }
    if (input.paymentCancellationLocked !== undefined) {
      if (input.paymentCancellationLocked === true) {
        nextDetail.paymentCancellationLocked = true;
      } else {
        delete nextDetail.paymentCancellationLocked;
      }
    } else if (input.applyPolicyToAll) {
      nextDetail.paymentCancellationLocked = true;
    }
    if (input.heroImageLocked !== undefined) {
      if (input.heroImageLocked === true) {
        nextDetail.heroImageLocked = true;
      } else {
        delete nextDetail.heroImageLocked;
      }
    }
    if (input.hotels !== undefined) {
      nextDetail.hotels = input.hotels.map((h) => ({
        name: h.name,
        star: h.star,
        nights: h.nights,
        location: h.location,
        roomType: h.roomType,
        meal: h.meal,
        image: h.image,
        url: h.url ?? null,
      }));
    }
    if (input.plans !== undefined) {
      const existingPlansByCode = new Map(
        (prevDetail.plans ?? []).map((pl) => [pl.code, pl])
      );
      nextDetail.plans = input.plans.map((pl) => {
        const oldPl = existingPlansByCode.get(pl.code);
        return {
          code: pl.code,
          name: pl.name,
          tagline: pl.tagline,
          badge: pl.badge ?? null,
          isDefault: oldPl?.isDefault ?? false,
          defaultDelta: pl.defaultDelta,
          priceDeltaByDate: oldPl?.priceDeltaByDate ?? {},
          extras: oldPl?.extras ?? [],
          includesFlights: pl.includesFlights,
          includesStay: pl.includesStay,
          sightseeing: pl.sightseeing,
          inclusions: pl.inclusions,
          exclusions: pl.exclusions,
          compareRows: oldPl?.compareRows ?? {},
          hotels: pl.hotels ?? oldPl?.hotels ?? null,
          itinerary: pl.itinerary ?? oldPl?.itinerary ?? null,
        };
      });
    }
    if (input.departureDates !== undefined) {
      const existingDatesByDate = new Map(
        (prevDetail.departureDates ?? []).map((dt) => [dt.date, dt])
      );
      nextDetail.departureDates = input.departureDates.map((dt) => {
        const oldDt = existingDatesByDate.get(dt.date);
        return {
          date: dt.date,
          totalSeats: Math.max(dt.seatsLeft, dt.totalSeats),
          seatsLeft: dt.seatsLeft,
          pricePerPerson: dt.pricePerPerson,
          status: dt.status,
          paxPricing: oldDt?.paxPricing ?? {},
        };
      });
    }
    if (input.addons !== undefined) {
      nextDetail.addons = input.addons.map((a) => ({
        code: a.code,
        title: a.title,
        pricePerPerson: a.pricePerPerson,
        subtitle: a.subtitle ?? null,
        inclusions: a.inclusions,
        type: a.type,
      }));
    }

    const nextSimpleItinerary =
      input.itineraryDays !== undefined
        ? input.itineraryDays.map((d) => ({
            day: d.day,
            title: d.title,
            location:
              (input.routeLabel ?? existing.routeLabel).split("+")[0]?.trim() ||
              existing.destination?.name ||
              existing.title,
            description: d.activities.join(" "),
            stay: input.hotelTier ?? existing.hotelTier,
          }))
        : undefined;

    const computedOpenSeatsLeft =
      input.departureDates !== undefined && input.departureDates.length > 0
        ? input.departureDates
            .filter((dt) => dt.status !== "closed" && dt.seatsLeft > 0)
            .reduce((sum, dt) => sum + dt.seatsLeft, 0)
        : undefined;

    const effectiveNextSeatsLeft =
      input.seatsLeft !== undefined && input.seatsLeft !== existing.seatsLeft
        ? input.seatsLeft
        : computedOpenSeatsLeft !== undefined
        ? computedOpenSeatsLeft
        : input.seatsLeft;

    const updated = await prisma.package.update({
      where: { id: existing.id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.subtitle !== undefined ? { subtitle: input.subtitle } : {}),
        ...(input.overview !== undefined ? { overview: input.overview } : {}),
        ...(input.routeLabel !== undefined
          ? { routeLabel: input.routeLabel }
          : {}),
        ...(input.travelWindow !== undefined
          ? { travelWindow: input.travelWindow }
          : {}),
        ...(input.flightInfo !== undefined
          ? { flightInfo: input.flightInfo }
          : {}),
        ...(input.hotelTier !== undefined ? { hotelTier: input.hotelTier } : {}),
        ...(input.mealPlan !== undefined ? { mealPlan: input.mealPlan } : {}),
        ...(input.sightseeingTag !== undefined
          ? { sightseeingTag: input.sightseeingTag }
          : {}),
        ...(input.pricePerGuest !== undefined
          ? { pricePerGuest: input.pricePerGuest }
          : {}),
        ...(effectiveNextSeatsLeft !== undefined
          ? { seatsLeft: effectiveNextSeatsLeft }
          : {}),
        ...(input.seatsTotal !== undefined
          ? { seatsTotal: input.seatsTotal }
          : {}),
        ...(input.heroImage !== undefined ? { heroImage: input.heroImage } : {}),
        ...(input.galleryImages !== undefined
          ? {
              galleryImages: Array.from(
                new Set(
                  [
                    input.heroImage ?? existing.heroImage,
                    ...input.galleryImages,
                  ].filter(Boolean)
                )
              ),
            }
          : input.heroImage !== undefined
          ? {
              galleryImages: Array.from(
                new Set(
                  [
                    input.heroImage,
                    ...(existing.galleryImages ?? []).filter(
                      (g) => g && g !== existing.heroImage
                    ),
                  ].filter(Boolean)
                )
              ),
            }
          : {}),
        ...(input.highlights !== undefined
          ? { highlights: input.highlights }
          : {}),
        ...(input.inclusions !== undefined
          ? { inclusions: input.inclusions }
          : {}),
        ...(nextSimpleItinerary
          ? { itinerary: nextSimpleItinerary as unknown as object[] }
          : {}),
        detailData: nextDetail as unknown as object,
      },
      include: { destination: { select: { name: true } } },
    });

    const allUpdatedPackages = [updated];
    if (input.applyPolicyToAll) {
      const shouldLock = input.paymentCancellationLocked !== false;
      if (shouldLock && !nextDetail.paymentCancellationLocked) {
        nextDetail.paymentCancellationLocked = true;
        await prisma.package.update({
          where: { id: updated.id },
          data: { detailData: nextDetail as unknown as object },
        });
        updated.detailData = nextDetail as unknown as object;
      }

      const otherPackages = await prisma.package.findMany({
        where: { id: { not: updated.id } },
        include: { destination: { select: { name: true } } },
      });

      const sharedPaymentCancellation = nextDetail.paymentCancellation ?? null;
      const sharedTermsConditions =
        input.termsConditions !== undefined
          ? nextDetail.termsConditions ?? []
          : prevDetail.termsConditions;

      if (otherPackages.length > 0) {
        const updatedOthers = await prisma.$transaction(
          otherPackages.map((other) => {
            const otherBase =
              ((other.detailData ?? null) as PackageDetailData | null) ??
              makeEmptyDetailData(other);
            const otherNext: PackageDetailData = {
              ...otherBase,
              paymentCancellation: sharedPaymentCancellation,
              ...(sharedTermsConditions !== undefined
                ? { termsConditions: sharedTermsConditions }
                : {}),
            };
            if (shouldLock) {
              otherNext.paymentCancellationLocked = true;
            } else {
              delete otherNext.paymentCancellationLocked;
            }
            return prisma.package.update({
              where: { id: other.id },
              data: { detailData: otherNext as unknown as object },
              include: { destination: { select: { name: true } } },
            });
          })
        );
        allUpdatedPackages.push(...updatedOthers);
      }
    }

    try {
      revalidatePath("/", "layout");
      revalidatePath("/journeys");
      revalidatePath("/destinations");
      for (const pkgItem of allUpdatedPackages) {
        revalidatePath(`/journeys/${pkgItem.slug}`);
        revalidatePath(`/departure/${pkgItem.slug}`);
      }
      revalidatePath("/admin");
    } catch {
      // ignore revalidation errors
    }

    return NextResponse.json({
      ok: true,
      summary: buildSummaryFromPackage(updated),
      updatedSummaries: allUpdatedPackages.map(buildSummaryFromPackage),
      appliedToAllCount: input.applyPolicyToAll ? allUpdatedPackages.length : 0,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to save package.",
      },
      { status: 500 }
    );
  }
}
