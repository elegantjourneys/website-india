import Image from "next/image";
import Link from "next/link";
import {
  Building2,
  Calendar,
  MapPin,
  Plane,
  Users,
  Utensils,
  Zap,
} from "lucide-react";
import { applyFlashSaleDiscount } from "@/lib/flash-sale";
import type { PackageDTO } from "@/lib/queries";
import { getSeatAvailabilityVisual } from "@/lib/seat-availability";

export function JourneyCard({ pkg }: { pkg: PackageDTO }) {
  const badges = pkg.badges ?? [];
  const exCities = pkg.exCities ?? [];
  const seatsLeft = pkg.seatsLeft ?? 20;
  const seatsTotal = pkg.seatsTotal ?? 40;
  const seatStatus = getSeatAvailabilityVisual(seatsLeft, seatsTotal);
  const flashPrice = applyFlashSaleDiscount(
    pkg.pricePerGuest,
    pkg.flashSale,
    pkg.slug
  );

  const targetPlan = pkg.startingPlanCode || "combo";
  const detailHref = pkg.hasMultiplePlans
    ? `/journeys/${pkg.slug}?plan=${encodeURIComponent(targetPlan)}`
    : `/journeys/${pkg.slug}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition duration-300 hover:-translate-y-0.5 hover:border-[#1E3250]/35 hover:shadow-xl">
      {/* Top Image Banner */}
      <Link
        href={detailHref}
        className="relative aspect-[16/10] overflow-hidden bg-slate-100"
      >
        <Image
          src={pkg.heroImage}
          alt={pkg.title}
          fill
          className="object-cover transition duration-700 group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/65 via-transparent to-transparent" />

        {/* Top Badges */}
        {(badges.length > 0 || flashPrice.isApplied) && (
          <div className="absolute top-3 left-3 right-3 flex flex-wrap gap-1.5">
            {flashPrice.isApplied && (
              <span className="inline-flex animate-pulse items-center gap-1 rounded-md bg-gradient-to-r from-rose-600 to-amber-500 px-2.5 py-1 text-[10px] font-bold tracking-wide text-white shadow-sm">
                <Zap className="h-3 w-3 fill-current" />
                {pkg.flashSale?.badgeText || "FLASH SALE"} ·{" "}
                {flashPrice.discountLabel}
              </span>
            )}
            {badges.map((badge) => {
              const isMulti = badge.startsWith("Available in");
              return (
                <span
                  key={badge}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-semibold tracking-wide shadow-xs ${
                    isMulti
                      ? "bg-[#1E3250]/95 text-white"
                      : "bg-[#F5E6C8] text-[#1E3250]"
                  }`}
                >
                  {badge}
                </span>
              );
            })}
          </div>
        )}

        {/* Bottom Route Strip Over Image */}
        <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-[#111827] shadow-xs backdrop-blur-sm">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8F6327]" />
            <span className="line-clamp-1">
              {pkg.routeLabel || pkg.destination.name}
            </span>
          </span>
        </div>
      </Link>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-5">
        <Link href={detailHref}>
          <h3 className="font-editorial text-xl font-semibold leading-snug text-[#111827] transition group-hover:text-[#1E3250] sm:text-[22px]">
            {pkg.title}
          </h3>
        </Link>

        {/* Travel Window */}
        <div className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-[#8F6327]" />
          <span>{pkg.travelWindow || `${pkg.durationDays} Days`}</span>
        </div>

        {/* Flight & Connecting Cities */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-700">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Plane className="h-3.5 w-3.5 shrink-0 text-[#1E3250]" />
            <span>{pkg.flightInfo || exCities.join(" · ")}</span>
          </span>
          {pkg.moreCitiesCount > 0 && (
            <span className="rounded-full bg-[#EEF2F7] px-2 py-0.5 text-[10px] font-semibold text-[#1E3250]">
              +{pkg.moreCitiesCount} more cities
            </span>
          )}
        </div>

        {/* Hotel, Meals & Group / Sightseeing Pills */}
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-slate-700">
            <Building2 className="h-3 w-3 text-[#8F6327]" />
            {pkg.hotelTier}
          </span>
          {pkg.mealPlan && (
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-slate-700">
              <Utensils className="h-3 w-3 text-[#8F6327]" />
              {pkg.mealPlan}
            </span>
          )}
          {pkg.sightseeingTag && (
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-slate-700">
              <Users className="h-3 w-3 text-[#8F6327]" />
              {pkg.sightseeingTag}
            </span>
          )}
        </div>

        {/* Seat Availability & Dates */}
        <div className="mt-auto pt-4">
          {pkg.seatDates && (
            <p className="mb-1.5 text-[11px] font-medium text-slate-600">
              Seats available on{" "}
              <span className="font-semibold text-slate-900">
                {pkg.seatDates}
              </span>
            </p>
          )}
          <div className="flex items-center justify-between text-[11px]">
            <span className={`font-semibold ${seatStatus.textClass}`}>
              {seatStatus.label}
            </span>
            <span className="font-medium text-slate-500">
              {seatStatus.seatsTotal} total
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
            <div
              className={`h-full rounded-full transition-all ${seatStatus.barClass}`}
              style={{ width: `${seatStatus.barWidthPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Footer: Price & CTA */}
      <div className="flex items-end justify-between gap-3 border-t border-slate-100 bg-[#F8F9FC] px-5 py-4">
        <div className="min-w-0 tabular-nums">
          <span className="mb-1 block text-[11px] font-medium text-slate-500">
            {pkg.hasMultiplePlans ? (
              <>
                Starting from ·{" "}
                <span className="font-semibold text-[#1E3250]">
                  {pkg.planTier}
                </span>
              </>
            ) : (
              "Starting at"
            )}
          </span>

          {flashPrice.isApplied && (
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 line-through decoration-rose-500/80 decoration-2">
                ₹{flashPrice.originalPrice.toLocaleString("en-IN")}
              </span>
              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                Save ₹{flashPrice.discountAmount.toLocaleString("en-IN")}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-baseline gap-1.5">
            <span
              className={`font-editorial text-2xl font-bold leading-none ${
                flashPrice.isApplied ? "text-[#C82342]" : "text-[#111827]"
              }`}
            >
              ₹{flashPrice.discountedPrice.toLocaleString("en-IN")}
            </span>
            <span className="text-xs font-semibold text-[#1E3250]">
              per person
            </span>
          </div>
        </div>

        <Link
          href={detailHref}
          className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-semibold tracking-wider text-white uppercase shadow-xs transition ${
            pkg.hasMultiplePlans
              ? "bg-[#1E3250] hover:bg-[#15243B]"
              : "bg-[#B4833E] hover:bg-[#96692C]"
          }`}
        >
          {pkg.hasMultiplePlans ? "View Plans" : "View Details"}
        </Link>
      </div>
    </article>
  );
}
