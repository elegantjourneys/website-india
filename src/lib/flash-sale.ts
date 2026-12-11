export type FlashSaleDiscountType = "PERCENT" | "FLAT";
export type FlashSaleScheduleMode = "ALWAYS" | "DATE_RANGE" | "WEEKLY_WINDOW";
export type FlashSaleTargetScope = "ALL" | "SELECTED";

export interface FlashSaleDTO {
  id: string;
  enabled: boolean;
  title: string;
  subtitle: string;
  badgeText: string;
  bannerImage: string;
  discountType: FlashSaleDiscountType;
  discountValue: number;
  scheduleMode: FlashSaleScheduleMode;
  daysOfWeek: number[]; // 0 = Sun ... 6 = Sat
  startTime: string; // "18:00" in IST (Asia/Kolkata)
  endTime: string; // "20:00" in IST (Asia/Kolkata)
  startAt: string | null; // ISO string
  endAt: string | null; // ISO string
  showUpcomingTeaser: boolean;
  targetScope: FlashSaleTargetScope;
  packageSlugs: string[];
  updatedAt: string;
}

export interface FlashSaleEvaluation {
  isActiveNow: boolean;
  isUpcomingTeaser: boolean;
  activeEndsAtMs: number | null;
  nextStartsAtMs: number | null;
  discountLabel: string;
  scheduleSummary: string;
}

export interface FlashSalePriceResult {
  originalPrice: number;
  discountedPrice: number;
  discountAmount: number;
  isApplied: boolean;
  discountLabel: string;
}

export const DEFAULT_FLASH_SALE: FlashSaleDTO = {
  id: "default",
  enabled: false,
  title: "Sunday Golden Hour Flash Sale",
  subtitle:
    "Limited-time privilege on curated luxury departures — lock your seats before the timer ends.",
  badgeText: "FLASH SALE",
  bannerImage: "/images/flash-sale-banner.jpg",
  discountType: "PERCENT",
  discountValue: 10,
  scheduleMode: "WEEKLY_WINDOW",
  daysOfWeek: [0],
  startTime: "18:00",
  endTime: "20:00",
  startAt: null,
  endAt: null,
  showUpcomingTeaser: false,
  targetScope: "ALL",
  packageSlugs: [],
  updatedAt: new Date(0).toISOString(),
};

const DAY_SHORT_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const IST_OFFSET_MS = 330 * 60 * 1000; // UTC+5:30

function parseTimeToMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || "").trim());
  if (!m) return 0;
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return h * 60 + min;
}

function formatTime12h(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

export function formatFlashSaleDiscountLabel(
  rule: Pick<FlashSaleDTO, "discountType" | "discountValue">
): string {
  if (rule.discountType === "FLAT") {
    return `₹${Math.max(0, Math.round(rule.discountValue)).toLocaleString("en-IN")} OFF`;
  }
  const pct = Number(rule.discountValue) || 0;
  const cleanPct = Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
  return `${cleanPct}% OFF`;
}

export function formatFlashSaleScheduleSummary(rule: FlashSaleDTO): string {
  if (rule.scheduleMode === "ALWAYS") {
    return "Live Now · Limited-Time Offer";
  }
  if (rule.scheduleMode === "DATE_RANGE") {
    if (rule.startAt && rule.endAt) {
      const fmt = (iso: string) => {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return iso;
        return d.toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
        });
      };
      return `${fmt(rule.startAt)} – ${fmt(rule.endAt)} IST`;
    }
    return "Scheduled Date & Time Window";
  }

  const days = (rule.daysOfWeek ?? [])
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => a - b)
    .map((d) => DAY_SHORT_NAMES[d]);
  const dayLabel =
    days.length === 7
      ? "Every Day"
      : days.length > 0
      ? `Every ${days.join(", ")}`
      : "No day selected";

  return `${dayLabel} · ${formatTime12h(rule.startTime)} – ${formatTime12h(
    rule.endTime
  )} IST`;
}

export function evaluateFlashSaleStatus(
  rule: FlashSaleDTO,
  nowMs: number = Date.now()
): FlashSaleEvaluation {
  const discountLabel = formatFlashSaleDiscountLabel(rule);
  const scheduleSummary = formatFlashSaleScheduleSummary(rule);

  if (!rule.enabled || rule.discountValue <= 0) {
    return {
      isActiveNow: false,
      isUpcomingTeaser: false,
      activeEndsAtMs: null,
      nextStartsAtMs: null,
      discountLabel,
      scheduleSummary,
    };
  }

  if (rule.scheduleMode === "ALWAYS") {
    return {
      isActiveNow: true,
      isUpcomingTeaser: false,
      activeEndsAtMs: null,
      nextStartsAtMs: null,
      discountLabel,
      scheduleSummary,
    };
  }

  if (rule.scheduleMode === "DATE_RANGE") {
    const startMs = rule.startAt ? new Date(rule.startAt).getTime() : NaN;
    const endMs = rule.endAt ? new Date(rule.endAt).getTime() : NaN;
    if (
      !Number.isFinite(startMs) ||
      !Number.isFinite(endMs) ||
      endMs <= startMs
    ) {
      return {
        isActiveNow: false,
        isUpcomingTeaser: false,
        activeEndsAtMs: null,
        nextStartsAtMs: null,
        discountLabel,
        scheduleSummary,
      };
    }

    if (nowMs >= startMs && nowMs < endMs) {
      return {
        isActiveNow: true,
        isUpcomingTeaser: false,
        activeEndsAtMs: endMs,
        nextStartsAtMs: null,
        discountLabel,
        scheduleSummary,
      };
    }

    const isUpcoming = nowMs < startMs && rule.showUpcomingTeaser;
    return {
      isActiveNow: false,
      isUpcomingTeaser: isUpcoming,
      activeEndsAtMs: null,
      nextStartsAtMs: nowMs < startMs ? startMs : null,
      discountLabel,
      scheduleSummary,
    };
  }

  // WEEKLY_WINDOW evaluated in IST (UTC+5:30)
  const istNow = new Date(nowMs + IST_OFFSET_MS);
  const istDay = istNow.getUTCDay();
  const istMinutes = istNow.getUTCHours() * 60 + istNow.getUTCMinutes();
  const startMin = parseTimeToMinutes(rule.startTime);
  const endMin = parseTimeToMinutes(rule.endTime);

  const days = new Set(
    (rule.daysOfWeek ?? []).filter((d) => d >= 0 && d <= 6)
  );

  // Midnight of today in IST (expressed as UTC epoch ms)
  const istMidnightMs =
    Date.UTC(
      istNow.getUTCFullYear(),
      istNow.getUTCMonth(),
      istNow.getUTCDate(),
      0,
      0,
      0
    ) - IST_OFFSET_MS;

  if (days.has(istDay) && endMin > startMin && istMinutes >= startMin && istMinutes < endMin) {
    const endMs = istMidnightMs + endMin * 60 * 1000;
    return {
      isActiveNow: true,
      isUpcomingTeaser: false,
      activeEndsAtMs: endMs,
      nextStartsAtMs: null,
      discountLabel,
      scheduleSummary,
    };
  }

  // Find next upcoming start within 7 days
  let nextStartsAtMs: number | null = null;
  if (endMin > startMin && days.size > 0) {
    for (let offset = 0; offset <= 7; offset++) {
      const candidateDay = (istDay + offset) % 7;
      if (!days.has(candidateDay)) continue;
      if (offset === 0 && istMinutes >= startMin) continue;
      nextStartsAtMs =
        istMidnightMs + offset * 86400000 + startMin * 60 * 1000;
      break;
    }
  }

  return {
    isActiveNow: false,
    isUpcomingTeaser: Boolean(rule.showUpcomingTeaser && nextStartsAtMs),
    activeEndsAtMs: null,
    nextStartsAtMs,
    discountLabel,
    scheduleSummary,
  };
}

export function isFlashSaleApplicableToPackage(
  rule: FlashSaleDTO,
  packageSlug?: string | null,
  nowMs: number = Date.now()
): boolean {
  const evalState = evaluateFlashSaleStatus(rule, nowMs);
  if (!evalState.isActiveNow) return false;
  if (rule.targetScope === "ALL") return true;
  if (!packageSlug) return false;
  return rule.packageSlugs.includes(packageSlug);
}

export function applyFlashSaleDiscount(
  price: number,
  rule: FlashSaleDTO | null | undefined,
  packageSlug?: string | null,
  nowMs: number = Date.now()
): FlashSalePriceResult {
  const safePrice = Math.max(0, Math.round(price));
  if (!rule || !isFlashSaleApplicableToPackage(rule, packageSlug, nowMs)) {
    return {
      originalPrice: safePrice,
      discountedPrice: safePrice,
      discountAmount: 0,
      isApplied: false,
      discountLabel: rule ? formatFlashSaleDiscountLabel(rule) : "",
    };
  }

  let discountAmount = 0;
  if (rule.discountType === "FLAT") {
    discountAmount = Math.max(0, Math.round(rule.discountValue));
  } else {
    const pct = Math.min(90, Math.max(0, Number(rule.discountValue) || 0));
    discountAmount = Math.round((safePrice * pct) / 100);
  }

  const discountedPrice = Math.max(1000, safePrice - discountAmount);
  const actualDiscount = Math.max(0, safePrice - discountedPrice);

  return {
    originalPrice: safePrice,
    discountedPrice,
    discountAmount: actualDiscount,
    isApplied: actualDiscount > 0,
    discountLabel: formatFlashSaleDiscountLabel(rule),
  };
}

export function formatCountdownParts(ms: number): {
  days: number;
  hours: string;
  minutes: string;
  seconds: string;
} {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const seconds = String(totalSec % 60).padStart(2, "0");
  return { days, hours, minutes, seconds };
}
