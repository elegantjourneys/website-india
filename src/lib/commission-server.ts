import { prisma } from "@/lib/prisma";
import {
  DEFAULT_COMMISSION_CONDITIONS,
  DEFAULT_COMMISSION_RULE,
  normalizeCommissionConditions,
  normalizeCommissionMode,
  type CommissionCondition,
  type CommissionRuleDTO,
} from "@/lib/commission";

interface RawCommissionRow {
  id: string;
  enabled: boolean;
  mode: string;
  thresholdAmount: number;
  percentRate: number;
  flatAmount: number;
  conditions?: unknown;
  updatedAt: Date | string;
}

function mapCommissionRow(row: RawCommissionRow): CommissionRuleDTO {
  const parsedConditions = normalizeCommissionConditions(row.conditions);
  return {
    id: row.id,
    enabled: Boolean(row.enabled),
    mode: normalizeCommissionMode(row.mode),
    thresholdAmount: Number(row.thresholdAmount),
    percentRate: Number(row.percentRate),
    flatAmount: Number(row.flatAmount),
    conditions:
      parsedConditions.length > 0
        ? parsedConditions
        : DEFAULT_COMMISSION_CONDITIONS,
    updatedAt:
      row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : new Date(row.updatedAt).toISOString(),
  };
}

export async function getCommissionRule(): Promise<CommissionRuleDTO> {
  try {
    let row: RawCommissionRow | null = null;
    try {
      const rows = await prisma.$queryRaw<RawCommissionRow[]>`
        SELECT "id", "enabled", "mode", "thresholdAmount", "percentRate", "flatAmount", "conditions", "updatedAt"
        FROM "CommissionRule"
        WHERE "id" = 'default'
        LIMIT 1
      `;
      row = rows[0] ?? null;
    } catch {
      const legacyRows = await prisma.$queryRaw<RawCommissionRow[]>`
        SELECT "id", "enabled", "mode", "thresholdAmount", "percentRate", "flatAmount", "updatedAt"
        FROM "CommissionRule"
        WHERE "id" = 'default'
        LIMIT 1
      `;
      row = legacyRows[0] ?? null;
    }

    if (!row) {
      return DEFAULT_COMMISSION_RULE;
    }
    return mapCommissionRow(row);
  } catch {
    return DEFAULT_COMMISSION_RULE;
  }
}

async function ensureCommissionTable() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "CommissionRule" (
      "id" TEXT PRIMARY KEY,
      "enabled" BOOLEAN NOT NULL DEFAULT false,
      "mode" TEXT NOT NULL DEFAULT 'CONDITIONS',
      "thresholdAmount" INTEGER NOT NULL DEFAULT 100000,
      "percentRate" DOUBLE PRECISION NOT NULL DEFAULT 5,
      "flatAmount" INTEGER NOT NULL DEFAULT 5000,
      "conditions" JSONB,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "CommissionRule" ADD COLUMN IF NOT EXISTS "conditions" JSONB
  `);
}

export async function upsertCommissionRule(input: {
  enabled: boolean;
  mode: string;
  thresholdAmount: number;
  percentRate: number;
  flatAmount: number;
  conditions?: CommissionCondition[];
}): Promise<CommissionRuleDTO> {
  const mode = normalizeCommissionMode(input.mode);
  const cleanConditions = normalizeCommissionConditions(input.conditions);
  const finalConditions =
    cleanConditions.length > 0 ? cleanConditions : DEFAULT_COMMISSION_CONDITIONS;

  await ensureCommissionTable();
  const conditionsJson = JSON.stringify(finalConditions);

  await prisma.$executeRaw`
    INSERT INTO "CommissionRule" ("id", "enabled", "mode", "thresholdAmount", "percentRate", "flatAmount", "conditions", "updatedAt")
    VALUES ('default', ${input.enabled}, ${mode}, ${input.thresholdAmount}, ${input.percentRate}, ${input.flatAmount}, ${conditionsJson}::jsonb, NOW())
    ON CONFLICT ("id") DO UPDATE SET
      "enabled" = EXCLUDED."enabled",
      "mode" = EXCLUDED."mode",
      "thresholdAmount" = EXCLUDED."thresholdAmount",
      "percentRate" = EXCLUDED."percentRate",
      "flatAmount" = EXCLUDED."flatAmount",
      "conditions" = EXCLUDED."conditions",
      "updatedAt" = NOW()
  `;

  const rows = await prisma.$queryRaw<RawCommissionRow[]>`
    SELECT "id", "enabled", "mode", "thresholdAmount", "percentRate", "flatAmount", "conditions", "updatedAt"
    FROM "CommissionRule"
    WHERE "id" = 'default'
    LIMIT 1
  `;

  if (!rows[0]) {
    throw new Error("Unable to persist CommissionRule row.");
  }

  return mapCommissionRow(rows[0]);
}
