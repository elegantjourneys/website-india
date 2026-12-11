"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};
import {
  ArrowLeft,
  Building2,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Mail,
  MapPin,
  Minus,
  Plane,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
  Zap,
} from "lucide-react";
import type { PackageDTO, ReviewDTO } from "@/lib/queries";
import { resolveStartingOffer } from "@/lib/commission";
import {
  applyFlashSaleDiscount,
  evaluateFlashSaleStatus,
  formatCountdownParts,
} from "@/lib/flash-sale";
import {
  buildCityDepartureOptions,
  getCabUnitPrice,
  resolveFlightAddOn,
  TAX_APPLICABLE_NOTE,
  type CityDepartureOption,
} from "@/lib/package-pricing";
import { getSeatAvailabilityVisual } from "@/lib/seat-availability";
import type { PackageDetailData, PlanDetail } from "@/types/package-detail";

function toDisplayText(item: unknown): string {
  if (typeof item === "string") return item;
  if (typeof item === "number" || typeof item === "boolean") return String(item);
  if (item && typeof item === "object") {
    const obj = item as Record<string, unknown>;
    const val = obj.label ?? obj.title ?? obj.name ?? obj.text ?? obj.description;
    if (typeof val === "string") return val;
  }
  return "";
}

function formatPlanCardSubtitle(plan: PlanDetail): string {
  const t = plan.tagline.trim();
  if (/^3★ hotels/i.test(t) && /transfers/i.test(t)) return "3 Star Full Package";
  if (/^hotels,\s*sic/i.test(t)) return "4 Star Full Package";
  if (/^5★ hotels/i.test(t) && /transfers/i.test(t)) return "5 Star Full Package";
  return t;
}

function getPlanCompareValue(plan: PlanDetail, feature: string): string {
  if (feature === "Flights") {
    return plan.includesFlights ? "Included" : "Not Included";
  }
  if (plan.compareRows[feature]) {
    return plan.compareRows[feature];
  }
  if (feature === "Sightseeing") {
    return plan.sightseeing.length > 0 ? "Included" : "Not Included";
  }
  if (feature === "Extra Experiences") {
    return plan.extras.length > 0 ? plan.extras.join(", ") : "Not Included";
  }
  return "—";
}

function formatInr(value: number): string {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

function formatDateLabel(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    weekday: "short",
  });
}

function formatFlightLegDate(
  baseIsoDate: string | undefined,
  offsetDays: number
): string {
  if (!baseIsoDate) return "";
  const parsed = new Date(`${baseIsoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  parsed.setDate(parsed.getDate() + offsetDays);
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

function selectFlightDirection(
  segments: PackageDetailData["flightSegments"] | undefined,
  direction: "onward" | "return",
  selectedDate?: string
) {
  const sorted = [...(segments ?? [])]
    .filter((f) => f.direction === direction)
    .sort(
      (a, b) =>
        (a.legOffsetDays ?? 0) - (b.legOffsetDays ?? 0) ||
        (a.legOrder ?? 1) - (b.legOrder ?? 1)
    );
  const dateSpecific = sorted.filter(
    (f) => Array.isArray(f.appliesOnDates) && f.appliesOnDates.length > 0
  );
  const defaults = sorted.filter(
    (f) => !Array.isArray(f.appliesOnDates) || f.appliesOnDates.length === 0
  );

  let chosen = defaults;
  if (selectedDate) {
    const matched = dateSpecific.filter((f) =>
      f.appliesOnDates?.includes(selectedDate)
    );
    if (matched.length > 0) {
      chosen = matched;
    }
  }
  if (chosen.length === 0) {
    chosen = defaults.length > 0 ? defaults : sorted;
  }

  const complete = chosen.filter(
    (f) => Boolean(f.depTime?.trim()) && Boolean(f.arrTime?.trim())
  );
  const pool = complete.length > 0 ? complete : chosen;
  const seen = new Set<string>();
  const unique: typeof pool = [];
  for (const seg of pool) {
    const key = `${seg.legOrder ?? 1}|${seg.fromLabel}|${seg.toLabel}|${seg.flightNo}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(seg);
    }
  }
  return unique;
}

export function PackageDetailClient({
  pkg,
  reviews,
  initialPlanCode,
}: {
  pkg: PackageDTO;
  reviews: ReviewDTO[];
  initialPlanCode?: string;
}) {
  const detail: PackageDetailData = pkg.detailData ?? {
    plans: [],
    flightSegments: [],
    hotels: [],
    departureDates: [],
    pickupOptions: [],
    addons: [],
    sightseeingList: pkg.highlights,
    inclusions: pkg.inclusions,
    exclusions: [],
    priceComparison: null,
    expert: null,
    itineraryDays: pkg.itinerary.map((d) => ({
      day: d.day,
      title: d.title,
      activities: [d.description],
    })),
  };

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;

  const plans = detail.plans ?? [];
  const startingOffer = resolveStartingOffer(
    detail,
    pkg.pricePerGuest,
    pkg.planTier,
    initialPlanCode,
    todayIso
  );
  const defaultPlan =
    (initialPlanCode ? plans.find((p) => p.code === initialPlanCode) : undefined) ??
    (startingOffer.planCode
      ? plans.find((p) => p.code === startingOffer.planCode)
      : undefined) ??
    plans.find((p) => p.isDefault) ??
    plans[0] ??
    null;

  const [selectedPlanCode, setSelectedPlanCode] = useState<string>(
    defaultPlan?.code ?? ""
  );
  const [showCompareTable, setShowCompareTable] = useState(false);

  function handleSelectPlan(code: string) {
    setSelectedPlanCode(code);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("plan", code);
      window.history.replaceState(null, "", url.toString());
    }
  }

  const allDates = [...(detail.departureDates ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const availableDates = allDates.filter(
    (d) => d.status !== "closed" && d.seatsLeft > 0
  );
  const upcomingOpenDates = availableDates.filter((d) => d.date >= todayIso);
  const openDates =
    upcomingOpenDates.length > 0
      ? upcomingOpenDates
      : availableDates.length > 0
      ? availableDates
      : allDates;

  const [selectedDate, setSelectedDate] = useState<string>(
    startingOffer.date ?? openDates[0]?.date ?? ""
  );

  const cityOptions = buildCityDepartureOptions(
    detail.pickupOptions ?? [],
    detail.connectingCabs ?? [],
    pkg.exCities[0] ?? "Delhi"
  );

  const [selectedCityKey, setSelectedCityKey] = useState<string>(
    cityOptions[0]?.key ?? "DEL"
  );
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const [citySearch, setCitySearch] = useState("");
  const [transferMode, setTransferMode] = useState<"included" | "flight" | "cab">(
    "included"
  );
  const [cabVehicle, setCabVehicle] = useState<"sedan" | "xl">("sedan");
  const [flightsOpen, setFlightsOpen] = useState(true);
  const cityMenuRef = useRef<HTMLDivElement | null>(null);
  const datesScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        cityMenuRef.current &&
        !cityMenuRef.current.contains(e.target as Node)
      ) {
        setCityMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const selectedCity =
    cityOptions.find((c) => c.key === selectedCityKey) ?? cityOptions[0];

  function handleSelectCity(opt: CityDepartureOption) {
    setSelectedCityKey(opt.key);
    setCityMenuOpen(false);
    setCitySearch("");
    if (opt.isDefault) {
      setTransferMode("included");
    } else if (opt.pickup) {
      setTransferMode("flight");
    } else {
      setTransferMode("cab");
    }
  }

  const effectiveTransferMode: "included" | "flight" | "cab" = selectedCity
    ?.isDefault
    ? "included"
    : transferMode === "cab" && selectedCity?.cab
    ? "cab"
    : selectedCity?.pickup
    ? "flight"
    : selectedCity?.cab
    ? "cab"
    : "included";

  const minPax = Math.max(1, detail.minPax ?? 2);
  const isSoloPackage =
    minPax === 1 ||
    /solo\s*travel/i.test(`${pkg.slug} ${pkg.title} ${pkg.groupType}`);
  const [adults, setAdults] = useState(minPax);
  const [childWb, setChildWb] = useState(0);
  const [childWob, setChildWob] = useState(0);
  const [infants, setInfants] = useState(0);
  const showChildInfantRows = !isSoloPackage;

  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [showAddonsDrawer, setShowAddonsDrawer] = useState(false);
  const [openItineraryDays, setOpenItineraryDays] = useState<number[]>([1, 2]);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  useEffect(() => {
    const box = datesScrollRef.current;
    if (!box) return;
    const activeBtn = box.querySelector<HTMLElement>('[data-selected-date="true"]');
    if (activeBtn) {
      box.scrollTop = Math.max(0, activeBtn.offsetTop - 8);
    }
  }, [selectedPlanCode]);

  const heroPhotos = Array.from(
    new Set([pkg.heroImage, ...(pkg.galleryImages ?? [])].filter(Boolean))
  ).slice(0, 4);
  const currentHeroPhoto = heroPhotos[activePhotoIdx] || pkg.heroImage;

  const activePlan: PlanDetail | null =
    plans.find((p) => p.code === selectedPlanCode) ?? defaultPlan;

  const allDatesSorted = [...(detail.departureDates ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const activeDateObj =
    allDatesSorted.find((d) => d.date === selectedDate) ??
    openDates[0] ??
    null;

  function computePlanPaxPrice(
    plan: PlanDetail | null,
    paxType: "adult_2" | "child_wb" | "child_wob" | "infant"
  ): number {
    const adultBase =
      (adults === 1 ? activeDateObj?.paxPricing?.adult_1 : undefined) ??
      activeDateObj?.paxPricing?.adult_2 ??
      activeDateObj?.paxPricing?.adult_1 ??
      activeDateObj?.pricePerPerson ??
      pkg.pricePerGuest;
    const base =
      paxType === "adult_2"
        ? adultBase
        : paxType === "child_wb"
        ? activeDateObj?.paxPricing?.child_wb ?? Math.round(adultBase * 0.72)
        : paxType === "child_wob"
        ? activeDateObj?.paxPricing?.child_wob ?? Math.round(adultBase * 0.56)
        : activeDateObj?.paxPricing?.infant ?? 8000;

    if (!plan) return base;
    const dateKey = activeDateObj?.date ?? Object.keys(plan.priceDeltaByDate)[0];
    const dateDeltas = dateKey ? plan.priceDeltaByDate[dateKey] : undefined;
    const rawDelta =
      (paxType === "adult_2" && adults === 1 ? dateDeltas?.adult_1 : undefined) ??
      dateDeltas?.[paxType] ??
      (paxType === "adult_2" ? dateDeltas?.adult_1 : undefined) ??
      (paxType === "infant" ? 0 : plan.defaultDelta ?? 0);
    const delta = typeof rawDelta === "number" ? rawDelta : Number(rawDelta) || 0;
    return Math.max(paxType === "infant" ? 0 : 1000, base + delta);
  }

  function computePlanAdultPrice(plan: PlanDetail | null): number {
    return computePlanPaxPrice(plan, "adult_2");
  }

  const popularPlan =
    plans.find(
      (p) =>
        p.code === "popular" ||
        p.code === "comfort" ||
        p.name.toLowerCase().includes("popular")
    ) ?? null;
  const popularPrice = popularPlan ? computePlanAdultPrice(popularPlan) : null;

  const perAdultPrice = computePlanAdultPrice(activePlan);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!pkg.flashSale) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pkg.flashSale]);

  const flashEval = pkg.flashSale
    ? evaluateFlashSaleStatus(pkg.flashSale, nowMs)
    : null;
  const activeFlashRule = flashEval?.isActiveNow ? pkg.flashSale : null;
  const flashAdultRes = applyFlashSaleDiscount(
    perAdultPrice,
    activeFlashRule,
    pkg.slug,
    nowMs
  );
  const discountedAdultPrice = flashAdultRes.discountedPrice;
  const hasActiveFlash = flashAdultRes.isApplied;
  const flashCountdownMs =
    flashEval?.activeEndsAtMs && flashEval.activeEndsAtMs > nowMs
      ? flashEval.activeEndsAtMs - nowMs
      : 0;

  const flightAddOn =
    effectiveTransferMode === "flight"
      ? resolveFlightAddOn(selectedCity?.pickup ?? null, activeDateObj?.date)
      : 0;

  const payingGuests = adults + childWb + childWob;
  const activeCab = effectiveTransferMode === "cab" ? selectedCity?.cab ?? null : null;
  const cabUnitPrice = activeCab ? getCabUnitPrice(activeCab, cabVehicle) : 0;
  const cabCapacity = cabVehicle === "xl" ? 6 : 4;
  const numCabs = activeCab
    ? Math.max(1, Math.ceil(Math.max(1, payingGuests) / cabCapacity))
    : 0;
  const totalCabCost = cabUnitPrice * numCabs;
  const totalFlightTransferCost = flightAddOn * payingGuests;

  const childWbUnit = computePlanPaxPrice(activePlan, "child_wb");
  const childWobUnit = computePlanPaxPrice(activePlan, "child_wob");
  const infantUnit = computePlanPaxPrice(activePlan, "infant");

  const discountedChildWbUnit = applyFlashSaleDiscount(
    childWbUnit,
    activeFlashRule,
    pkg.slug,
    nowMs
  ).discountedPrice;
  const discountedChildWobUnit = applyFlashSaleDiscount(
    childWobUnit,
    activeFlashRule,
    pkg.slug,
    nowMs
  ).discountedPrice;

  const paidAddons = (detail.addons ?? []).filter((a) => a.pricePerPerson > 0);
  const addonsPerPerson = paidAddons
    .filter((a) => selectedAddons.includes(a.code))
    .reduce((sum, a) => sum + a.pricePerPerson, 0);

  const originalTotalPackageCost =
    adults * (perAdultPrice + flightAddOn) +
    childWb * (childWbUnit + flightAddOn) +
    childWob * (childWobUnit + flightAddOn) +
    infants * infantUnit +
    payingGuests * addonsPerPerson +
    totalCabCost;

  const totalPackageCost =
    adults * (discountedAdultPrice + flightAddOn) +
    childWb * (discountedChildWbUnit + flightAddOn) +
    childWob * (discountedChildWobUnit + flightAddOn) +
    infants * infantUnit +
    payingGuests * addonsPerPerson +
    totalCabCost;

  const flashTotalSavings = Math.max(0, originalTotalPackageCost - totalPackageCost);

  const onwardFlights = selectFlightDirection(
    detail.flightSegments,
    "onward",
    activeDateObj?.date
  );
  const returnFlights = selectFlightDirection(
    detail.flightSegments,
    "return",
    activeDateObj?.date
  );

  const activeHotels =
    activePlan?.hotels && activePlan.hotels.length > 0
      ? activePlan.hotels
      : detail.hotels ?? [];

  const planExcludesSightseeing = Boolean(
    activePlan &&
      (activePlan.code === "combo" ||
        /not included/i.test(getPlanCompareValue(activePlan, "Sightseeing")))
  );
  const activeSightseeing = planExcludesSightseeing
    ? []
    : activePlan && activePlan.sightseeing.length > 0
    ? activePlan.sightseeing
    : detail.sightseeingList ?? [];

  const activeInclusions =
    activePlan && activePlan.inclusions.length > 0
      ? activePlan.inclusions
      : detail.inclusions.length > 0
      ? detail.inclusions
      : pkg.inclusions;

  const activeExclusions =
    activePlan && activePlan.exclusions.length > 0
      ? activePlan.exclusions
      : detail.exclusions ?? [];

  const activeItinerary =
    activePlan?.itinerary && activePlan.itinerary.length > 0
      ? activePlan.itinerary
      : detail.itineraryDays ?? [];

  const visibleDates = openDates;

  function toggleAddon(code: string) {
    setSelectedAddons((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  function toggleDay(day: number) {
    setOpenItineraryDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  const qCity = citySearch.trim().toLowerCase();
  const filteredCityOptions = qCity
    ? cityOptions.filter(
        (o) =>
          o.cityLabel.toLowerCase().includes(qCity) ||
          o.badge.toLowerCase().includes(qCity)
      )
    : cityOptions;

  const hubCityFallback =
    cityOptions[0]?.cityLabel.replace(/\s*\(default\)/i, "") || "Delhi";

  const inquireParams = new URLSearchParams({
    package: pkg.slug,
    destination: pkg.destination.slug,
  });
  if (selectedCity) inquireParams.set("city", selectedCity.cityLabel);
  if (activePlan) inquireParams.set("plan", activePlan.code);
  if (activeDateObj) inquireParams.set("date", activeDateObj.date);
  inquireParams.set("guests", String(payingGuests));
  inquireParams.set("adults", String(adults));
  inquireParams.set("childWb", String(childWb));
  inquireParams.set("childWob", String(childWob));
  inquireParams.set("infants", String(infants));
  if (selectedAddons.length > 0) {
    inquireParams.set("addons", selectedAddons.join(","));
  }
  if (effectiveTransferMode === "cab") {
    inquireParams.set("transfer", `cab-${cabVehicle}`);
  } else if (effectiveTransferMode === "flight") {
    inquireParams.set("transfer", "flight");
  }
  const inquireHref = `/inquire?${inquireParams.toString()}`;

  const holdSeatsParams = new URLSearchParams({
    package: pkg.slug,
    seats: String(Math.min(4, Math.max(1, payingGuests))),
  });
  if (activeDateObj) holdSeatsParams.set("date", activeDateObj.date);
  if (selectedCity) holdSeatsParams.set("city", selectedCity.cityLabel);
  if (activePlan) holdSeatsParams.set("plan", activePlan.code);
  holdSeatsParams.set("adults", String(adults));
  holdSeatsParams.set("childWb", String(childWb));
  holdSeatsParams.set("childWob", String(childWob));
  holdSeatsParams.set("infants", String(infants));
  if (selectedAddons.length > 0) {
    holdSeatsParams.set("addons", selectedAddons.join(","));
  }
  if (effectiveTransferMode === "cab") {
    holdSeatsParams.set("transfer", `cab-${cabVehicle}`);
  } else if (effectiveTransferMode === "flight") {
    holdSeatsParams.set("transfer", "flight");
  }
  const holdSeatsHref = `/hold-seats?${holdSeatsParams.toString()}`;

  return (
    <div className="bg-[#F7F8FA] pb-24">
      {/* 1. Top Editorial Hero Header */}
      <section className="relative overflow-hidden border-b border-[#E5E0D5] bg-gradient-to-b from-white via-[#FAF8F3] to-[#F3EDE2]/65">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-[#B4833E]/[0.07] blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {/* Top Breadcrumb & Verified Meta Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7DEC9]/70 pb-4">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500"
            >
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 font-semibold tracking-[0.14em] text-[#8F6327] uppercase transition hover:text-[#1E3250]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Home
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <Link
                href="/"
                className="transition hover:text-[#1E3250]"
              >
                {pkg.destination.name}
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <span className="max-w-[240px] truncate font-semibold text-[#1E3250] sm:max-w-sm">
                {detail.heroTitle || pkg.title}
              </span>
            </nav>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE3EC] bg-white px-3 py-1 text-xs font-semibold text-[#1E3250] shadow-2xs">
                <Star className="h-3.5 w-3.5 fill-[#C79344] text-[#C79344]" />
                {pkg.rating.toFixed(2)}
                {pkg.reviewCount > 0 && (
                  <span className="font-normal text-slate-500">
                    ({pkg.reviewCount} reviews)
                  </span>
                )}
              </span>
              {detail.fdCode && (
                <span className="rounded-full border border-[#E7DEC9] bg-[#FAF6EE] px-3 py-1 font-mono text-[11px] font-semibold text-[#8F6327]">
                  {detail.fdCode}
                </span>
              )}
            </div>
          </div>

          {(() => {
            const heroSeatsLeft = activeDateObj?.seatsLeft ?? pkg.seatsLeft;
            const heroSeatsTotal = Math.max(
              heroSeatsLeft,
              activeDateObj?.totalSeats ?? pkg.seatsTotal ?? 20
            );
            const heroSeatStatus = getSeatAvailabilityVisual(
              heroSeatsLeft,
              heroSeatsTotal,
              { soldOutLabel: "Waitlist / Sold out" }
            );
            const heroDurationText =
              detail.heroDurationLine ||
              `${Math.max(1, pkg.durationDays - 1)} Nights / ${pkg.durationDays} Days`;
            const heroSummaryText = pkg.subtitle || pkg.overview;

            return (
              <div className="mt-6 grid gap-7 lg:grid-cols-12 lg:items-stretch">
                {/* Left Editorial Info + Quick Decision Bar */}
                <div className="flex flex-col justify-between lg:col-span-7">
                  <div>
                    {/* Category & Departure Hub Badges */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1E3250] px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-[#F5E6C8] uppercase">
                        <Sparkles className="h-3 w-3 text-[#E2B96F]" />
                        {pkg.destination.name}
                      </span>
                      {pkg.exCities.map((city) => (
                        <span
                          key={city}
                          className="rounded-full border border-[#E7DEC9] bg-[#FAF6EE] px-3 py-1 text-xs font-semibold text-[#8F6327]"
                        >
                          {city}
                        </span>
                      ))}
                      {pkg.moreCitiesCount > 0 && (
                        <a
                          href="#calculator"
                          className="rounded-full border border-[#DCE3EC] bg-white px-3 py-1 text-xs font-medium text-[#1E3250] transition hover:border-[#B4833E]"
                        >
                          +{pkg.moreCitiesCount} departure cities
                        </a>
                      )}
                      {pkg.travelWindow && (
                        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
                          {pkg.travelWindow}
                        </span>
                      )}
                    </div>

                    <h1 className="font-editorial mt-4 text-3xl font-semibold leading-[1.08] tracking-tight text-[#1E3250] sm:text-4xl lg:text-[2.75rem]">
                      {detail.heroTitle || pkg.title}
                    </h1>

                    {heroSummaryText && (
                      <p className="mt-3 line-clamp-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-[15px]">
                        {heroSummaryText}
                      </p>
                    )}

                    {/* 4-Tile Quick-Scan Specs */}
                    <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="rounded-xl border border-[#E7DEC9] bg-white px-3.5 py-2.5 shadow-2xs">
                        <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[#8F6327] uppercase">
                          <Clock className="h-3 w-3 text-[#B4833E]" />
                          Duration
                        </span>
                        <span className="mt-1 block text-xs leading-snug font-semibold text-[#1E3250]">
                          {heroDurationText}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#E7DEC9] bg-white px-3.5 py-2.5 shadow-2xs">
                        <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[#8F6327] uppercase">
                          <MapPin className="h-3 w-3 text-[#B4833E]" />
                          Destination
                        </span>
                        <span className="mt-1 block text-xs leading-snug font-semibold text-[#1E3250]">
                          {pkg.routeLabel || pkg.destination.name}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#E7DEC9] bg-white px-3.5 py-2.5 shadow-2xs">
                        <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[#8F6327] uppercase">
                          <Building2 className="h-3 w-3 text-[#B4833E]" />
                          Accommodations
                        </span>
                        <span className="mt-1 block text-xs leading-snug font-semibold text-[#1E3250]">
                          {pkg.hotelTier || "Handpicked Stays"}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#E7DEC9] bg-white px-3.5 py-2.5 shadow-2xs">
                        <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[#8F6327] uppercase">
                          <Plane className="h-3 w-3 text-[#B4833E]" />
                          Travel Mode
                        </span>
                        <span className="mt-1 block text-xs leading-snug font-semibold text-[#1E3250]">
                          {pkg.flightInfo || pkg.mealPlan || "Flights Included"}
                        </span>
                      </div>
                    </div>

                    {/* Included Highlights */}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {(detail.heroHighlights && detail.heroHighlights.length > 0
                        ? detail.heroHighlights
                        : [
                            { icon: "check", label: "Flights Included" },
                            { icon: "hotel", label: "Stay Included" },
                            {
                              icon: "check",
                              label: pkg.sightseeingTag || "Sightseeing Included",
                            },
                          ]
                      ).map((hh) => (
                        <span
                          key={hh.label}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DEC9] bg-[#FAF6EE] px-3 py-1 text-xs font-semibold text-[#1E3250]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          {hh.label}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Unified Price, Seats & Quick-Navigation Decision Bar */}
                  <div className="mt-6 rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-[0_12px_32px_-16px_rgba(30,50,80,0.16)] sm:p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <span className="block text-[10px] font-semibold tracking-[0.16em] text-[#8F6327] uppercase">
                          {activeDateObj
                            ? `Selected Departure · ${formatDateLabel(activeDateObj.date)}`
                            : "All-Inclusive Departure"}
                        </span>
                        {hasActiveFlash && pkg.flashSale && flashEval && (
                          <div className="mb-1.5 inline-flex flex-wrap items-center gap-1.5 rounded-full bg-gradient-to-r from-[#D92B4B] via-[#C85B32] to-[#B08434] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs">
                            <Zap className="h-3 w-3 animate-pulse fill-amber-200 text-amber-200" />
                            <span>{pkg.flashSale.badgeText || "Flash Sale"}</span>
                            <span>·</span>
                            <span>{flashAdultRes.discountLabel}</span>
                            {mounted && flashCountdownMs > 0 && (
                              <>
                                <span>·</span>
                                <span className="tabular-nums text-amber-100" suppressHydrationWarning>
                                  Ends in{" "}
                                  {(() => {
                                    const p = formatCountdownParts(flashCountdownMs);
                                    return p.days > 0
                                      ? `${p.days}d ${p.hours}:${p.minutes}:${p.seconds}`
                                      : `${p.hours}:${p.minutes}:${p.seconds}`;
                                  })()}
                                </span>
                              </>
                            )}
                          </div>
                        )}
                        <div className="mt-1 flex flex-wrap items-baseline gap-2">
                          <span
                            className={`font-editorial text-3xl font-semibold tabular-nums ${
                              hasActiveFlash ? "text-[#C82342]" : "text-[#1E3250]"
                            }`}
                          >
                            {formatInr(discountedAdultPrice + flightAddOn)}
                          </span>
                          {hasActiveFlash && (
                            <span className="text-sm font-medium text-slate-400 line-through tabular-nums">
                              {formatInr(perAdultPrice + flightAddOn)}
                            </span>
                          )}
                          <span className="text-xs font-medium text-slate-500">
                            per adult · Taxes &amp; flights included
                          </span>
                        </div>
                      </div>

                      <div className="sm:min-w-[190px]">
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                          <span className={heroSeatStatus.textClass}>
                            {heroSeatStatus.label}
                          </span>
                          <span className="text-[11px] font-medium text-slate-400">
                            /{heroSeatStatus.seatsTotal}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${heroSeatStatus.barClass}`}
                            style={{ width: `${heroSeatStatus.barWidthPercent}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <a
                          href="#calculator"
                          className="inline-flex items-center gap-2 rounded-full bg-[#1E3250] px-5 py-2.5 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-xs transition hover:bg-[#15243B]"
                        >
                          <Calendar className="h-3.5 w-3.5 text-[#E2B96F]" />
                          Dates &amp; Price
                        </a>
                        <Link
                          href={holdSeatsHref}
                          title="Hold seats for 24 hours at ₹1,000 per seat — adjusted when you book, non-refundable after 24 hours."
                          className="inline-flex items-center gap-2 rounded-full bg-[#B4833E] px-5 py-2.5 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-xs transition hover:bg-[#96692C]"
                        >
                          <Clock className="h-3.5 w-3.5" />
                          Hold Seats for ₹1,000
                        </Link>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500">
                        {(onwardFlights.length > 0 || returnFlights.length > 0) && (
                          <a
                            href="#flights"
                            className="rounded-lg px-2.5 py-1.5 transition hover:bg-[#FAF6EE] hover:text-[#1E3250]"
                          >
                            Flights
                          </a>
                        )}
                        {activeHotels.length > 0 && (
                          <a
                            href="#hotels"
                            className="rounded-lg px-2.5 py-1.5 transition hover:bg-[#FAF6EE] hover:text-[#1E3250]"
                          >
                            Hotels
                          </a>
                        )}
                        {activeItinerary.length > 0 && (
                          <a
                            href="#itinerary"
                            className="rounded-lg px-2.5 py-1.5 transition hover:bg-[#FAF6EE] hover:text-[#1E3250]"
                          >
                            Itinerary
                          </a>
                        )}
                        <a
                          href="#inclusions"
                          className="rounded-lg px-2.5 py-1.5 transition hover:bg-[#FAF6EE] hover:text-[#1E3250]"
                        >
                          Inclusions
                        </a>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Editorial Visual Gallery Frame */}
                <div className="flex flex-col lg:col-span-5">
                  <div className="flex h-full flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-2.5 shadow-[0_20px_50px_-16px_rgba(30,50,80,0.18)]">
                    <div className="relative min-h-[270px] w-full flex-1 overflow-hidden rounded-2xl bg-slate-100 lg:min-h-[340px]">
                      <Image
                        src={currentHeroPhoto}
                        alt={pkg.title}
                        fill
                        priority
                        className="object-cover transition-transform duration-700 hover:scale-[1.03]"
                        sizes="(max-width: 1024px) 100vw, 42vw"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101C30]/80 via-[#101C30]/15 to-transparent" />

                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1E3250]/85 px-3 py-1 text-[11px] font-semibold tracking-wider text-[#F5E6C8] uppercase backdrop-blur-md">
                          <Sparkles className="h-3 w-3 text-[#E2B96F]" />
                          {pkg.groupType || pkg.planTier || "Curated Departure"}
                        </span>
                      </div>

                      <div className="absolute right-4 bottom-3.5 left-4 flex items-end justify-between gap-3 text-white">
                        <div className="min-w-0">
                          <span className="block text-[10px] font-semibold tracking-[0.16em] text-[#F5E6C8] uppercase">
                            {pkg.destination.region || pkg.destination.name}
                          </span>
                          <p className="truncate text-sm font-semibold text-white">
                            {pkg.routeLabel || pkg.title}
                          </p>
                        </div>
                        {activePlan && (
                          <span className="shrink-0 rounded-lg border border-white/25 bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                            {activePlan.name}
                          </span>
                        )}
                      </div>
                    </div>

                    {heroPhotos.length > 1 ? (
                      <div className="mt-2.5 grid grid-cols-4 gap-2">
                        {heroPhotos.map((photoSrc, idx) => {
                          const isCurrent = idx === activePhotoIdx;
                          return (
                            <button
                              key={`${photoSrc}-${idx}`}
                              type="button"
                              onClick={() => setActivePhotoIdx(idx)}
                              aria-label={`View gallery photo ${idx + 1}`}
                              className={`relative aspect-[16/10] overflow-hidden rounded-xl border-2 transition ${
                                isCurrent
                                  ? "border-[#B4833E] ring-1 ring-[#B4833E]"
                                  : "border-transparent opacity-75 hover:opacity-100"
                              }`}
                            >
                              <Image
                                src={photoSrc}
                                alt={`${pkg.title} preview ${idx + 1}`}
                                fill
                                className="object-cover"
                                sizes="120px"
                              />
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="mt-2.5 grid grid-cols-3 divide-x divide-[#E7DEC9] rounded-2xl border border-[#EAE5DC] bg-[#FAF9F6] py-2.5 text-center">
                        <div className="px-2">
                          <span className="block text-[10px] font-semibold tracking-wider text-[#8F6327] uppercase">
                            Stays
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] font-semibold text-[#1E3250]">
                            Verified Hotels
                          </span>
                        </div>
                        <div className="px-2">
                          <span className="block text-[10px] font-semibold tracking-wider text-[#8F6327] uppercase">
                            Lock Price
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] font-semibold text-[#1E3250]">
                            24-Hr Seat Hold
                          </span>
                        </div>
                        <div className="px-2">
                          <span className="block text-[10px] font-semibold tracking-wider text-[#8F6327] uppercase">
                            Concierge
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] font-semibold text-[#1E3250]">
                            24/7 Support
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 2. Choose a Trusted Plan Switcher */}
          {plans.length > 0 && (() => {
            const hasExtraExperiences = plans.some(
              (p) => Boolean(p.compareRows["Extra Experiences"]) || p.extras.length > 0
            );
            const compareFeatures = [
              "Flights",
              "Hotels",
              "Transfers",
              "Sightseeing",
              "Meals",
              ...(hasExtraExperiences ? ["Extra Experiences"] : []),
            ];
            const desktopGridCols =
              plans.length >= 4
                ? "lg:grid-cols-[190px_repeat(4,minmax(0,1fr))]"
                : plans.length === 3
                ? "lg:grid-cols-[190px_repeat(3,minmax(0,1fr))]"
                : "lg:grid-cols-[190px_repeat(2,minmax(0,1fr))]";

            return (
              <section
                id="signature-plans"
                aria-label="Choose a Trusted Plan"
                className="mt-8 scroll-mt-24 border-t border-[#E5DEC9] pt-7"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <span className="text-[11px] font-semibold tracking-[0.18em] text-[#8F6327] uppercase">
                      Tier &amp; Inclusions
                    </span>
                    <h2 className="font-editorial mt-1 text-2xl font-semibold text-[#1E3250] sm:text-[1.75rem]">
                      Choose a Trusted Plan
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                      Compare stay categories, flights, meals, and sightseeing across tiers — prices update live.
                    </p>
                  </div>

                  {activePlan && (
                    <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#E7DEC9] bg-white px-4 py-1.5 text-xs shadow-2xs">
                      <span className="text-slate-500">Selected:</span>
                      <span className="font-semibold text-[#1E3250]">
                        {activePlan.name}
                      </span>
                      <span className="text-slate-300">·</span>
                      {hasActiveFlash && (
                        <span className="text-slate-400 line-through tabular-nums">
                          {formatInr(perAdultPrice)}
                        </span>
                      )}
                      <span
                        className={`font-bold tabular-nums ${
                          hasActiveFlash ? "text-[#C82342]" : "text-[#8F6327]"
                        }`}
                      >
                        {formatInr(discountedAdultPrice)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Plan Tier Cards */}
                <div
                  role="radiogroup"
                  aria-label="Plan cards"
                  className={`mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 ${
                    plans.length >= 4
                      ? "lg:grid-cols-4"
                      : plans.length === 3
                      ? "lg:grid-cols-3"
                      : "lg:grid-cols-2"
                  }`}
                >
                  {plans.map((plan) => {
                    const isSelected = plan.code === activePlan?.code;
                    const planPrice = computePlanAdultPrice(plan);
                    const planFlash = applyFlashSaleDiscount(
                      planPrice,
                      activeFlashRule,
                      pkg.slug,
                      nowMs
                    );
                    const diffVsPopular =
                      popularPrice !== null ? planPrice - popularPrice : 0;
                    const badgeLabel =
                      plan.badge ||
                      (plan.isDefault || plan.code === "popular"
                        ? "Recommended"
                        : plan.code === "combo"
                        ? "Flight + Stay"
                        : diffVsPopular < 0
                        ? "Best Value"
                        : null);
                    const shortLabel = plan.name.split(" ").pop() ?? plan.name;
                    const hotelPreview = getPlanCompareValue(plan, "Hotels");
                    const mealsPreview = getPlanCompareValue(plan, "Meals");

                    return (
                      <button
                        key={plan.code}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        aria-label={plan.name}
                        onClick={() => handleSelectPlan(plan.code)}
                        className={`group relative flex h-full w-full min-w-0 flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-200 sm:p-5 ${
                          isSelected
                            ? "border-[#1E3250] bg-gradient-to-b from-[#FAF7F2] via-white to-white ring-2 ring-[#1E3250]/15 shadow-[0_14px_30px_-14px_rgba(30,50,80,0.22)]"
                            : "border-[#E5E0D5] bg-white hover:-translate-y-0.5 hover:border-[#B4833E] hover:shadow-md"
                        }`}
                      >
                        <div>
                          {/* Top Badge + Radio Check */}
                          <div className="flex items-center justify-between gap-2">
                            {badgeLabel ? (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                                  isSelected
                                    ? "bg-[#1E3250] text-[#F5E6C8]"
                                    : diffVsPopular < 0
                                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                                    : "border border-[#E7DEC9] bg-[#FAF6EE] text-[#8F6327]"
                                }`}
                              >
                                {badgeLabel}
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                                {plan.code} tier
                              </span>
                            )}

                            <span
                              aria-hidden="true"
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                                isSelected
                                  ? "border-[#1E3250] bg-[#1E3250] text-white"
                                  : "border-slate-300 bg-white group-hover:border-[#B4833E]"
                              }`}
                            >
                              {isSelected && <Check className="h-3 w-3 stroke-[2.5]" />}
                            </span>
                          </div>

                          {/* Title */}
                          <h3 className="font-editorial mt-3 text-lg font-semibold leading-snug text-[#1E3250]">
                            {plan.name}
                          </h3>

                          {/* Price + Delta Pill */}
                          <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
                            <span
                              className={`text-2xl font-bold tracking-tight tabular-nums ${
                                planFlash.isApplied ? "text-[#C82342]" : "text-[#1E3250]"
                              }`}
                            >
                              {formatInr(planFlash.discountedPrice)}
                            </span>
                            {planFlash.isApplied && (
                              <span className="text-xs font-medium text-slate-400 line-through tabular-nums">
                                {formatInr(planFlash.originalPrice)}
                              </span>
                            )}
                            <span className="text-xs font-medium text-slate-500">
                              / adult
                            </span>
                            {planFlash.isApplied && (
                              <span className="ml-auto inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200">
                                <Zap className="h-2.5 w-2.5 fill-rose-600 text-rose-600" />
                                {planFlash.discountLabel}
                              </span>
                            )}
                          </div>

                          <div className="mt-1.5 min-h-[22px]">
                            {diffVsPopular !== 0 ? (
                              <span
                                className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                  diffVsPopular < 0
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                    : "border-[#E7DEC9] bg-[#FAF6EE] text-[#8F6327]"
                                }`}
                              >
                                {diffVsPopular < 0
                                  ? `−${formatInr(Math.abs(diffVsPopular))} vs Popular`
                                  : `+${formatInr(diffVsPopular)} vs Popular`}
                              </span>
                            ) : (
                              <span className="inline-block rounded-full border border-[#DCE3EC] bg-[#EEF2F7] px-2 py-0.5 text-[11px] font-semibold text-[#1E3250]">
                                Baseline Tier
                              </span>
                            )}
                          </div>

                          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                            {formatPlanCardSubtitle(plan)}
                          </p>

                          {/* Micro Comparison Snapshot inside Card */}
                          <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
                            <li className="flex items-center gap-1.5">
                              {plan.includesFlights ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              ) : (
                                <X className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                              )}
                              <span
                                className={
                                  plan.includesFlights
                                    ? "font-medium text-slate-700"
                                    : "text-slate-400"
                                }
                              >
                                {plan.includesFlights ? "Return Flights Included" : "Flights Not Included"}
                              </span>
                            </li>
                            {hotelPreview !== "—" && (
                              <li className="flex items-start gap-1.5">
                                <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B4833E]" />
                                <span className="line-clamp-1 font-medium text-slate-700">
                                  {hotelPreview}
                                </span>
                              </li>
                            )}
                            {mealsPreview !== "—" && (
                              <li className="flex items-start gap-1.5">
                                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B4833E]" />
                                <span className="line-clamp-1 text-slate-600">
                                  {mealsPreview}
                                </span>
                              </li>
                            )}
                          </ul>
                        </div>

                        <div className="mt-4 pt-2">
                          <span
                            className={`flex w-full items-center justify-center rounded-xl py-2 text-xs font-semibold tracking-wider uppercase transition ${
                              isSelected
                                ? "bg-[#1E3250] text-[#F5E6C8]"
                                : "border border-[#E7DEC9] bg-[#FAF9F6] text-[#8F6327] group-hover:border-[#B4833E] group-hover:bg-[#FAF6EE]"
                            }`}
                          >
                            {isSelected ? "Active Plan" : `Choose ${shortLabel}`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Aligned inline comparison grid (visible on desktop, toggled on mobile via Compare Plans) */}
                <div
                  id="plan-compare"
                  className={`mt-5 overflow-hidden rounded-2xl border border-[#E5DEC9] bg-white shadow-2xs ${
                    showCompareTable ? "block" : "hidden lg:block"
                  }`}
                >
                  {/* Desktop structured comparison table */}
                  <div className="hidden lg:block">
                    <div
                      className={`grid items-center border-b border-[#E7DEC9] bg-[#FAF8F3] ${desktopGridCols}`}
                    >
                      <div className="px-4 py-3 text-[11px] font-semibold tracking-[0.16em] text-[#8F6327] uppercase">
                        Plan Comparison
                      </div>
                      {plans.map((p) => {
                        const isSelected = p.code === activePlan?.code;
                        return (
                          <button
                            key={`col-head-${p.code}`}
                            type="button"
                            onClick={() => handleSelectPlan(p.code)}
                            className={`flex flex-col items-start border-l border-[#E7DEC9]/70 px-4 py-3 text-left transition ${
                              isSelected
                                ? "bg-[#FAF6EE]"
                                : "hover:bg-white/70"
                            }`}
                          >
                            <span className="text-xs font-semibold text-[#1E3250]">
                              {p.name}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-[#8F6327] tabular-nums">
                              {(() => {
                                const cf = applyFlashSaleDiscount(
                                  computePlanAdultPrice(p),
                                  activeFlashRule,
                                  pkg.slug,
                                  nowMs
                                );
                                return cf.isApplied ? (
                                  <>
                                    <span className="text-[#C82342]">
                                      {formatInr(cf.discountedPrice)}
                                    </span>
                                    <span className="font-normal text-slate-400 line-through">
                                      {formatInr(cf.originalPrice)}
                                    </span>
                                  </>
                                ) : (
                                  formatInr(cf.discountedPrice)
                                );
                              })()}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {compareFeatures.map((feature) => (
                      <div
                        key={feature}
                        className={`grid border-b border-slate-100 last:border-b-0 ${desktopGridCols}`}
                      >
                        <div className="flex items-center px-4 py-3 text-xs font-semibold text-[#1E3250]">
                          {feature}
                        </div>
                        {plans.map((p) => {
                          const val = getPlanCompareValue(p, feature);
                          const muted = /not included/i.test(val);
                          const includedOnly = /^included$/i.test(val.trim());
                          const isSelected = p.code === activePlan?.code;
                          return (
                            <div
                              key={`${feature}-${p.code}`}
                              className={`flex min-w-0 items-start gap-1.5 border-l border-slate-100 px-4 py-3 text-[13px] leading-snug ${
                                isSelected ? "bg-[#FAF7F2]/75" : "bg-white"
                              } ${
                                muted
                                  ? "text-slate-400"
                                  : isSelected
                                  ? "font-semibold text-[#1E3250]"
                                  : "text-slate-700"
                              }`}
                            >
                              {muted ? (
                                <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300" />
                              ) : includedOnly ? (
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              ) : (
                                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B4833E]" />
                              )}
                              <span>{val}</span>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>

                  {/* Mobile single-plan feature summary */}
                  {activePlan && (
                    <dl aria-label="Compare Plans" className="lg:hidden">
                      <div className="border-b border-[#E7DEC9] bg-[#FAF8F3] px-4 py-2.5 text-xs font-semibold text-[#1E3250]">
                        Included in {activePlan.name}
                      </div>
                      {compareFeatures.map((feature) => {
                        const val = getPlanCompareValue(activePlan, feature);
                        const muted = /not included/i.test(val);
                        return (
                          <div
                            key={feature}
                            className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-2.5 last:border-b-0"
                          >
                            <dt className="shrink-0 text-xs font-semibold text-[#1E3250]">
                              {feature}
                            </dt>
                            <dd
                              className={`min-w-0 text-right text-[13px] leading-[18px] ${
                                muted ? "text-slate-400" : "text-slate-700"
                              }`}
                            >
                              {val}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  )}
                </div>

                {/* Mobile Compare Plans toggle button */}
                <button
                  type="button"
                  aria-expanded={showCompareTable}
                  aria-controls="plan-compare"
                  onClick={() => setShowCompareTable((prev) => !prev)}
                  className="mt-3.5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#1E3250] bg-white text-xs font-semibold tracking-wider text-[#1E3250] uppercase shadow-2xs transition hover:bg-[#EEF2F7] lg:hidden"
                >
                  <span>{showCompareTable ? "Hide Plan Comparison" : "Compare Plans"}</span>
                  {showCompareTable ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                <p className="mt-2.5 text-xs font-medium text-slate-600">
                  2% TCS and 5% GST applicable, subject to change.
                </p>
              </section>
            );
          })()}
        </div>
      </section>

      {/* 3. Main 2-Column Content */}
      <div className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Left Column */}
          <div className="space-y-8 lg:col-span-8">
            {/* Flight Details (Reference-matched collapsible stacked Onward / Return card) */}
            {(onwardFlights.length > 0 || returnFlights.length > 0) && (() => {
              const nightsCount = detail.nights ?? Math.max(1, pkg.durationDays - 1);
              const onwardShortDate = formatFlightLegDate(activeDateObj?.date, 0);
              const returnShortDate = formatFlightLegDate(
                activeDateObj?.date,
                nightsCount
              );
              const airlineName =
                onwardFlights[0]?.airline ||
                returnFlights[0]?.airline ||
                "Confirmed Airline";
              const whyFlights = detail.whyFlights ?? [];

              return (
                <section id="flights" className="scroll-mt-24 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                  <button
                    type="button"
                    aria-expanded={flightsOpen}
                    onClick={() => setFlightsOpen((prev) => !prev)}
                    className="flex w-full items-center justify-between text-left"
                  >
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-slate-900 sm:text-lg">
                        Flight Details — {airlineName}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {cityOptions.length > 1
                          ? `Available from ${selectedCity?.cityLabel ?? pkg.flightInfo} and ${cityOptions.length - 1} more cities`
                          : pkg.flightInfo}
                      </p>
                    </div>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-slate-500 transition-transform duration-200 ${
                        flightsOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {flightsOpen && (
                    <div className="mt-5">
                      {/* Onward Block */}
                      {onwardFlights.length > 0 && (
                        <div>
                          <div className="mb-1.5 flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100">
                              <Plane className="h-4 w-4 text-emerald-600" />
                            </div>
                            <span className="text-[15px] font-semibold text-slate-900">
                              Onward
                            </span>
                          </div>

                          <div>
                            {effectiveTransferMode === "cab" && activeCab && (
                              <div className="flex items-center justify-between border-l-[3px] border-l-[#1E3250] bg-[#EEF2F7]/70 py-3.5 pr-4 pl-[18px]">
                                <div className="flex min-w-0 items-center gap-3">
                                  <div className="flex h-8 w-10 shrink-0 items-center justify-center rounded-md border border-[#DCE3EC] bg-white lg:h-9 lg:w-14">
                                    <Car className="h-4 w-4 text-[#1E3250]" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                                      <span>
                                        {activeCab.city} → {activeCab.hubAirport}
                                      </span>
                                      <span className="font-normal text-slate-500">
                                        · Connecting cab
                                      </span>
                                      <span className="rounded border border-[#E7DEC9] bg-[#FAF6EE] px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#8F6327] uppercase">
                                        Connecting Cab
                                      </span>
                                    </div>
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                      <span className="text-[11px] font-medium text-slate-500">
                                        Choose cab
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setCabVehicle("sedan")}
                                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                                          cabVehicle === "sedan"
                                            ? "border-[#1E3250] bg-[#1E3250] text-white"
                                            : "border-slate-200 bg-white text-slate-700 hover:border-[#B4833E]"
                                        }`}
                                      >
                                        Sedan · Fits 4 ·{" "}
                                        {formatInr(getCabUnitPrice(activeCab, "sedan"))}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setCabVehicle("xl")}
                                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                                          cabVehicle === "xl"
                                            ? "border-[#1E3250] bg-[#1E3250] text-white"
                                            : "border-slate-200 bg-white text-slate-700 hover:border-[#B4833E]"
                                        }`}
                                      >
                                        XL · Fits 6 ·{" "}
                                        {formatInr(getCabUnitPrice(activeCab, "xl"))}
                                      </button>
                                      {selectedCity?.pickup && (
                                        <button
                                          type="button"
                                          onClick={() => setTransferMode("flight")}
                                          className="ml-1 text-[11px] font-semibold text-[#8F6327] underline underline-offset-2 hover:text-[#1E3250]"
                                        >
                                          Switch to flight · +
                                          {formatInr(
                                            resolveFlightAddOn(
                                              selectedCity.pickup,
                                              activeDateObj?.date
                                            )
                                          )}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                {onwardShortDate && (
                                  <span className="ml-4 whitespace-nowrap text-sm font-bold text-slate-900">
                                    {onwardShortDate}
                                  </span>
                                )}
                              </div>
                            )}

                            {effectiveTransferMode === "flight" &&
                              selectedCity?.pickup && (
                                <div className="flex items-center justify-between border-l-[3px] border-l-[#1E3250] bg-[#EEF2F7]/70 py-3.5 pr-4 pl-[18px]">
                                  <div className="flex min-w-0 items-center gap-3">
                                    <div className="flex h-8 w-10 shrink-0 items-center justify-center rounded-md border border-[#DCE3EC] bg-white lg:h-9 lg:w-14">
                                      <Plane className="h-4 w-4 text-[#1E3250]" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                                        <span>
                                          {selectedCity.cityLabel} →{" "}
                                          {hubCityFallback}
                                        </span>
                                        <span className="font-normal text-slate-500">
                                          · {selectedCity.pickup.airline || ""}{" "}
                                          {selectedCity.pickup.onwardFlightNo || ""}
                                        </span>
                                        <span className="rounded border border-[#E7DEC9] bg-[#FAF6EE] px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#8F6327] uppercase">
                                          Connecting Flight
                                        </span>
                                      </div>
                                      {(selectedCity.pickup.onwardDep ||
                                        selectedCity.pickup.onwardArr) && (
                                        <div className="mt-1 text-[13px] text-slate-500">
                                          {selectedCity.pickup.onwardDep} →{" "}
                                          {selectedCity.pickup.onwardArr}
                                        </div>
                                      )}
                                      {selectedCity.cab && (
                                        <button
                                          type="button"
                                          onClick={() => setTransferMode("cab")}
                                          className="mt-1 text-[11px] font-semibold text-[#8F6327] underline underline-offset-2 hover:text-[#1E3250]"
                                        >
                                          Switch to cab ·{" "}
                                          {formatInr(
                                            getCabUnitPrice(
                                              selectedCity.cab,
                                              cabVehicle
                                            )
                                          )}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  {onwardShortDate && (
                                    <span className="ml-4 whitespace-nowrap text-sm font-bold text-slate-900">
                                      {onwardShortDate}
                                    </span>
                                  )}
                                </div>
                              )}

                            {onwardFlights.map((leg, idx) => {
                              const legDate = formatFlightLegDate(
                                activeDateObj?.date,
                                leg.legOffsetDays ?? 0
                              );
                              return (
                                <div
                                  key={`${leg.flightNo}-${idx}`}
                                  className="flex items-center justify-between border-l-[3px] border-l-transparent py-4 pr-4 pl-[18px]"
                                >
                                  <div className="flex min-w-0 items-center gap-3">
                                    <div className="flex h-8 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white lg:h-9 lg:w-14">
                                      {leg.airlineLogo ? (
                                        <Image
                                          src={leg.airlineLogo}
                                          alt={`${leg.airline} logo`}
                                          width={48}
                                          height={24}
                                          className="max-h-6 max-w-[34px] object-contain lg:max-h-7 lg:max-w-[48px]"
                                        />
                                      ) : (
                                        <span className="text-[11px] font-bold text-[#1E3250]">
                                          {leg.airlineCode ||
                                            leg.flightNo.split(" ")[0] ||
                                            "FLT"}
                                        </span>
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-sm font-semibold text-slate-900">
                                        {leg.fromLabel} → {leg.toLabel}
                                        <span className="ml-2 font-normal text-slate-500">
                                          · {leg.flightNo}
                                        </span>
                                      </div>
                                      <div className="mt-[5px] text-[13px] text-slate-500">
                                        {leg.depTime} {leg.depTz} → {leg.arrTime}{" "}
                                        {leg.arrTz}
                                      </div>
                                      {leg.note && (
                                        <div className="mt-1 text-[11px] font-medium text-[#8F6327]">
                                          {leg.note}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  {legDate && (
                                    <span className="ml-4 whitespace-nowrap text-sm font-bold text-slate-900">
                                      {legDate}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Return Block */}
                      {returnFlights.length > 0 && (
                        <div>
                          <div className="mt-6 mb-1.5 flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF2F7]">
                              <Plane className="h-4 w-4 rotate-180 text-[#1E3250]" />
                            </div>
                            <span className="text-[15px] font-semibold text-slate-900">
                              Return
                            </span>
                          </div>

                          <div>
                            {returnFlights.map((leg, idx) => {
                              const returnOffset =
                                (leg.legOffsetDays ?? 0) > 0
                                  ? leg.legOffsetDays!
                                  : nightsCount;
                              const legDate = formatFlightLegDate(
                                activeDateObj?.date,
                                returnOffset
                              );
                              return (
                                <div
                                  key={`${leg.flightNo}-${idx}`}
                                  className="flex items-center justify-between border-l-[3px] border-l-transparent py-4 pr-4 pl-[18px]"
                                >
                                  <div className="flex min-w-0 items-center gap-3">
                                    <div className="flex h-8 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white lg:h-9 lg:w-14">
                                      {leg.airlineLogo ? (
                                        <Image
                                          src={leg.airlineLogo}
                                          alt={`${leg.airline} logo`}
                                          width={48}
                                          height={24}
                                          className="max-h-6 max-w-[34px] object-contain lg:max-h-7 lg:max-w-[48px]"
                                        />
                                      ) : (
                                        <span className="text-[11px] font-bold text-[#1E3250]">
                                          {leg.airlineCode ||
                                            leg.flightNo.split(" ")[0] ||
                                            "FLT"}
                                        </span>
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-sm font-semibold text-slate-900">
                                        {leg.fromLabel} → {leg.toLabel}
                                        <span className="ml-2 font-normal text-slate-500">
                                          · {leg.flightNo}
                                        </span>
                                      </div>
                                      <div className="mt-[5px] text-[13px] text-slate-500">
                                        {leg.depTime} {leg.depTz} → {leg.arrTime}{" "}
                                        {leg.arrTz}
                                      </div>
                                      {leg.note && (
                                        <div className="mt-1 text-[11px] font-medium text-[#8F6327]">
                                          {leg.note}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  {legDate && (
                                    <span className="ml-4 whitespace-nowrap text-sm font-bold text-slate-900">
                                      {legDate}
                                    </span>
                                  )}
                                </div>
                              );
                            })}

                            {effectiveTransferMode === "cab" && activeCab && (
                              <div className="flex items-center justify-between border-l-[3px] border-l-[#1E3250] bg-[#EEF2F7]/70 py-3.5 pr-4 pl-[18px]">
                                <div className="flex min-w-0 items-center gap-3">
                                  <div className="flex h-8 w-10 shrink-0 items-center justify-center rounded-md border border-[#DCE3EC] bg-white lg:h-9 lg:w-14">
                                    <Car className="h-4 w-4 text-[#1E3250]" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                                      <span>
                                        {activeCab.hubAirport} → {activeCab.city}
                                      </span>
                                      <span className="font-normal text-slate-500">
                                        · Connecting cab
                                      </span>
                                      <span className="rounded border border-[#E7DEC9] bg-[#FAF6EE] px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#8F6327] uppercase">
                                        Connecting Cab
                                      </span>
                                    </div>
                                    <div className="mt-1 text-[12px] text-slate-500">
                                      {cabVehicle === "xl" ? "XL" : "Sedan"} drop
                                      included in roundtrip transfer
                                    </div>
                                  </div>
                                </div>
                                {returnShortDate && (
                                  <span className="ml-4 whitespace-nowrap text-sm font-bold text-slate-900">
                                    {returnShortDate}
                                  </span>
                                )}
                              </div>
                            )}

                            {effectiveTransferMode === "flight" &&
                              selectedCity?.pickup && (
                                <div className="flex items-center justify-between border-l-[3px] border-l-[#1E3250] bg-[#EEF2F7]/70 py-3.5 pr-4 pl-[18px]">
                                  <div className="flex min-w-0 items-center gap-3">
                                    <div className="flex h-8 w-10 shrink-0 items-center justify-center rounded-md border border-[#DCE3EC] bg-white lg:h-9 lg:w-14">
                                      <Plane className="h-4 w-4 text-[#1E3250]" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                                        <span>
                                          {hubCityFallback} →{" "}
                                          {selectedCity.cityLabel}
                                        </span>
                                        <span className="font-normal text-slate-500">
                                          · {selectedCity.pickup.airline || ""}{" "}
                                          {selectedCity.pickup.returnFlightNo || ""}
                                        </span>
                                        <span className="rounded border border-[#E7DEC9] bg-[#FAF6EE] px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#8F6327] uppercase">
                                          Connecting Flight
                                        </span>
                                      </div>
                                      {(selectedCity.pickup.returnDep ||
                                        selectedCity.pickup.returnArr) && (
                                        <div className="mt-1 text-[13px] text-slate-500">
                                          {selectedCity.pickup.returnDep} →{" "}
                                          {selectedCity.pickup.returnArr}
                                        </div>
                                      )}
                                      {selectedCity.pickup.note && (
                                        <div className="mt-1 text-[11px] font-medium text-[#8F6327]">
                                          {selectedCity.pickup.note}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  {returnShortDate && (
                                    <span className="ml-4 whitespace-nowrap text-sm font-bold text-slate-900">
                                      {returnShortDate}
                                    </span>
                                  )}
                                </div>
                              )}
                          </div>
                        </div>
                      )}

                      {/* Why these Flights? Footer Strip */}
                      {whyFlights.length > 0 && (
                        <>
                          <div className="mt-4 border-t border-slate-200" />
                          <div className="mt-4 flex w-full flex-col gap-2 rounded-xl border border-[#E7DEC9] bg-[#FAF6EE] px-3.5 py-2.5 lg:flex-row lg:flex-nowrap lg:items-center">
                            <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-slate-500">
                              Why these Flights?
                            </span>
                            <span
                              aria-hidden="true"
                              className="mx-3 hidden h-4 w-px shrink-0 bg-slate-200 lg:block"
                            />
                            <ul className="flex flex-wrap gap-x-4 gap-y-1.5 lg:flex-nowrap">
                              {whyFlights.map((wf) => (
                                <li
                                  key={wf.text}
                                  className="flex items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-slate-900"
                                >
                                  {wf.icon === "clock" ? (
                                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#8F6327]" />
                                  ) : wf.icon === "calendar-days" ? (
                                    <Calendar className="h-3.5 w-3.5 shrink-0 text-[#8F6327]" />
                                  ) : wf.icon === "sparkles" ? (
                                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#8F6327]" />
                                  ) : (
                                    <Plane className="h-3.5 w-3.5 shrink-0 -rotate-45 text-[#8F6327]" />
                                  )}
                                  <span>{wf.text}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </section>
              );
            })()}

            {/* Hotels & Meal Plan */}
            {activeHotels.length > 0 && (
              <section id="hotels" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="font-editorial text-2xl font-semibold text-[#1E3250]">
                  Hotels &amp; Meal Plan
                </h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {activeHotels.map((hotel, idx) => (
                    <div
                      key={`${hotel.name}-${idx}`}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                    >
                      <div className="relative aspect-[16/10] bg-slate-100">
                        <Image
                          src={hotel.image}
                          alt={`${hotel.name}, ${hotel.location}`}
                          fill
                          className="object-cover"
                          sizes="(max-width: 768px) 100vw, 40vw"
                        />
                        <div className="absolute top-2.5 left-2.5 flex gap-1.5">
                          <span className="rounded-md bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-slate-900 shadow-xs">
                            {hotel.location} · {hotel.nights}N
                          </span>
                        </div>
                      </div>
                      <div className="p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                            <Building2 className="h-3.5 w-3.5 text-[#8F6327]" />
                            {hotel.star} Star
                          </span>
                          <span className="text-[11px] font-semibold text-[#1E3250]">
                            {hotel.meal}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-bold text-slate-900">
                          {hotel.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {hotel.roomType}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Sightseeing */}
            {activeSightseeing.length > 0 ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="font-editorial text-2xl font-semibold text-[#1E3250]">
                  Sightseeing &amp; Experiences
                </h2>
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {activeSightseeing.map((rawItem, idx) => {
                    const text = toDisplayText(rawItem);
                    if (!text) return null;
                    return (
                      <div
                        key={`${text}-${idx}`}
                        className="flex items-start gap-2.5 rounded-xl border border-[#EAE5DC] bg-[#FAF9F6] p-3 text-xs text-slate-700"
                      >
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#B4833E]" />
                        <span>{text}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : planExcludesSightseeing ? (
              <section className="rounded-2xl border border-amber-200/80 bg-[#FFFDF8] p-6 shadow-xs">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-editorial text-2xl font-semibold text-[#1E3250]">
                      Sightseeing &amp; Experiences
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                      Sightseeing &amp; guided tours are{" "}
                      <span className="font-semibold text-amber-800">
                        not included
                      </span>{" "}
                      in <span className="font-semibold">{activePlan?.name || "this plan"}</span>{" "}
                      (Flights &amp; Hotels only).
                    </p>
                  </div>
                  {(() => {
                    const upgradePlan = plans.find((p) => p.sightseeing.length > 0);
                    if (!upgradePlan) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => setSelectedPlanCode(upgradePlan.code)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#1E3250] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#15243B]"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#E2B96F]" />
                        Switch to {upgradePlan.name} ({upgradePlan.sightseeing.length} tours)
                      </button>
                    );
                  })()}
                </div>
              </section>
            ) : null}

            {/* Market Price Comparison section hidden for now */}

            {/* Day-by-Day Itinerary */}
            {activeItinerary.length > 0 && (
              <section id="itinerary" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="font-editorial text-2xl font-semibold text-[#1E3250]">
                  Day-by-Day Itinerary
                </h2>
                <div className="mt-5 space-y-3">
                  {activeItinerary.map((dayItem) => {
                    const isOpen = openItineraryDays.includes(dayItem.day);
                    return (
                      <div
                        key={dayItem.day}
                        className="overflow-hidden rounded-xl border border-slate-200"
                      >
                        <button
                          type="button"
                          onClick={() => toggleDay(dayItem.day)}
                          className="flex w-full items-center justify-between gap-3 bg-[#FAF9F6] px-4 py-3.5 text-left transition hover:bg-[#FAF6EE]"
                        >
                          <div className="flex items-center gap-3">
                            <span className="rounded-full bg-[#1E3250] px-2.5 py-0.5 text-[11px] font-semibold text-[#F5E6C8]">
                              Day {dayItem.day}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              {dayItem.title}
                            </span>
                          </div>
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" />
                          ) : (
                            <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
                          )}
                        </button>

                        {isOpen && dayItem.activities.length > 0 && (
                          <ul className="space-y-2 bg-white px-5 py-4 text-sm leading-relaxed text-slate-600">
                            {dayItem.activities.map((act, idx) => (
                              <li key={idx} className="flex gap-2.5">
                                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B4833E]" />
                                <span>{toDisplayText(act)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Detailed Inclusions & Exclusions */}
            <section id="inclusions" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="font-editorial text-2xl font-semibold text-[#1E3250]">
                Detailed Inclusions &amp; Exclusions
              </h2>
              <div className="mt-5 grid gap-6 md:grid-cols-2">
                <div>
                  <h3 className="text-xs font-bold tracking-wider text-emerald-700 uppercase">
                    Inclusions
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-slate-700">
                    {activeInclusions.map((inc, idx) => (
                      <li key={`${toDisplayText(inc)}-${idx}`} className="flex gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{toDisplayText(inc)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {activeExclusions.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Exclusions
                    </h3>
                    <ul className="mt-3 space-y-2 text-sm text-slate-600">
                      {activeExclusions.map((exc, idx) => (
                        <li key={`${toDisplayText(exc)}-${idx}`} className="flex gap-2">
                          <X className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                          <span>{toDisplayText(exc)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>

            {/* Payment & Cancellation Policy */}
            {(() => {
              const policy = detail.paymentCancellation;
              const paymentTerms =
                policy?.paymentTerms && policy.paymentTerms.length > 0
                  ? policy.paymentTerms
                  : [
                      "30% at the time of booking",
                      "Remaining at D-25",
                    ];
              const cancellationPolicy =
                policy?.cancellationPolicy &&
                policy.cancellationPolicy.length > 0
                  ? policy.cancellationPolicy
                  : [
                      "15% chargeable - If cancelled 46+ days from travel",
                      "30% chargeable - If cancelled between 25-45 days from travel",
                      "100% chargeable - If cancelled within 25 days from travel",
                    ];
              const refundPolicy = policy?.refundPolicy ?? [];
              const termsConditions = detail.termsConditions ?? [];

              return (
                <>
                  {termsConditions.length > 0 && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                      <h2 className="font-editorial text-2xl font-semibold text-slate-900">
                        Terms &amp; Conditions
                      </h2>
                      <ul className="mt-4 space-y-1.5 text-sm text-slate-600">
                        {termsConditions.map((line) => (
                          <li key={line}>• {line}</li>
                        ))}
                      </ul>
                    </section>
                  )}

                  <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h2 className="font-editorial text-2xl font-semibold text-slate-900">
                      Payment &amp; Cancellation Policy
                    </h2>
                    <div
                      className={`mt-4 grid gap-6 text-sm text-slate-600 ${
                        refundPolicy.length > 0
                          ? "sm:grid-cols-3"
                          : "sm:grid-cols-2"
                      }`}
                    >
                      <div>
                        <h3 className="text-xs font-bold tracking-wider text-slate-900 uppercase">
                          Payment Policy
                        </h3>
                        <ul className="mt-2.5 space-y-1.5">
                          {paymentTerms.map((item) => (
                            <li key={item}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h3 className="text-xs font-bold tracking-wider text-slate-900 uppercase">
                          Cancellation Policy
                        </h3>
                        <ul className="mt-2.5 space-y-1.5">
                          {cancellationPolicy.map((item) => (
                            <li key={item}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                      {refundPolicy.length > 0 && (
                        <div>
                          <h3 className="text-xs font-bold tracking-wider text-slate-900 uppercase">
                            Refund Policy
                          </h3>
                          <ul className="mt-2.5 space-y-1.5">
                            {refundPolicy.map((item) => (
                              <li key={item}>• {item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </section>
                </>
              );
            })()}

            {/* Destination Expert */}
            <section
              id="specialist-card"
              className="flex flex-col items-start justify-between gap-5 rounded-2xl border border-[#E7DEC9] bg-gradient-to-br from-[#FAF7F2] via-white to-[#EEF2F7]/70 p-6 shadow-xs sm:flex-row sm:items-center"
            >
              <div>
                <span className="text-[11px] font-semibold tracking-[0.16em] text-[#8F6327] uppercase">
                  Speak to Our Specialist
                </span>
                <h3 className="font-editorial text-2xl font-semibold text-[#1E3250]">
                  Elegant Journeys Expert
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <a
                    href="mailto:sales@elegantjourneys.in"
                    className="inline-flex items-center gap-1 transition hover:text-[#1E3250]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#8F6327]" />
                    sales@elegantjourneys.in
                  </a>
                </div>
              </div>
              <Link
                href={inquireHref}
                className="shrink-0 rounded-full bg-[#1E3250] px-5 py-2.5 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-xs transition hover:bg-[#15243B]"
              >
                Request Callback
              </Link>
            </section>

            {/* Reviews */}
            {reviews.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="font-editorial text-2xl font-semibold text-[#1E3250]">
                  Verified Traveler Reviews
                </h2>
                <div className="mt-4 space-y-4">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-4"
                    >
                      <div className="flex gap-1">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star
                            key={idx}
                            className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                          />
                        ))}
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-slate-900">
                        &ldquo;{rev.title}&rdquo;
                      </p>
                      <p className="mt-1 text-xs text-slate-600">{rev.quote}</p>
                      <p className="mt-2 text-[11px] text-slate-500">
                        {rev.guestName} · {rev.guestLocation} ({rev.travelMonth})
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right Sticky Departure & Pricing Calculator */}
          <aside id="calculator" className="scroll-mt-24 lg:col-span-4">
            <div className="sticky top-24 space-y-5 rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-[0_14px_40px_-14px_rgba(30,50,80,0.14)]">
              <div>
                <span className="text-[11px] font-semibold tracking-[0.18em] text-[#8F6327] uppercase">
                  Choose Your Departure
                </span>
                <h2 className="font-editorial mt-1 text-2xl font-semibold text-[#1E3250]">
                  Dates &amp; Price Calculator
                </h2>
              </div>

              {/* Compact Plan Tabs inside Sidebar */}
              {plans.length > 0 && (
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
                  {plans.map((p) => {
                    const shortName = p.name.split(" ").pop() ?? p.name;
                    const active = p.code === activePlan?.code;
                    return (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => handleSelectPlan(p.code)}
                        className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                          active
                            ? "bg-[#1E3250] text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {shortName}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Departure City (Hub + Connecting Cabs & Flights) */}
              <div ref={cityMenuRef} className="relative">
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Departure City
                </label>
                <button
                  type="button"
                  role="combobox"
                  aria-expanded={cityMenuOpen}
                  aria-controls="departure-city-listbox"
                  onClick={() => setCityMenuOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#DCE3EC] bg-[#FAF9F6] px-3.5 py-2.5 text-left transition hover:border-[#B4833E] focus:border-[#1E3250] focus:bg-white focus:outline-none"
                >
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {selectedCity?.cityLabel}
                    </span>
                    <span className="block truncate text-[11px] font-medium text-[#8F6327]">
                      {selectedCity?.isDefault && cityOptions.length > 1
                        ? `Included · ${cityOptions.length - 1} more cities`
                        : selectedCity?.badge}
                    </span>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                      cityMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {cityMenuOpen && (
                  <div
                    id="departure-city-listbox"
                    role="listbox"
                    className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
                  >
                    {cityOptions.length > 5 && (
                      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
                        <Search className="h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={citySearch}
                          onChange={(e) => setCitySearch(e.target.value)}
                          placeholder="Search departure city..."
                          className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
                        />
                      </div>
                    )}
                    <div className="max-h-64 overflow-y-auto p-1">
                      {filteredCityOptions.length === 0 ? (
                        <p className="px-3 py-2 text-xs text-slate-400">
                          No matching city found.
                        </p>
                      ) : (
                        filteredCityOptions.map((opt) => {
                          const active = opt.key === selectedCity?.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              role="option"
                              aria-selected={active}
                              onClick={() => handleSelectCity(opt)}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                                active
                                  ? "bg-[#FAF6EE] font-semibold text-[#1E3250]"
                                  : "text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              <span className="truncate font-medium">
                                {opt.cityLabel}
                              </span>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  opt.badge === "Included"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-[#EEF2F7] text-[#1E3250]"
                                }`}
                              >
                                {opt.badge}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* Connecting Transfer Mode & Cab Vehicle Selector */}
                {selectedCity && !selectedCity.isDefault && (
                  <div className="mt-2.5 space-y-2 rounded-xl border border-[#DCE3EC] bg-[#EEF2F7]/70 p-3">
                    {selectedCity.pickup && selectedCity.cab && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setTransferMode("flight")}
                          className={`rounded-lg border px-2.5 py-2 text-left text-[11px] transition ${
                            effectiveTransferMode === "flight"
                              ? "border-[#1E3250] bg-white font-semibold text-[#1E3250] shadow-xs"
                              : "border-transparent bg-white/60 text-slate-600 hover:bg-white"
                          }`}
                        >
                          <span className="flex items-center gap-1">
                            <Plane className="h-3 w-3" />
                            Connecting flight
                          </span>
                          <span className="mt-0.5 block font-bold text-slate-900">
                            +
                            {formatInr(
                              resolveFlightAddOn(
                                selectedCity.pickup,
                                activeDateObj?.date
                              )
                            )}{" "}
                            /pax
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTransferMode("cab")}
                          className={`rounded-lg border px-2.5 py-2 text-left text-[11px] transition ${
                            effectiveTransferMode === "cab"
                              ? "border-[#1E3250] bg-white font-semibold text-[#1E3250] shadow-xs"
                              : "border-transparent bg-white/60 text-slate-600 hover:bg-white"
                          }`}
                        >
                          <span className="flex items-center gap-1">
                            <Car className="h-3 w-3" />
                            Connecting cab
                          </span>
                          <span className="mt-0.5 block font-bold text-slate-900">
                            {formatInr(
                              getCabUnitPrice(selectedCity.cab, cabVehicle)
                            )}{" "}
                            /cab
                          </span>
                        </button>
                      </div>
                    )}

                    {effectiveTransferMode === "flight" && selectedCity.pickup && (
                      <div className="text-[11px] text-slate-700">
                        <div className="flex items-center justify-between font-semibold text-slate-900">
                          <span className="inline-flex items-center gap-1">
                            <Plane className="h-3.5 w-3.5 text-[#1E3250]" />
                            Connecting flight
                          </span>
                          <span className="text-[#1E3250]">
                            +{formatInr(flightAddOn)} /pax
                          </span>
                        </div>
                        {selectedCity.pickup.note && (
                          <p className="mt-0.5 text-[10px] text-slate-500">
                            {selectedCity.pickup.note}
                          </p>
                        )}
                      </div>
                    )}

                    {effectiveTransferMode === "cab" && activeCab && (
                      <div className="space-y-1.5 text-[11px]">
                        <div className="flex items-center justify-between font-semibold text-slate-900">
                          <span className="inline-flex items-center gap-1">
                            <Car className="h-3.5 w-3.5 text-[#1E3250]" />
                            Connecting cab · {cabVehicle === "xl" ? "XL" : "Sedan"}
                          </span>
                          <span className="text-[#1E3250]">
                            {formatInr(cabUnitPrice)} per cab
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setCabVehicle("sedan")}
                            className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                              cabVehicle === "sedan"
                                ? "border-[#1E3250] bg-[#1E3250] text-white"
                                : "border-slate-200 bg-white text-slate-700 hover:border-[#B4833E]"
                            }`}
                          >
                            Sedan · Fits 4 · {formatInr(getCabUnitPrice(activeCab, "sedan"))}
                          </button>
                          <button
                            type="button"
                            onClick={() => setCabVehicle("xl")}
                            className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                              cabVehicle === "xl"
                                ? "border-[#1E3250] bg-[#1E3250] text-white"
                                : "border-slate-200 bg-white text-slate-700 hover:border-[#B4833E]"
                            }`}
                          >
                            XL · Fits 6 · {formatInr(getCabUnitPrice(activeCab, "xl"))}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Upcoming Departures Dates List */}
              {visibleDates.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    <span>
                      Upcoming Departures ({openDates.length})
                    </span>
                    <span>Per Adult</span>
                  </div>
                  <div
                    ref={datesScrollRef}
                    id="departure-dates-scroll"
                    className={`relative space-y-2 ${
                      visibleDates.length > 5
                        ? "max-h-[272px] overflow-y-auto overscroll-contain rounded-xl border border-[#EAE5DC] bg-[#FAF9F6]/60 p-2 pr-1.5"
                        : ""
                    }`}
                  >
                    {visibleDates.map((d) => {
                      const isSoldOut =
                        d.status === "closed" || d.seatsLeft <= 0;
                      const isPicked = d.date === activeDateObj?.date;
                      const dateSeatStatus = getSeatAvailabilityVisual(
                        d.seatsLeft,
                        Math.max(d.seatsLeft, d.totalSeats ?? 10)
                      );
                      const delta =
                        (activePlan &&
                          (activePlan.priceDeltaByDate[d.date]?.adult_2 ??
                            activePlan.defaultDelta)) ??
                        0;
                      const shownPrice =
                        Math.max(
                          1000,
                          (d.paxPricing?.adult_2 ?? d.pricePerPerson) + delta
                        ) +
                        (effectiveTransferMode === "flight"
                          ? resolveFlightAddOn(
                              selectedCity?.pickup ?? null,
                              d.date
                            )
                          : 0);

                      return (
                        <button
                          key={d.date}
                          type="button"
                          data-selected-date={isPicked ? "true" : undefined}
                          disabled={isSoldOut}
                          onClick={() => setSelectedDate(d.date)}
                          className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                            isSoldOut
                              ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 line-through"
                              : isPicked
                              ? "border-emerald-600 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-600"
                              : "border-slate-200 bg-white text-slate-800 hover:border-emerald-300"
                          }`}
                        >
                          <div>
                            <span
                              className={`flex items-center gap-1.5 font-semibold ${
                                isPicked ? "text-emerald-950" : ""
                              }`}
                            >
                              <Calendar
                                className={`h-3.5 w-3.5 ${
                                  isPicked ? "text-emerald-700" : "text-[#8F6327]"
                                }`}
                              />
                              {formatDateLabel(d.date)}
                            </span>
                            <span
                              className={`mt-0.5 block text-[11px] font-medium ${
                                isSoldOut ? "text-slate-400" : dateSeatStatus.textClass
                              }`}
                            >
                              {isSoldOut ? "Sold out" : dateSeatStatus.label}
                            </span>
                          </div>
                          <span
                            className={`font-bold tabular-nums ${
                              isPicked ? "text-emerald-900" : "text-[#1E3250]"
                            }`}
                          >
                            {isSoldOut ? (
                              "Sold Out"
                            ) : (
                              (() => {
                                const df = applyFlashSaleDiscount(
                                  shownPrice,
                                  activeFlashRule,
                                  pkg.slug,
                                  nowMs
                                );
                                return df.isApplied ? (
                                  <span className="inline-flex items-baseline gap-1.5">
                                    <span className="text-[#C82342]">
                                      {formatInr(df.discountedPrice)}
                                    </span>
                                    <span className="text-[11px] font-normal text-slate-400 line-through">
                                      {formatInr(df.originalPrice)}
                                    </span>
                                  </span>
                                ) : (
                                  formatInr(df.discountedPrice)
                                );
                              })()
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Travellers Counter */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <Users className="mr-1 inline h-3.5 w-3.5 text-[#8F6327]" />
                  Travellers
                </span>

                {[
                  {
                    label: "Adults",
                    sub: `Min ${minPax}`,
                    val: adults,
                    min: minPax,
                    set: (next: number) => {
                      setAdults(next);
                      if (isSoloPackage) {
                        setChildWb(0);
                        setChildWob(0);
                        setInfants(0);
                      }
                    },
                  },
                  ...(showChildInfantRows
                    ? [
                        {
                          label: "Child with bed",
                          sub: detail.childWbLabel || "Up to 9 yrs",
                          val: childWb,
                          min: 0,
                          set: setChildWb,
                        },
                        {
                          label: "Child no bed",
                          sub: detail.childWobLabel || "Up to 9 yrs",
                          val: childWob,
                          min: 0,
                          set: setChildWob,
                        },
                        {
                          label: "Infants",
                          sub: "Up to 2 yrs",
                          val: infants,
                          min: 0,
                          set: setInfants,
                        },
                      ]
                    : []),
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">
                        {row.label}
                      </span>
                      <span className="ml-1.5 text-[11px] text-slate-400">
                        ({row.sub})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => row.set(Math.max(row.min, row.val - 1))}
                        aria-label={`Decrease ${row.label}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center font-semibold text-slate-900">
                        {row.val}
                      </span>
                      <button
                        type="button"
                        onClick={() => row.set(row.val + 1)}
                        aria-label={`Increase ${row.label}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Optional Add-Ons */}
              {paidAddons.length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowAddonsDrawer((prev) => !prev)}
                    className="flex w-full items-center justify-between text-left"
                  >
                    <div>
                      <span className="block text-xs font-semibold text-slate-900">
                        Optional Add-ons ({paidAddons.length})
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {selectedAddons.length > 0
                          ? `${selectedAddons.length} selected (+${formatInr(addonsPerPerson)}/pax)`
                          : "Add sightseeing tickets, visa, or eSIM"}
                      </span>
                    </div>
                    <span className="rounded-full border border-[#E7DEC9] bg-[#FAF6EE] px-2.5 py-1 text-xs font-semibold text-[#8F6327]">
                      {showAddonsDrawer ? "Hide" : "Add"}
                    </span>
                  </button>

                  {showAddonsDrawer && (
                    <div className="mt-3 max-h-52 space-y-2 overflow-y-auto pr-1">
                      {paidAddons.map((addon) => {
                        const checked = selectedAddons.includes(addon.code);
                        return (
                          <label
                            key={addon.code}
                            className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                              checked
                                ? "border-[#1E3250] bg-[#FAF7F2]"
                                : "border-slate-200 bg-slate-50"
                            }`}
                          >
                            <span className="flex items-center gap-2 font-medium text-slate-800">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleAddon(addon.code)}
                                className="accent-[#1E3250]"
                              />
                              {addon.title}
                            </span>
                            <span className="shrink-0 font-semibold text-slate-900">
                              +{formatInr(addon.pricePerPerson)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Transfer Cost Breakdown (Connecting Cab / Connecting Flight) */}
              {(totalCabCost > 0 || totalFlightTransferCost > 0) && (
                <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                  {totalFlightTransferCost > 0 && selectedCity && (
                    <div className="flex items-center justify-between text-slate-700">
                      <span>Flight transfer ({selectedCity.cityLabel})</span>
                      <span className="font-semibold text-slate-900">
                        {formatInr(flightAddOn)} × {payingGuests} ={" "}
                        {formatInr(totalFlightTransferCost)}
                      </span>
                    </div>
                  )}
                  {totalCabCost > 0 && activeCab && (
                    <>
                      <div className="flex items-center justify-between text-slate-700">
                        <span>
                          Cab transfer ({activeCab.city} ·{" "}
                          {cabVehicle === "xl" ? "XL" : "Sedan"} × {numCabs})
                        </span>
                        <span className="font-semibold text-slate-900">
                          {formatInr(totalCabCost)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Number of cabs: {numCabs} · Pax: {payingGuests}
                      </p>
                    </>
                  )}
                </div>
              )}

              {/* Live Total & CTAs */}
              <div className="rounded-2xl border border-[#E7DEC9] bg-[#FAF6EE] p-4">
                {hasActiveFlash && (
                  <div className="mb-2 flex items-center justify-between rounded-lg bg-gradient-to-r from-rose-50 to-amber-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200/80">
                    <span className="inline-flex items-center gap-1">
                      <Zap className="h-3 w-3 animate-pulse fill-rose-600 text-rose-600" />
                      Flash Sale Applied ({flashAdultRes.discountLabel})
                    </span>
                    <span className="font-bold tabular-nums text-emerald-700">
                      Save {formatInr(flashTotalSavings)}
                    </span>
                  </div>
                )}
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    {activePlan ? `${activePlan.name} · ` : ""}
                    {adults} {adults === 1 ? "Adult" : "Adults"}
                    {childWb + childWob > 0
                      ? ` + ${childWb + childWob} Children`
                      : ""}
                    {infants > 0 ? ` + ${infants} Infant` : ""}
                  </span>
                  <div className="flex items-baseline gap-2">
                    {hasActiveFlash && (
                      <span className="text-sm font-medium text-slate-400 line-through tabular-nums">
                        {formatInr(originalTotalPackageCost)}
                      </span>
                    )}
                    <span
                      className={`font-editorial text-3xl font-semibold tabular-nums ${
                        hasActiveFlash ? "text-[#C82342]" : "text-[#1E3250]"
                      }`}
                    >
                      {formatInr(totalPackageCost)}
                    </span>
                  </div>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {formatInr(discountedAdultPrice + flightAddOn)} per adult ·{" "}
                  <strong className="font-bold text-slate-800">
                    Flights included
                  </strong>
                </p>
              </div>

              <p className="-mt-2.5 px-1 text-[11px] font-medium text-slate-600">
                {TAX_APPLICABLE_NOTE}
              </p>

              <div className="space-y-2.5">
                <Link
                  href={holdSeatsHref}
                  title="Hold seats for 24 hours at ₹1,000 per seat — adjusted when you book, non-refundable after 24 hours."
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#B4833E] px-6 py-3.5 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-sm transition hover:bg-[#96692C]"
                >
                  <Clock className="h-4 w-4" />
                  Hold Seats for ₹1,000
                </Link>
                {/* Enquire Now and Print / Save Quote buttons hidden for now */}
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <p className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#B4833E]" />
                  Cancellation Guarantee
                </p>
                <p className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#B4833E]" />
                  No last-minute price hikes · Transparent pricing
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
