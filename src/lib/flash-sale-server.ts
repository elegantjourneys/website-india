import { prisma } from "@/lib/prisma";
import {
  DEFAULT_FLASH_SALE,
  type FlashSaleDiscountType,
  type FlashSaleDTO,
  type FlashSaleScheduleMode,
  type FlashSaleTargetScope,
} from "@/lib/flash-sale";

interface RawFlashSaleRow {
  id: string;
  enabled: boolean;
  title: string;
  subtitle: string;
  badgeText: string;
  bannerImage: string;
  discountType: string;
  discountValue: number;
  scheduleMode: string;
  daysOfWeek: number[] | null;
  startTime: string;
  endTime: string;
  startAt: Date | string | null;
  endAt: Date | string | null;
  showUpcomingTeaser: boolean;
  targetScope: string;
  packageSlugs: string[] | null;
  updatedAt: Date | string;
}

function normalizeDiscountType(v: string): FlashSaleDiscountType {
  return v.toUpperCase() === "FLAT" ? "FLAT" : "PERCENT";
}

function normalizeScheduleMode(v: string): FlashSaleScheduleMode {
  const up = v.toUpperCase();
  if (up === "ALWAYS") return "ALWAYS";
  if (up === "DATE_RANGE") return "DATE_RANGE";
  return "WEEKLY_WINDOW";
}

function normalizeTargetScope(v: string): FlashSaleTargetScope {
  return v.toUpperCase() === "SELECTED" ? "SELECTED" : "ALL";
}

function mapFlashSaleRow(row: RawFlashSaleRow): FlashSaleDTO {
  return {
    id: row.id,
    enabled: Boolean(row.enabled),
    title: row.title || DEFAULT_FLASH_SALE.title,
    subtitle: row.subtitle || DEFAULT_FLASH_SALE.subtitle,
    badgeText: row.badgeText || DEFAULT_FLASH_SALE.badgeText,
    bannerImage: row.bannerImage || DEFAULT_FLASH_SALE.bannerImage,
    discountType: normalizeDiscountType(row.discountType),
    discountValue: Number(row.discountValue) || 0,
    scheduleMode: normalizeScheduleMode(row.scheduleMode),
    daysOfWeek: Array.isArray(row.daysOfWeek) ? row.daysOfWeek.map(Number) : [0],
    startTime: row.startTime || "18:00",
    endTime: row.endTime || "20:00",
    startAt: row.startAt
      ? row.startAt instanceof Date
        ? row.startAt.toISOString()
        : new Date(row.startAt).toISOString()
      : null,
    endAt: row.endAt
      ? row.endAt instanceof Date
        ? row.endAt.toISOString()
        : new Date(row.endAt).toISOString()
      : null,
    showUpcomingTeaser: Boolean(row.showUpcomingTeaser),
    targetScope: normalizeTargetScope(row.targetScope),
    packageSlugs: Array.isArray(row.packageSlugs)
      ? row.packageSlugs.map(String)
      : [],
    updatedAt:
      row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : new Date(row.updatedAt).toISOString(),
  };
}

async function ensureFlashSaleTable() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "FlashSale" (
      "id" TEXT PRIMARY KEY,
      "enabled" BOOLEAN NOT NULL DEFAULT false,
      "title" TEXT NOT NULL DEFAULT 'Sunday Golden Hour Flash Sale',
      "subtitle" TEXT NOT NULL DEFAULT 'Limited-time savings across curated luxury departures',
      "badgeText" TEXT NOT NULL DEFAULT 'FLASH SALE',
      "bannerImage" TEXT NOT NULL DEFAULT '/images/flash-sale-banner.jpg',
      "discountType" TEXT NOT NULL DEFAULT 'PERCENT',
      "discountValue" DOUBLE PRECISION NOT NULL DEFAULT 10,
      "scheduleMode" TEXT NOT NULL DEFAULT 'WEEKLY_WINDOW',
      "daysOfWeek" INTEGER[] NOT NULL DEFAULT ARRAY[0]::INTEGER[],
      "startTime" TEXT NOT NULL DEFAULT '18:00',
      "endTime" TEXT NOT NULL DEFAULT '20:00',
      "startAt" TIMESTAMP(3),
      "endAt" TIMESTAMP(3),
      "showUpcomingTeaser" BOOLEAN NOT NULL DEFAULT false,
      "targetScope" TEXT NOT NULL DEFAULT 'ALL',
      "packageSlugs" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

export async function getFlashSaleRule(): Promise<FlashSaleDTO> {
  try {
    const rows = await prisma.$queryRaw<RawFlashSaleRow[]>`
      SELECT
        "id", "enabled", "title", "subtitle", "badgeText", "bannerImage",
        "discountType", "discountValue", "scheduleMode", "daysOfWeek",
        "startTime", "endTime", "startAt", "endAt", "showUpcomingTeaser",
        "targetScope", "packageSlugs", "updatedAt"
      FROM "FlashSale"
      WHERE "id" = 'default'
      LIMIT 1
    `;
    if (!rows[0]) return DEFAULT_FLASH_SALE;
    return mapFlashSaleRow(rows[0]);
  } catch {
    return DEFAULT_FLASH_SALE;
  }
}

export async function upsertFlashSaleRule(input: {
  enabled: boolean;
  title: string;
  subtitle: string;
  badgeText: string;
  bannerImage: string;
  discountType: FlashSaleDiscountType;
  discountValue: number;
  scheduleMode: FlashSaleScheduleMode;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  startAt: string | null;
  endAt: string | null;
  showUpcomingTeaser: boolean;
  targetScope: FlashSaleTargetScope;
  packageSlugs: string[];
}): Promise<FlashSaleDTO> {
  await ensureFlashSaleTable();

  const startAtDate =
    input.startAt && !Number.isNaN(new Date(input.startAt).getTime())
      ? new Date(input.startAt)
      : null;
  const endAtDate =
    input.endAt && !Number.isNaN(new Date(input.endAt).getTime())
      ? new Date(input.endAt)
      : null;

  const cleanDays = Array.from(
    new Set(input.daysOfWeek.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))
  ).sort((a, b) => a - b);

  const cleanSlugs = Array.from(
    new Set(input.packageSlugs.map((s) => s.trim()).filter(Boolean))
  );

  await prisma.$executeRaw`
    INSERT INTO "FlashSale" (
      "id", "enabled", "title", "subtitle", "badgeText", "bannerImage",
      "discountType", "discountValue", "scheduleMode", "daysOfWeek",
      "startTime", "endTime", "startAt", "endAt", "showUpcomingTeaser",
      "targetScope", "packageSlugs", "updatedAt"
    )
    VALUES (
      'default',
      ${input.enabled},
      ${input.title},
      ${input.subtitle},
      ${input.badgeText},
      ${input.bannerImage},
      ${input.discountType},
      ${input.discountValue},
      ${input.scheduleMode},
      ${cleanDays}::INTEGER[],
      ${input.startTime},
      ${input.endTime},
      ${startAtDate},
      ${endAtDate},
      ${input.showUpcomingTeaser},
      ${input.targetScope},
      ${cleanSlugs}::TEXT[],
      NOW()
    )
    ON CONFLICT ("id")
    DO UPDATE SET
      "enabled" = EXCLUDED."enabled",
      "title" = EXCLUDED."title",
      "subtitle" = EXCLUDED."subtitle",
      "badgeText" = EXCLUDED."badgeText",
      "bannerImage" = EXCLUDED."bannerImage",
      "discountType" = EXCLUDED."discountType",
      "discountValue" = EXCLUDED."discountValue",
      "scheduleMode" = EXCLUDED."scheduleMode",
      "daysOfWeek" = EXCLUDED."daysOfWeek",
      "startTime" = EXCLUDED."startTime",
      "endTime" = EXCLUDED."endTime",
      "startAt" = EXCLUDED."startAt",
      "endAt" = EXCLUDED."endAt",
      "showUpcomingTeaser" = EXCLUDED."showUpcomingTeaser",
      "targetScope" = EXCLUDED."targetScope",
      "packageSlugs" = EXCLUDED."packageSlugs",
      "updatedAt" = NOW()
  `;

  return getFlashSaleRule();
}
