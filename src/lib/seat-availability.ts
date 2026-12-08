export const AUTO_HIDE_SEATS_THRESHOLD = 2;

export type FrontVisibilityReason =
  | "shown"
  | "shown_override"
  | "hidden_manual"
  | "hidden_low_seats"
  | "removed_from_live";

/**
 * Determines whether a package should appear on public storefront listings.
 * - `removedFromLive === true`: removed from source live site (always hidden on front, kept in DB)
 * - `showOnFront === false`: manually hidden via Admin
 * - `showOnFront === true`: manually shown via Admin (overrides <= 2 seats auto-hide)
 * - `showOnFront == null`: auto mode -> hidden when remaining seats <= 2
 */
export function resolvePackageFrontVisibility(
  seatsLeft: number,
  showOnFront?: boolean | null,
  removedFromLive?: boolean | null
): {
  visible: boolean;
  reason: FrontVisibilityReason;
  isLowSeats: boolean;
} {
  const safeSeatsLeft = Math.max(0, Math.round(seatsLeft));
  const isLowSeats = safeSeatsLeft <= AUTO_HIDE_SEATS_THRESHOLD;

  if (removedFromLive === true) {
    return { visible: false, reason: "removed_from_live", isLowSeats };
  }
  if (showOnFront === false) {
    return { visible: false, reason: "hidden_manual", isLowSeats };
  }
  if (showOnFront === true) {
    return {
      visible: true,
      reason: isLowSeats ? "shown_override" : "shown",
      isLowSeats,
    };
  }
  if (isLowSeats) {
    return { visible: false, reason: "hidden_low_seats", isLowSeats };
  }
  return { visible: true, reason: "shown", isLowSeats };
}

export interface SeatAvailabilityVisual {
  seatsLeft: number;
  seatsTotal: number;
  filledPercent: number;
  remainingPercent: number;
  barWidthPercent: number;
  label: string;
  textClass: string;
  barClass: string;
}

/**
 * Derives seat availability copy and percentage-based colors.
 * Green when all or nearly all seats remain (<20% filled), transitioning cleanly
 * through amber (>=20% filled), orange (>=50% filled), and rose (>=80% filled).
 */
export function getSeatAvailabilityVisual(
  seatsLeftInput: number,
  seatsTotalInput: number,
  options?: { soldOutLabel?: string }
): SeatAvailabilityVisual {
  const seatsLeft = Math.max(0, Math.round(seatsLeftInput));
  const seatsTotal = Math.max(seatsLeft, Math.round(seatsTotalInput), 1);
  const filledPercent = Math.min(
    100,
    Math.max(0, Math.round(((seatsTotal - seatsLeft) / seatsTotal) * 100))
  );
  const remainingPercent = Math.max(0, 100 - filledPercent);
  const barWidthPercent =
    seatsLeft <= 0
      ? 0
      : Math.min(100, Math.max(12, Math.round((seatsLeft / seatsTotal) * 100)));

  const label =
    seatsLeft <= 0
      ? options?.soldOutLabel ?? "Sold out"
      : `${seatsLeft} ${seatsLeft === 1 ? "seat" : "seats"} left`;

  if (seatsLeft <= 0) {
    return {
      seatsLeft,
      seatsTotal,
      filledPercent: 100,
      remainingPercent: 0,
      barWidthPercent: 0,
      label,
      textClass: "text-slate-500",
      barClass: "bg-slate-300",
    };
  }

  if (filledPercent >= 80) {
    return {
      seatsLeft,
      seatsTotal,
      filledPercent,
      remainingPercent,
      barWidthPercent,
      label,
      textClass: "text-rose-600",
      barClass: "bg-gradient-to-r from-orange-500 to-rose-600",
    };
  }

  if (filledPercent >= 50) {
    return {
      seatsLeft,
      seatsTotal,
      filledPercent,
      remainingPercent,
      barWidthPercent,
      label,
      textClass: "text-orange-600",
      barClass: "bg-gradient-to-r from-amber-500 to-orange-500",
    };
  }

  if (filledPercent >= 20) {
    return {
      seatsLeft,
      seatsTotal,
      filledPercent,
      remainingPercent,
      barWidthPercent,
      label,
      textClass: "text-amber-600",
      barClass: "bg-gradient-to-r from-amber-400 to-amber-500",
    };
  }

  return {
    seatsLeft,
    seatsTotal,
    filledPercent,
    remainingPercent,
    barWidthPercent,
    label,
    textClass: "text-emerald-700",
    barClass: "bg-gradient-to-r from-emerald-500 to-teal-600",
  };
}
