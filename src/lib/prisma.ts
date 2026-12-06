import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function isStaleDevClient(client: PrismaClient | undefined): boolean {
  if (!client) return true;
  const models = (
    client as unknown as {
      _runtimeDataModel?: {
        models?: Record<string, { fields?: { name: string }[] }>;
      };
    }
  )._runtimeDataModel?.models;
  const hasSyncScope = models?.SyncLog?.fields?.some(
    (f) => f.name === "syncScope"
  );
  const hasDetailData = models?.Package?.fields?.some(
    (f) => f.name === "detailData"
  );
  const hasCommissionRule = Boolean(models?.CommissionRule);
  return !hasSyncScope || !hasDetailData || !hasCommissionRule;
}

const cachedClient = isStaleDevClient(globalForPrisma.prisma)
  ? undefined
  : globalForPrisma.prisma;

export const prisma =
  cachedClient ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
