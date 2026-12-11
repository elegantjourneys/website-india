import type {
  ConnectingCabDetail,
  PackageDetailData,
  PickupOptionDetail,
  PlanDetail,
} from "@/types/package-detail";
import { applyFlashSaleDiscount, type FlashSaleDTO } from "@/lib/flash-sale";

export const TAX_APPLICABLE_NOTE = "2% TCS and 5% GST applicable.";

export interface CityDepartureOption {
  key: string;
  cityCode: string;
  cityLabel: string;
  isDefault: boolean;
  badge:
    | "Included"
    | "Connecting Cabs"
    | "Connecting Flights"
    | "Connecting Flights/Cabs";
  pickup: PickupOptionDetail | null;
  cab: ConnectingCabDetail | null;
}

export interface SelectedAddonSnapshot {
  code: string;
  title: string;
  pricePerPerson: number;
  totalCost: number;
}

export interface BookingSelectionSnapshot {
  adults: number;
  childWb: number;
  childWob: number;
  infants: number;
  minPax: number;
  childWbLabel: string;
  childWobLabel: string;
  payingGuests: number;
  planCode: string | null;
  planName: string;
  flightsIncluded: boolean;
  departureDate: string | null;
  departureCity: string | null;
  transferMode: "included" | "flight" | "cab";
  cabVehicle: "sedan" | "xl" | null;
  numCabs: number;
  flightAddOnPerPax: number;
  totalFlightTransferCost: number;
  totalCabCost: number;
  perAdultPrice: number;
  childWbUnit: number;
  childWobUnit: number;
  infantUnit: number;
  availableAddonsCount: number;
  selectedAddons: SelectedAddonSnapshot[];
  addonsPerPerson: number;
  totalAddonsCost: number;
  totalPackageCost: number;
  originalTotalPackageCost?: number;
  flashSaleDiscountPerGuest?: number;
  flashSaleDiscountLabel?: string | null;
  taxNote: string;
}

export function normalizeCityName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s*\(default\)/gi, "")
    .replace(/\s+airport.*$/i, "")
    .trim();
}

export function buildCityDepartureOptions(
  pickups: PickupOptionDetail[],
  cabs: ConnectingCabDetail[],
  fallbackCity: string
): CityDepartureOption[] {
  const defaultPickup = pickups.find((p) => p.isDefault) ?? pickups[0] ?? null;
  const defaultNorm = defaultPickup
    ? normalizeCityName(defaultPickup.cityLabel)
    : normalizeCityName(fallbackCity);

  const defaultOption: CityDepartureOption = {
    key: defaultPickup?.cityCode || "DEFAULT",
    cityCode: defaultPickup?.cityCode || "DEL",
    cityLabel: defaultPickup?.cityLabel || fallbackCity || "Delhi",
    isDefault: true,
    badge: "Included",
    pickup: defaultPickup,
    cab: null,
  };

  const merged = new Map<
    string,
    { label: string; pickup: PickupOptionDetail | null; cab: ConnectingCabDetail | null }
  >();

  for (const pu of pickups) {
    if (pu.isDefault) continue;
    const norm = normalizeCityName(pu.cityLabel);
    if (!norm || norm === defaultNorm) continue;
    const existing = merged.get(norm);
    merged.set(norm, {
      label: existing?.label ?? pu.cityLabel,
      pickup: pu,
      cab: existing?.cab ?? null,
    });
  }

  for (const cab of cabs) {
    const norm = normalizeCityName(cab.city);
    if (!norm || norm === defaultNorm) continue;
    const existing = merged.get(norm);
    merged.set(norm, {
      label: existing?.label ?? cab.city,
      pickup: existing?.pickup ?? null,
      cab,
    });
  }

  const secondary: CityDepartureOption[] = Array.from(merged.entries())
    .sort((a, b) => a[1].label.localeCompare(b[1].label))
    .map(([norm, entry]) => {
      const hasFlight = Boolean(entry.pickup);
      const hasCab = Boolean(entry.cab);
      const badge: CityDepartureOption["badge"] =
        hasFlight && hasCab
          ? "Connecting Flights/Cabs"
          : hasFlight
          ? "Connecting Flights"
          : "Connecting Cabs";

      return {
        key: entry.pickup?.cityCode || entry.cab?.cityKey || norm,
        cityCode:
          entry.pickup?.cityCode ||
          entry.cab?.cityKey.toUpperCase().slice(0, 3) ||
          norm.toUpperCase(),
        cityLabel: entry.label,
        isDefault: false,
        badge,
        pickup: entry.pickup,
        cab: entry.cab,
      };
    });

  return [defaultOption, ...secondary];
}

export function resolveFlightAddOn(
  pickup: PickupOptionDetail | null,
  selectedDate: string | undefined
): number {
  if (!pickup) return 0;
  let price = pickup.addOnPrice ?? 0;
  const rules = pickup.addOnPriceRules;
  if (rules && rules.length > 0 && selectedDate) {
    const sorted = [...rules]
      .filter((r) => r.from && r.from <= selectedDate)
      .sort((a, b) => a.from.localeCompare(b.from));
    if (sorted.length > 0) {
      price = sorted[sorted.length - 1].price;
    }
  }
  return price;
}

export function getCabUnitPrice(
  cab: ConnectingCabDetail,
  vehicle: "sedan" | "xl"
): number {
  if (vehicle === "xl") {
    return cab.bothWaysXlSingle && cab.bothWaysXlSingle > 0
      ? cab.bothWaysXlSingle
      : cab.bothWaysXl;
  }
  return cab.bothWaysSedanSingle && cab.bothWaysSedanSingle > 0
    ? cab.bothWaysSedanSingle
    : cab.bothWaysSedan;
}

export function calculateBookingQuote({
  detail,
  fallbackPricePerGuest,
  fallbackPlanTier,
  exCities,
  selectedPlanCode,
  selectedDate,
  selectedCityLabel,
  transferParam,
  adultsInput,
  childWbInput,
  childWobInput,
  infantsInput,
  selectedAddonCodes = [],
  flashSale = null,
  packageSlug = null,
}: {
  detail: PackageDetailData | null;
  fallbackPricePerGuest: number;
  fallbackPlanTier?: string | null;
  exCities?: string[];
  selectedPlanCode?: string | null;
  selectedDate?: string | null;
  selectedCityLabel?: string | null;
  transferParam?: string | null;
  adultsInput?: number | null;
  childWbInput?: number | null;
  childWobInput?: number | null;
  infantsInput?: number | null;
  selectedAddonCodes?: string[];
  flashSale?: FlashSaleDTO | null;
  packageSlug?: string | null;
}): BookingSelectionSnapshot {
  const safeDetail: PackageDetailData = detail ?? {
    plans: [],
    flightSegments: [],
    hotels: [],
    departureDates: [],
    pickupOptions: [],
    addons: [],
    sightseeingList: [],
    inclusions: [],
    exclusions: [],
    priceComparison: null,
    expert: null,
    itineraryDays: [],
  };

  const minPax = Math.max(1, safeDetail.minPax ?? 2);
  const adults = Math.max(
    1,
    Math.round(adultsInput != null && adultsInput > 0 ? adultsInput : minPax)
  );
  const childWb = Math.max(0, Math.round(childWbInput ?? 0));
  const childWob = Math.max(0, Math.round(childWobInput ?? 0));
  const infants = Math.max(0, Math.round(infantsInput ?? 0));
  const payingGuests = adults + childWb + childWob;

  const plans = safeDetail.plans ?? [];
  const normPlan = selectedPlanCode?.trim().toLowerCase() ?? "";
  const activePlan: PlanDetail | null =
    (normPlan
      ? plans.find(
          (p) =>
            p.code.toLowerCase() === normPlan ||
            p.name.toLowerCase() === normPlan ||
            p.name.toLowerCase().includes(normPlan)
        )
      : undefined) ??
    plans.find((p) => p.isDefault) ??
    plans[0] ??
    null;

  const allDates = [...(safeDetail.departureDates ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const openDates = allDates.filter(
    (d) => d.status !== "closed" && d.seatsLeft > 0
  );
  const isoDate =
    selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate.trim())
      ? selectedDate.trim()
      : undefined;
  const activeDateObj =
    (isoDate ? allDates.find((d) => d.date === isoDate) : undefined) ??
    openDates[0] ??
    allDates[0] ??
    null;

  const computePax = (
    paxType: "adult_2" | "child_wb" | "child_wob" | "infant"
  ): number => {
    const adultBase =
      (adults === 1 ? activeDateObj?.paxPricing?.adult_1 : undefined) ??
      activeDateObj?.paxPricing?.adult_2 ??
      activeDateObj?.paxPricing?.adult_1 ??
      activeDateObj?.pricePerPerson ??
      fallbackPricePerGuest;

    const base =
      paxType === "adult_2"
        ? adultBase
        : paxType === "child_wb"
        ? activeDateObj?.paxPricing?.child_wb ?? Math.round(adultBase * 0.72)
        : paxType === "child_wob"
        ? activeDateObj?.paxPricing?.child_wob ?? Math.round(adultBase * 0.56)
        : activeDateObj?.paxPricing?.infant ?? 8000;

    if (!activePlan) return Math.max(paxType === "infant" ? 0 : 1000, Math.round(base));
    const dateKey =
      activeDateObj?.date ?? Object.keys(activePlan.priceDeltaByDate)[0];
    const dateDeltas = dateKey ? activePlan.priceDeltaByDate[dateKey] : undefined;
    const rawDelta =
      (paxType === "adult_2" && adults === 1 ? dateDeltas?.adult_1 : undefined) ??
      dateDeltas?.[paxType] ??
      (paxType === "adult_2" ? dateDeltas?.adult_1 : undefined) ??
      (paxType === "infant" ? 0 : activePlan.defaultDelta ?? 0);
    const delta = typeof rawDelta === "number" ? rawDelta : Number(rawDelta) || 0;
    return Math.max(paxType === "infant" ? 0 : 1000, Math.round(base + delta));
  };

  const originalAdultPrice = computePax("adult_2");
  const originalChildWbUnit = computePax("child_wb");
  const originalChildWobUnit = computePax("child_wob");
  const infantUnit = computePax("infant");

  const adultFlash = applyFlashSaleDiscount(originalAdultPrice, flashSale, packageSlug);
  const perAdultPrice = adultFlash.discountedPrice;
  const childWbUnit = applyFlashSaleDiscount(
    originalChildWbUnit,
    flashSale,
    packageSlug
  ).discountedPrice;
  const childWobUnit = applyFlashSaleDiscount(
    originalChildWobUnit,
    flashSale,
    packageSlug
  ).discountedPrice;
  const flashSaleDiscountPerGuest = adultFlash.isApplied
    ? adultFlash.discountAmount
    : 0;
  const flashSaleDiscountLabel = adultFlash.isApplied
    ? adultFlash.discountLabel
    : null;

  const cityOptions = buildCityDepartureOptions(
    safeDetail.pickupOptions ?? [],
    safeDetail.connectingCabs ?? [],
    exCities?.[0] ?? "Delhi"
  );
  const normCityInput = selectedCityLabel ? normalizeCityName(selectedCityLabel) : "";
  const matchedCity =
    (normCityInput
      ? cityOptions.find(
          (c) =>
            normalizeCityName(c.cityLabel) === normCityInput ||
            c.cityCode.toLowerCase() === selectedCityLabel?.trim().toLowerCase()
        )
      : undefined) ?? cityOptions[0];

  const tNorm = transferParam?.trim().toLowerCase() ?? "";
  let transferMode: "included" | "flight" | "cab" = "included";
  let cabVehicle: "sedan" | "xl" | null = null;
  if (matchedCity && !matchedCity.isDefault) {
    if (tNorm.startsWith("cab") && matchedCity.cab) {
      transferMode = "cab";
      cabVehicle = tNorm.includes("xl") ? "xl" : "sedan";
    } else if (matchedCity.pickup) {
      transferMode = "flight";
    } else if (matchedCity.cab) {
      transferMode = "cab";
      cabVehicle = tNorm.includes("xl") ? "xl" : "sedan";
    }
  }

  const flightAddOnPerPax =
    transferMode === "flight"
      ? resolveFlightAddOn(matchedCity?.pickup ?? null, activeDateObj?.date)
      : 0;
  const totalFlightTransferCost = flightAddOnPerPax * payingGuests;

  const activeCab = transferMode === "cab" ? matchedCity?.cab ?? null : null;
  const effectiveVehicle = cabVehicle ?? "sedan";
  const cabUnitPrice = activeCab ? getCabUnitPrice(activeCab, effectiveVehicle) : 0;
  const cabCapacity = effectiveVehicle === "xl" ? 6 : 4;
  const numCabs = activeCab
    ? Math.max(1, Math.ceil(Math.max(1, payingGuests) / cabCapacity))
    : 0;
  const totalCabCost = cabUnitPrice * numCabs;

  const paidAddons = (safeDetail.addons ?? []).filter((a) => a.pricePerPerson > 0);
  const codeSet = new Set(selectedAddonCodes.map((c) => c.trim()));
  const selectedAddons: SelectedAddonSnapshot[] = paidAddons
    .filter((a) => codeSet.has(a.code))
    .map((a) => ({
      code: a.code,
      title: a.title,
      pricePerPerson: Math.round(a.pricePerPerson),
      totalCost: Math.round(a.pricePerPerson) * payingGuests,
    }));
  const addonsPerPerson = selectedAddons.reduce(
    (sum, a) => sum + a.pricePerPerson,
    0
  );
  const totalAddonsCost = addonsPerPerson * payingGuests;

  const originalTotalPackageCost =
    adults * (originalAdultPrice + flightAddOnPerPax) +
    childWb * (originalChildWbUnit + flightAddOnPerPax) +
    childWob * (originalChildWobUnit + flightAddOnPerPax) +
    infants * infantUnit +
    totalAddonsCost +
    totalCabCost;

  const totalPackageCost =
    adults * (perAdultPrice + flightAddOnPerPax) +
    childWb * (childWbUnit + flightAddOnPerPax) +
    childWob * (childWobUnit + flightAddOnPerPax) +
    infants * infantUnit +
    totalAddonsCost +
    totalCabCost;

  return {
    adults,
    childWb,
    childWob,
    infants,
    minPax,
    childWbLabel: safeDetail.childWbLabel || "Up to 9 Years",
    childWobLabel: safeDetail.childWobLabel || "Up to 9 Years",
    payingGuests,
    planCode: activePlan?.code ?? null,
    planName: activePlan?.name ?? fallbackPlanTier ?? "Standard Package",
    flightsIncluded: activePlan ? Boolean(activePlan.includesFlights) : true,
    departureDate: activeDateObj?.date ?? (selectedDate || null),
    departureCity: matchedCity?.cityLabel ?? (selectedCityLabel || null),
    transferMode,
    cabVehicle: transferMode === "cab" ? effectiveVehicle : null,
    numCabs,
    flightAddOnPerPax,
    totalFlightTransferCost,
    totalCabCost,
    perAdultPrice,
    childWbUnit,
    childWobUnit,
    infantUnit,
    availableAddonsCount: paidAddons.length,
    selectedAddons,
    addonsPerPerson,
    totalAddonsCost,
    totalPackageCost,
    originalTotalPackageCost,
    flashSaleDiscountPerGuest,
    flashSaleDiscountLabel,
    taxNote: TAX_APPLICABLE_NOTE,
  };
}

export function formatTravellerSummaryLine(
  b: Pick<BookingSelectionSnapshot, "adults" | "childWb" | "childWob" | "infants">
): string {
  const parts: string[] = [`${b.adults} ${b.adults === 1 ? "Adult" : "Adults"}`];
  if (b.childWb > 0) parts.push(`${b.childWb} Child (with bed)`);
  if (b.childWob > 0) parts.push(`${b.childWob} Child (no bed)`);
  if (b.infants > 0) parts.push(`${b.infants} ${b.infants === 1 ? "Infant" : "Infants"}`);
  return parts.join(" + ");
}
