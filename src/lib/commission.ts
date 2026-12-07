import type { PackageDetailData } from "@/types/package-detail";

export type CommissionMode = "CONDITIONS" | "TIERED" | "PERCENT" | "FLAT";

export type CommissionValueType = "FLAT" | "PERCENT";

export interface CommissionCondition {
  id: string;
  minPrice: number;
  maxPrice: number | null;
  type: CommissionValueType;
  value: number;
}

export interface CommissionRuleDTO {
  id: string;
  enabled: boolean;
  mode: CommissionMode;
  thresholdAmount: number;
  percentRate: number;
  flatAmount: number;
  conditions: CommissionCondition[];
  updatedAt: string;
}

export const DEFAULT_COMMISSION_CONDITIONS: CommissionCondition[] = [
  { id: "cond-1", minPrice: 1, maxPrice: 20000, type: "FLAT", value: 10000 },
  { id: "cond-2", minPrice: 20001, maxPrice: 40000, type: "FLAT", value: 15000 },
  { id: "cond-3", minPrice: 40001, maxPrice: null, type: "PERCENT", value: 15 },
];

export const DEFAULT_COMMISSION_RULE: CommissionRuleDTO = {
  id: "default",
  enabled: false,
  mode: "CONDITIONS",
  thresholdAmount: 100000,
  percentRate: 5,
  flatAmount: 5000,
  conditions: DEFAULT_COMMISSION_CONDITIONS,
  updatedAt: new Date(0).toISOString(),
};

export interface CommissionBreakdown {
  basePrice: number;
  appliedType: "NONE" | "PERCENT" | "FLAT";
  appliedLabel: string;
  commissionAmount: number;
  finalPrice: number;
}

export function normalizeCommissionMode(raw: string | undefined): CommissionMode {
  if (
    raw === "CONDITIONS" ||
    raw === "PERCENT" ||
    raw === "FLAT" ||
    raw === "TIERED"
  ) {
    return raw;
  }
  return "TIERED";
}

export function normalizeCommissionConditions(
  raw: unknown
): CommissionCondition[] {
  if (!Array.isArray(raw)) return [];
  const normalized: CommissionCondition[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const rec = item as Record<string, unknown>;
    const minPrice = Math.max(0, Math.round(Number(rec.minPrice ?? 0) || 0));
    const rawMax = rec.maxPrice;
    const parsedMax =
      rawMax === null || rawMax === undefined || rawMax === ""
        ? null
        : Math.max(minPrice, Math.round(Number(rawMax) || minPrice));
    const type: CommissionValueType =
      rec.type === "FLAT" ? "FLAT" : "PERCENT";
    const value = Math.max(0, Number(rec.value ?? 0) || 0);
    normalized.push({
      id: typeof rec.id === "string" && rec.id.trim() ? rec.id : `cond-${idx + 1}`,
      minPrice,
      maxPrice: parsedMax,
      type,
      value: type === "FLAT" ? Math.round(value) : Math.min(500, value),
    });
  });
  return normalized;
}

function formatRangeShort(minPrice: number, maxPrice: number | null): string {
  const minStr = `₹${minPrice.toLocaleString("en-IN")}`;
  return maxPrice === null
    ? `${minStr}+`
    : `${minStr}–₹${maxPrice.toLocaleString("en-IN")}`;
}

export function calculateCommissionBreakdown(
  basePrice: number,
  rule: CommissionRuleDTO
): CommissionBreakdown {
  const cleanBase = Math.max(0, Math.round(basePrice));
  if (!rule.enabled || cleanBase <= 0) {
    return {
      basePrice: cleanBase,
      appliedType: "NONE",
      appliedLabel: "Paused (0)",
      commissionAmount: 0,
      finalPrice: cleanBase,
    };
  }

  if (rule.mode === "CONDITIONS" && Array.isArray(rule.conditions) && rule.conditions.length > 0) {
    const matched = rule.conditions.find(
      (c) =>
        cleanBase >= c.minPrice &&
        (c.maxPrice === null || cleanBase <= c.maxPrice)
    );

    if (!matched) {
      return {
        basePrice: cleanBase,
        appliedType: "NONE",
        appliedLabel: "No matching slab",
        commissionAmount: 0,
        finalPrice: cleanBase,
      };
    }

    const useFlat = matched.type === "FLAT";
    const commissionAmount = useFlat
      ? Math.max(0, Math.round(matched.value))
      : Math.max(0, Math.round((cleanBase * Math.max(0, matched.value)) / 100));
    const rangeTag = formatRangeShort(matched.minPrice, matched.maxPrice);

    return {
      basePrice: cleanBase,
      appliedType: matched.type,
      appliedLabel: useFlat
        ? `Flat +₹${commissionAmount.toLocaleString("en-IN")} (${rangeTag})`
        : `${matched.value}% (${rangeTag})`,
      commissionAmount,
      finalPrice: cleanBase + commissionAmount,
    };
  }

  let useFlat = false;
  if (rule.mode === "FLAT") {
    useFlat = true;
  } else if (rule.mode === "PERCENT") {
    useFlat = false;
  } else {
    useFlat = cleanBase > rule.thresholdAmount;
  }

  const commissionAmount = useFlat
    ? Math.max(0, Math.round(rule.flatAmount))
    : Math.max(0, Math.round((cleanBase * Math.max(0, rule.percentRate)) / 100));

  return {
    basePrice: cleanBase,
    appliedType: useFlat ? "FLAT" : "PERCENT",
    appliedLabel: useFlat
      ? `Flat +₹${Math.round(rule.flatAmount).toLocaleString("en-IN")}`
      : `${rule.percentRate}% Markup`,
    commissionAmount,
    finalPrice: cleanBase + commissionAmount,
  };
}

export function applyCommissionToDetailData(
  detailData: PackageDetailData | null,
  basePricePerGuest: number,
  rule: CommissionRuleDTO
): PackageDetailData | null {
  if (!detailData || !rule.enabled) return detailData;

  const rawDateBaseMap = new Map<string, Record<string, number>>();

  const departureDates = (detailData.departureDates ?? []).map((d) => {
    const rawAdult = d.paxPricing?.adult_2 ?? d.pricePerPerson;
    const rawPax: Record<string, number> = {
      adult_2: rawAdult,
      adult_1: d.paxPricing?.adult_1 ?? rawAdult,
      child_wb: d.paxPricing?.child_wb ?? Math.round(rawAdult * 0.72),
      child_wob: d.paxPricing?.child_wob ?? Math.round(rawAdult * 0.56),
    };
    rawDateBaseMap.set(d.date, rawPax);

    const nextPaxPricing: Record<string, number> = {};
    for (const [k, v] of Object.entries(d.paxPricing ?? {})) {
      if (k === "infant" || v <= 0) {
        nextPaxPricing[k] = v;
      } else {
        nextPaxPricing[k] = calculateCommissionBreakdown(v, rule).finalPrice;
      }
    }

    return {
      ...d,
      pricePerPerson: calculateCommissionBreakdown(d.pricePerPerson, rule).finalPrice,
      paxPricing: nextPaxPricing,
    };
  });

  const fallbackAdultCommBase = calculateCommissionBreakdown(
    basePricePerGuest,
    rule
  ).finalPrice;

  const plans = (detailData.plans ?? []).map((plan) => {
    const nextDeltaByDate: Record<string, Record<string, number>> = {};

    for (const [dateKey, deltas] of Object.entries(plan.priceDeltaByDate ?? {})) {
      const rawPax = rawDateBaseMap.get(dateKey);
      const rawDefaultAdult =
        detailData.departureDates?.find((d) => d.date === dateKey)
          ?.pricePerPerson ?? basePricePerGuest;

      const updatedDeltas: Record<string, number> = {};
      for (const [paxKey, rawDelta] of Object.entries(deltas ?? {})) {
        if (paxKey === "infant") {
          updatedDeltas[paxKey] = rawDelta;
          continue;
        }
        const rawBase =
          rawPax?.[paxKey] ??
          (paxKey === "child_wb"
            ? Math.round(rawDefaultAdult * 0.72)
            : paxKey === "child_wob"
            ? Math.round(rawDefaultAdult * 0.56)
            : rawDefaultAdult);
        const rawTotal = Math.max(1000, rawBase + rawDelta);
        const commTotal = calculateCommissionBreakdown(rawTotal, rule).finalPrice;
        const commBase = calculateCommissionBreakdown(rawBase, rule).finalPrice;
        updatedDeltas[paxKey] = commTotal - commBase;
      }
      nextDeltaByDate[dateKey] = updatedDeltas;
    }

    const rawDefaultTotal = Math.max(
      1000,
      basePricePerGuest + (plan.defaultDelta ?? 0)
    );
    const commDefaultTotal = calculateCommissionBreakdown(
      rawDefaultTotal,
      rule
    ).finalPrice;

    return {
      ...plan,
      priceDeltaByDate: nextDeltaByDate,
      defaultDelta: commDefaultTotal - fallbackAdultCommBase,
    };
  });

  return {
    ...detailData,
    departureDates,
    plans,
  };
}

export interface StartingOfferResult {
  date: string | null;
  planCode: string | null;
  planName: string;
  pricePerPerson: number;
}

export function resolveStartingOffer(
  detailData: PackageDetailData | null,
  fallbackPrice: number,
  fallbackPlanTier?: string | null,
  preferredPlanCode?: string | null,
  minDateIso?: string
): StartingOfferResult {
  const plans = detailData?.plans ?? [];
  const allDates = [...(detailData?.departureDates ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const availableDates = allDates.filter(
    (d) => d.status !== "closed" && d.seatsLeft > 0
  );
  const upcomingDates = minDateIso
    ? availableDates.filter((d) => d.date >= minDateIso)
    : availableDates;
  const candidateDates =
    upcomingDates.length > 0
      ? upcomingDates
      : availableDates.length > 0
      ? availableDates
      : allDates;

  const minPax = Math.max(1, detailData?.minPax ?? 2);
  const paxKey: "adult_1" | "adult_2" = minPax === 1 ? "adult_1" : "adult_2";

  if (candidateDates.length === 0) {
    const matchedPlan = preferredPlanCode
      ? plans.find((p) => p.code === preferredPlanCode)
      : plans.find((p) => p.isDefault) ?? plans[0];
    return {
      date: null,
      planCode: matchedPlan?.code ?? null,
      planName: matchedPlan?.name ?? fallbackPlanTier ?? "Most Popular",
      pricePerPerson: fallbackPrice,
    };
  }

  let bestDate = candidateDates[0].date;
  let bestPlanCode: string | null = null;
  let bestPlanName = fallbackPlanTier ?? "Most Popular";
  let bestPrice = Number.POSITIVE_INFINITY;

  const targetPlans = preferredPlanCode
    ? plans.filter((p) => p.code === preferredPlanCode)
    : plans;
  const activePlans = targetPlans.length > 0 ? targetPlans : plans;

  for (const d of candidateDates) {
    const baseAdult =
      (paxKey === "adult_1" ? d.paxPricing?.adult_1 : undefined) ??
      d.paxPricing?.adult_2 ??
      d.paxPricing?.adult_1 ??
      d.pricePerPerson;

    if (activePlans.length === 0) {
      if (baseAdult < bestPrice) {
        bestPrice = baseAdult;
        bestDate = d.date;
      }
    } else {
      for (const pl of activePlans) {
        const rawDelta =
          (paxKey === "adult_1"
            ? pl.priceDeltaByDate?.[d.date]?.adult_1
            : undefined) ??
          pl.priceDeltaByDate?.[d.date]?.adult_2 ??
          pl.priceDeltaByDate?.[d.date]?.adult_1 ??
          pl.defaultDelta ??
          0;
        const delta =
          typeof rawDelta === "number" ? rawDelta : Number(rawDelta) || 0;
        const total = Math.max(1000, baseAdult + delta);
        if (total < bestPrice) {
          bestPrice = total;
          bestDate = d.date;
          bestPlanCode = pl.code;
          bestPlanName = pl.name;
        }
      }
    }
  }

  return {
    date: bestDate,
    planCode: bestPlanCode,
    planName: bestPlanName,
    pricePerPerson: Number.isFinite(bestPrice) ? bestPrice : fallbackPrice,
  };
}
