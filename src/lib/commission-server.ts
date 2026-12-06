import { prisma } from "@/lib/prisma";
import {
  DEFAULT_COMMISSION_RULE,
  normalizeCommissionMode,
  type CommissionRuleDTO,
} from "@/lib/commission";

interface RawCommissionRow {
  id: string;
  enabled: boolean;
  mode: string;
  thresholdAmount: number;
  percentRate: number;
  flatAmount: number;
  updatedAt: Date | string;
}

export async function getCommissionRule(): Promise<CommissionRuleDTO> {
  try {
    const delegate = (
      prisma as unknown as {
        commissionRule?: {
          findUnique: (args: {
            where: { id: string };
          }) => Promise<RawCommissionRow | null>;
        };
      }
    ).commissionRule;

    let row: RawCommissionRow | null = null;
    if (delegate) {
      row = await delegate.findUnique({ where: { id: "default" } });
    } else {
      const rows = await prisma.$queryRaw<RawCommissionRow[]>`
        SELECT "id", "enabled", "mode", "thresholdAmount", "percentRate", "flatAmount", "updatedAt"
        FROM "CommissionRule"
        WHERE "id" = 'default'
        LIMIT 1
      `;
      row = rows[0] ?? null;
    }

    if (!row) {
      return DEFAULT_COMMISSION_RULE;
    }
    return {
      id: row.id,
      enabled: Boolean(row.enabled),
      mode: normalizeCommissionMode(row.mode),
      thresholdAmount: Number(row.thresholdAmount),
      percentRate: Number(row.percentRate),
      flatAmount: Number(row.flatAmount),
      updatedAt:
        row.updatedAt instanceof Date
          ? row.updatedAt.toISOString()
          : new Date(row.updatedAt).toISOString(),
    };
  } catch {
    return DEFAULT_COMMISSION_RULE;
  }
}

export async function upsertCommissionRule(input: {
  enabled: boolean;
  mode: string;
  thresholdAmount: number;
  percentRate: number;
  flatAmount: number;
}): Promise<CommissionRuleDTO> {
  const mode = normalizeCommissionMode(input.mode);
  const delegate = (
    prisma as unknown as {
      commissionRule?: {
        upsert: (args: {
          where: { id: string };
          update: {
            enabled: boolean;
            mode: string;
            thresholdAmount: number;
            percentRate: number;
            flatAmount: number;
          };
          create: {
            id: string;
            enabled: boolean;
            mode: string;
            thresholdAmount: number;
            percentRate: number;
            flatAmount: number;
          };
        }) => Promise<RawCommissionRow>;
      };
    }
  ).commissionRule;

  let row: RawCommissionRow;
  if (delegate) {
    row = await delegate.upsert({
      where: { id: "default" },
      update: {
        enabled: input.enabled,
        mode,
        thresholdAmount: input.thresholdAmount,
        percentRate: input.percentRate,
        flatAmount: input.flatAmount,
      },
      create: {
        id: "default",
        enabled: input.enabled,
        mode,
        thresholdAmount: input.thresholdAmount,
        percentRate: input.percentRate,
        flatAmount: input.flatAmount,
      },
    });
  } else {
    await prisma.$executeRaw`
      INSERT INTO "CommissionRule" ("id", "enabled", "mode", "thresholdAmount", "percentRate", "flatAmount", "updatedAt")
      VALUES ('default', ${input.enabled}, ${mode}, ${input.thresholdAmount}, ${input.percentRate}, ${input.flatAmount}, NOW())
      ON CONFLICT ("id") DO UPDATE SET
        "enabled" = EXCLUDED."enabled",
        "mode" = EXCLUDED."mode",
        "thresholdAmount" = EXCLUDED."thresholdAmount",
        "percentRate" = EXCLUDED."percentRate",
        "flatAmount" = EXCLUDED."flatAmount",
        "updatedAt" = NOW()
    `;
    const rows = await prisma.$queryRaw<RawCommissionRow[]>`
      SELECT "id", "enabled", "mode", "thresholdAmount", "percentRate", "flatAmount", "updatedAt"
      FROM "CommissionRule"
      WHERE "id" = 'default'
      LIMIT 1
    `;
    if (!rows[0]) {
      throw new Error("Unable to persist CommissionRule row.");
    }
    row = rows[0];
  }

  return {
    id: row.id,
    enabled: Boolean(row.enabled),
    mode: normalizeCommissionMode(row.mode),
    thresholdAmount: Number(row.thresholdAmount),
    percentRate: Number(row.percentRate),
    flatAmount: Number(row.flatAmount),
    updatedAt:
      row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : new Date(row.updatedAt).toISOString(),
  };
}
