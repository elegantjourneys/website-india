import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  applyCommissionToDetailData,
  calculateCommissionBreakdown,
  resolveStartingOffer,
} from "@/lib/commission";
import { getCommissionRule } from "@/lib/commission-server";
import { applyFlashSaleDiscount } from "@/lib/flash-sale";
import { getFlashSaleRule } from "@/lib/flash-sale-server";
import {
  validateEmailAddress,
  validateFullName,
  validatePhoneNumber,
} from "@/lib/form-validation";
import { verifyEmailVerifiedToken } from "@/lib/email-otp";
import {
  buildAdminNotificationEmail,
  buildUserConfirmationEmail,
  type SubmissionEmailDetails,
} from "@/lib/email-templates";
import { getMailerConfig, isMailerConfigured, sendMail } from "@/lib/mailer";
import {
  calculateBookingQuote,
  type BookingSelectionSnapshot,
} from "@/lib/package-pricing";
import type { PackageDetailData } from "@/types/package-detail";

const inquirySchema = z
  .object({
    fullName: z.string().trim().min(2, "Please provide your full name."),
    email: z.string().trim().email("Please enter a valid email address."),
    phone: z
      .string()
      .trim()
      .length(10, "Please enter a valid 10-digit phone or WhatsApp number."),
    packageSlug: z.string().trim().optional().nullable(),
  destinationSlug: z.string().trim().optional().nullable(),
  selectedPlan: z.string().trim().optional().nullable(),
  selectedCity: z.string().trim().optional().nullable(),
  transferMode: z.string().trim().optional().nullable(),
  travellers: z
    .object({
      adults: z.coerce.number().int().min(1).max(24).default(2),
      childWb: z.coerce.number().int().min(0).max(24).default(0),
      childWob: z.coerce.number().int().min(0).max(24).default(0),
      infants: z.coerce.number().int().min(0).max(24).default(0),
    })
    .optional(),
  selectedAddonCodes: z.array(z.string().trim()).optional().default([]),
  travelDate: z.string().trim().optional().nullable(),
  durationDays: z.coerce.number().int().min(2).max(45).optional().nullable(),
  guestsCount: z.coerce.number().int().min(1).max(24).default(2),
  budgetTier: z.string().trim().min(2, "Please choose a preferred investment tier."),
  travelStyle: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
  otpVerifiedToken: z
    .string()
    .trim()
    .min(10, "Please verify your email address with the OTP before submitting."),
  otpPurpose: z.enum(["hold-seats", "inquire"]).optional(),
})
.superRefine((val, ctx) => {
  const nameErr = validateFullName(val.fullName);
  if (nameErr) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["fullName"], message: nameErr });
  }
  const emailErr = validateEmailAddress(val.email);
  if (emailErr) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["email"], message: emailErr });
  }
  const phoneErr = validatePhoneNumber(val.phone);
  if (phoneErr) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["phone"], message: phoneErr });
  }
});

function generateReferenceCode(): string {
  const year = new Date().getFullYear();
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `EI-${year}-${digits}`;
}

function extractPlanCodeHint(
  explicitPlan: string | null | undefined,
  notes: string | null | undefined
): string | null {
  if (explicitPlan?.trim()) return explicitPlan.trim().toLowerCase();
  if (!notes) return null;
  const match = notes.match(/Plan:\s*([a-zA-Z0-9_-]+)/i);
  return match ? match[1].trim().toLowerCase() : null;
}

function resolveRawBaseOfferForInquiry(
  rawDetail: PackageDetailData | null,
  fallbackPricePerGuest: number,
  fallbackPlanTier: string | null,
  planHint: string | null,
  travelDate: string | null | undefined
): {
  basePricePerGuest: number;
  planCode: string | null;
  planName: string;
} {
  const isoDate =
    travelDate && /^\d{4}-\d{2}-\d{2}$/.test(travelDate.trim())
      ? travelDate.trim()
      : undefined;

  if (isoDate && rawDetail?.departureDates?.length) {
    const exactDateRow = rawDetail.departureDates.find((d) => d.date === isoDate);
    if (exactDateRow) {
      const minPax = Math.max(1, rawDetail.minPax ?? 2);
      const paxKey: "adult_1" | "adult_2" = minPax === 1 ? "adult_1" : "adult_2";
      const baseAdult =
        (paxKey === "adult_1" ? exactDateRow.paxPricing?.adult_1 : undefined) ??
        exactDateRow.paxPricing?.adult_2 ??
        exactDateRow.paxPricing?.adult_1 ??
        exactDateRow.pricePerPerson;

      const plans = rawDetail.plans ?? [];
      const matchedPlan =
        (planHint
          ? plans.find(
              (p) =>
                p.code.toLowerCase() === planHint ||
                p.name.toLowerCase().includes(planHint)
            )
          : undefined) ??
        plans.find((p) => p.isDefault) ??
        plans[0];

      if (matchedPlan) {
        const rawDelta =
          (paxKey === "adult_1"
            ? matchedPlan.priceDeltaByDate?.[isoDate]?.adult_1
            : undefined) ??
          matchedPlan.priceDeltaByDate?.[isoDate]?.adult_2 ??
          matchedPlan.priceDeltaByDate?.[isoDate]?.adult_1 ??
          matchedPlan.defaultDelta ??
          0;
        const delta =
          typeof rawDelta === "number" ? rawDelta : Number(rawDelta) || 0;
        return {
          basePricePerGuest: Math.max(1000, Math.round(baseAdult + delta)),
          planCode: matchedPlan.code,
          planName: matchedPlan.name,
        };
      }

      return {
        basePricePerGuest: Math.max(1000, Math.round(baseAdult)),
        planCode: null,
        planName: fallbackPlanTier ?? "Standard",
      };
    }
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const offer = resolveStartingOffer(
    rawDetail,
    fallbackPricePerGuest,
    fallbackPlanTier,
    planHint,
    todayIso
  );
  return {
    basePricePerGuest:
      offer.pricePerPerson > 0 ? offer.pricePerPerson : fallbackPricePerGuest,
    planCode: offer.planCode,
    planName: offer.planName,
  };
}

function isInternalHost(host: string): boolean {
  return /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$/i.test(
    host.trim()
  );
}

function resolvePublicOrigin(request: NextRequest): string {
  const fwdHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const fwdProto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (fwdHost && !isInternalHost(fwdHost)) {
    return `${fwdProto}://${fwdHost}`;
  }

  const hostHeader = request.headers.get("host")?.trim();
  if (hostHeader && !isInternalHost(hostHeader)) {
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
    return `${proto}://${hostHeader}`;
  }

  const originHeader = request.headers.get("origin")?.trim();
  if (originHeader) {
    try {
      return new URL(originHeader).origin;
    } catch {
      // ignore invalid origin header
    }
  }

  const refererHeader = request.headers.get("referer")?.trim();
  if (refererHeader) {
    try {
      return new URL(refererHeader).origin;
    } catch {
      // ignore invalid referer header
    }
  }

  const envUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    process.env.APP_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  if (envUrl) return envUrl;

  return request.nextUrl?.origin || "";
}

async function persistPackageSnapshot(inquiryId: string, snapshot: object) {
  try {
    await prisma.$executeRawUnsafe(`
      ALTER TABLE "Inquiry" ADD COLUMN IF NOT EXISTS "packageSnapshot" JSONB
    `);
    const snapshotJson = JSON.stringify(snapshot);
    await prisma.$executeRaw`
      UPDATE "Inquiry"
      SET "packageSnapshot" = ${snapshotJson}::jsonb
      WHERE "id" = ${inquiryId}
    `;
  } catch {
    // Non-fatal if column migration is restricted; core inquiry already persisted
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = inquirySchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return NextResponse.json(
      {
        error: firstIssue ?? "Please review the highlighted inquiry fields.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;

  const otpCheck = verifyEmailVerifiedToken(
    data.otpVerifiedToken,
    data.email,
    data.otpPurpose
  );
  if (!otpCheck.ok) {
    return NextResponse.json({ error: otpCheck.error }, { status: 400 });
  }

  try {
    let packageId: string | null = null;
    let packageSnapshot: object | null = null;
    let emailPkgTitle: string | null = null;
    let emailDestName: string | null = data.destinationSlug || null;
    let emailPlanName: string | null = data.selectedPlan || null;
    let emailPricing: SubmissionEmailDetails["pricing"] = null;
    let emailBookingSummary: BookingSelectionSnapshot | null = null;

    if (data.packageSlug) {
      const [pkg, commissionRule, flashSaleRule] = await Promise.all([
        prisma.package.findFirst({
          where: {
            OR: [{ slug: data.packageSlug }, { externalId: data.packageSlug }],
          },
          include: {
            destination: { select: { name: true, slug: true, region: true } },
          },
        }),
        getCommissionRule(),
        getFlashSaleRule(),
      ]);

      if (pkg) {
        packageId = pkg.id;
        const d = (pkg.detailData ?? null) as PackageDetailData | null;
        const rawItinerary = Array.isArray(pkg.itinerary)
          ? (pkg.itinerary as Array<{
              day?: number;
              title?: string;
              description?: string;
            }>)
          : [];
        const itineraryDays =
          d?.itineraryDays && d.itineraryDays.length > 0
            ? d.itineraryDays.slice(0, 30)
            : rawItinerary.slice(0, 30).map((dayItem, idx) => ({
                day: Number(dayItem.day ?? idx + 1),
                title: String(dayItem.title ?? `Day ${idx + 1}`),
                activities: dayItem.description ? [String(dayItem.description)] : [],
              }));

        const planHint = extractPlanCodeHint(data.selectedPlan, data.notes);
        const rawOffer = resolveRawBaseOfferForInquiry(
          d,
          pkg.pricePerGuest,
          pkg.planTier,
          planHint,
          data.travelDate
        );
        const commBreakdown = calculateCommissionBreakdown(
          rawOffer.basePricePerGuest,
          commissionRule
        );
        const commissionedDetail = applyCommissionToDetailData(
          d,
          pkg.pricePerGuest,
          commissionRule
        );
        const bookingSummary = calculateBookingQuote({
          detail: commissionedDetail,
          fallbackPricePerGuest: calculateCommissionBreakdown(
            pkg.pricePerGuest,
            commissionRule
          ).finalPrice,
          fallbackPlanTier: pkg.planTier,
          exCities: pkg.exCities,
          selectedPlanCode: planHint,
          selectedDate: data.travelDate,
          selectedCityLabel: data.selectedCity,
          transferParam: data.transferMode,
          adultsInput: data.travellers?.adults ?? data.guestsCount,
          childWbInput: data.travellers?.childWb ?? 0,
          childWobInput: data.travellers?.childWob ?? 0,
          infantsInput: data.travellers?.infants ?? 0,
          selectedAddonCodes: data.selectedAddonCodes ?? [],
          flashSale: flashSaleRule,
          packageSlug: pkg.slug,
        });

        packageSnapshot = {
          slug: pkg.slug,
          title: pkg.title,
          subtitle: pkg.subtitle,
          overview: pkg.overview,
          heroImage: pkg.heroImage,
          destinationName: pkg.destination?.name ?? "India",
          routeLabel: pkg.routeLabel,
          travelWindow: pkg.travelWindow,
          flightInfo: pkg.flightInfo,
          hotelTier: pkg.hotelTier,
          mealPlan: pkg.mealPlan,
          sightseeingTag: pkg.sightseeingTag,
          pricePerGuest: commBreakdown.basePrice,
          basePricePerGuest: commBreakdown.basePrice,
          commissionAmount: commBreakdown.commissionAmount,
          commissionPricePerGuest: commBreakdown.finalPrice,
          commissionAppliedType: commBreakdown.appliedType,
          commissionAppliedLabel: commBreakdown.appliedLabel,
          commissionRuleMode: commissionRule.enabled
            ? commissionRule.mode
            : "PAUSED",
          selectedPlan: bookingSummary.planName ?? rawOffer.planName,
          selectedPlanCode: bookingSummary.planCode ?? rawOffer.planCode,
          selectedCity: bookingSummary.departureCity ?? (data.selectedCity || null),
          bookingSummary,
          pricingCapturedAt: new Date().toISOString(),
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

        emailPkgTitle = pkg.title;
        emailDestName = pkg.destination?.name ?? emailDestName;
        emailPlanName = bookingSummary.planName ?? rawOffer.planName ?? emailPlanName;
        const flashOffer = applyFlashSaleDiscount(
          commBreakdown.finalPrice,
          flashSaleRule,
          pkg.slug
        );
        emailPricing = {
          basePricePerGuest: commBreakdown.basePrice,
          commissionAmount: commBreakdown.commissionAmount,
          finalPricePerGuest: flashOffer.discountedPrice,
          appliedLabel: flashOffer.isApplied
            ? `${commBreakdown.appliedLabel} + Flash Sale (${flashOffer.discountLabel})`
            : commBreakdown.appliedLabel,
        };
        emailBookingSummary = bookingSummary;
      }
    }

    const inquiry = await prisma.inquiry.create({
      data: {
        referenceCode: generateReferenceCode(),
        fullName: data.fullName,
        email: data.email,
        phone: data.phone || null,
        packageId,
        destinationSlug: data.destinationSlug || null,
        travelDate: data.travelDate || null,
        durationDays: data.durationDays ?? null,
        guestsCount: data.guestsCount,
        budgetTier: data.budgetTier,
        travelStyle: data.travelStyle || null,
        notes: data.notes || null,
        status: "NEW",
      },
      select: {
        id: true,
        referenceCode: true,
        fullName: true,
        email: true,
        status: true,
        createdAt: true,
      },
    });

    if (packageSnapshot) {
      await persistPackageSnapshot(inquiry.id, packageSnapshot);
    }

    let userEmailSent = false;
    let adminEmailSent = false;

    if (isMailerConfigured()) {
      const mailerCfg = getMailerConfig();
      const isSeatHold = /seat hold/i.test(
        `${data.budgetTier} ${data.travelStyle ?? ""}`
      );
      const upiMatch = data.notes?.match(/UPI Ref:\s*([^|]+)/i);
      const upiRef = upiMatch ? upiMatch[1].trim() : null;
      const submittedAtIst = new Date(inquiry.createdAt).toLocaleString(
        "en-IN",
        { timeZone: "Asia/Kolkata" }
      );
      const origin = resolvePublicOrigin(request);

      const emailDetails: SubmissionEmailDetails = {
        isSeatHold,
        referenceCode: inquiry.referenceCode,
        fullName: inquiry.fullName,
        email: inquiry.email,
        phone: data.phone || null,
        packageTitle: emailPkgTitle,
        destinationName: emailDestName,
        selectedPlan: emailPlanName,
        selectedCity: data.selectedCity || null,
        travelDate: data.travelDate || null,
        durationDays: data.durationDays ?? null,
        guestsCount: data.guestsCount,
        budgetTier: data.budgetTier,
        travelStyle: data.travelStyle || null,
        notes: data.notes || null,
        upiRef,
        holdAmountInr: isSeatHold ? data.guestsCount * 1000 : null,
        submittedAtIst,
        pricing: emailPricing,
        bookingSummary: emailBookingSummary,
        adminDashboardUrl: origin ? `${origin}/admin` : undefined,
      };

      const userMail = buildUserConfirmationEmail(emailDetails);
      const adminMail = buildAdminNotificationEmail(emailDetails);

      const [userRes, adminRes] = await Promise.allSettled([
        sendMail({
          to: inquiry.email,
          subject: userMail.subject,
          html: userMail.html,
          text: userMail.text,
          replyTo: mailerCfg.adminNotifyEmail,
        }),
        sendMail({
          to: mailerCfg.adminNotifyEmail,
          subject: adminMail.subject,
          html: adminMail.html,
          text: adminMail.text,
          replyTo: inquiry.email,
        }),
      ]);

      userEmailSent = userRes.status === "fulfilled";
      adminEmailSent = adminRes.status === "fulfilled";

      if (userRes.status === "rejected") {
        console.error("Failed to send user confirmation email:", userRes.reason);
      }
      if (adminRes.status === "rejected") {
        console.error("Failed to send admin notification email:", adminRes.reason);
      }
    }

    return NextResponse.json(
      { inquiry, emailStatus: { userEmailSent, adminEmailSent } },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to save inquiry in PostgreSQL:", error);
    return NextResponse.json(
      {
        error:
          "PostgreSQL database is not connected yet. Set DATABASE_URL in .env and run `npm run db:push` to store concierge inquiries.",
      },
      { status: 503 }
    );
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const ref = searchParams.get("ref")?.trim().toUpperCase();

  if (!ref) {
    return NextResponse.json(
      { error: "Provide a concierge reference code (?ref=EI-2026-XXXX)." },
      { status: 400 }
    );
  }

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { referenceCode: ref },
      select: {
        referenceCode: true,
        fullName: true,
        destinationSlug: true,
        travelDate: true,
        durationDays: true,
        guestsCount: true,
        budgetTier: true,
        travelStyle: true,
        status: true,
        createdAt: true,
        package: { select: { title: true, slug: true } },
      },
    });

    if (!inquiry) {
      return NextResponse.json(
        { error: "No inquiry found for that reference code." },
        { status: 404 }
      );
    }

    return NextResponse.json({ inquiry });
  } catch (error) {
    console.error("Failed to look up inquiry in PostgreSQL:", error);
    return NextResponse.json(
      { error: "Unable to query database right now." },
      { status: 500 }
    );
  }
}
