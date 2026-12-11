import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Compass,
  KeyRound,
  Lock,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import {
  getDestinations,
  getFeaturedReviews,
  getJournalArticles,
  getPackages,
} from "@/lib/queries";
import { getFlashSaleRule } from "@/lib/flash-sale-server";
import { AffiliationsSection } from "@/components/AffiliationsSection";
import { GuestChroniclesSlider } from "@/components/GuestChroniclesSlider";
import { TripFinderWorkbench } from "@/components/TripFinderWorkbench";
import { VideoTestimonialsSection } from "@/components/VideoTestimonialsSection";

export const dynamic = "force-dynamic";

const TRUST_PILLARS = [
  {
    icon: KeyRound,
    title: "Private Doors Opened",
    description:
      "After-hours museum curations, palace courtyard dinners, and personal introductions to heritage families and master artisans.",
  },
  {
    icon: ShieldCheck,
    title: "Vetted Sanctuary Portfolio",
    description:
      "Every lakefront palace, jungle tented camp, and teak houseboat is personally inspected every season for quiet comfort.",
  },
  {
    icon: Compass,
    title: "Dedicated Travel Architects",
    description:
      "Work one-on-one with a regional specialist from initial blueprint to your final airport tarmac farewell.",
  },
  {
    icon: Lock,
    title: "Transparent & Bonded Trust",
    description:
      "Clear itemised proposals, zero surprise fees, and full financial booking protection backed by 24/7 concierge care.",
  },
];

function resolveDestSlug(
  rawCountry: string | undefined,
  destinations: { slug: string; name: string }[]
): string {
  const value = rawCountry?.trim().toLowerCase();
  if (!value || value === "all") return "All";
  const exact = destinations.find(
    (d) =>
      d.slug.toLowerCase() === value ||
      d.name.toLowerCase() === value ||
      d.name.toLowerCase().includes(value) ||
      d.slug.toLowerCase().includes(value)
  );
  if (exact) return exact.slug;
  if (value.includes("kerala")) return "kerala-backwaters";
  if (value.includes("sri")) return "sri-lanka";
  if (value.includes("rajasthan") || value.includes("udaipur")) {
    return "udaipur-mewar";
  }
  return value;
}

function resolveCityCode(rawCity: string | undefined): string {
  const value = rawCity?.trim();
  if (!value || value.toLowerCase() === "all") return "All";
  const lower = value.toLowerCase();
  if (lower === "ex-blr" || lower === "blr" || lower === "bengaluru") {
    return "Ex-BLR";
  }
  if (lower === "ex-bom" || lower === "bom" || lower === "mumbai") {
    return "Ex-BOM";
  }
  if (lower === "ex-del" || lower === "del" || lower === "delhi") {
    return "Ex-DEL";
  }
  return value;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{
    country?: string;
    destination?: string;
    city?: string;
    exCity?: string;
  }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const [destResult, pkgResult, reviewResult, journalResult, flashSale] =
    await Promise.all([
      getDestinations(),
      getPackages(),
      getFeaturedReviews(),
      getJournalArticles(),
      getFlashSaleRule(),
    ]);

  const destinations = destResult.items;
  const packages = pkgResult.items;
  const reviews = reviewResult.items;
  const articles = journalResult.items.slice(0, 3);

  const activeDestinations = destinations.filter(
    (d) => (d.packageCount ?? 0) > 0
  );
  const displayDestinations =
    activeDestinations.length > 0 ? activeDestinations : destinations;

  const initialDestSlug = resolveDestSlug(
    resolvedParams.country ?? resolvedParams.destination,
    destinations
  );
  const initialCity = resolveCityCode(
    resolvedParams.city ?? resolvedParams.exCity
  );

  return (
    <div>
      {/* 1. Departure Cities Ticker, 4-Column Guarantee Bar, Trip Finder & Live Filter Grid */}
      <TripFinderWorkbench
        key={`${initialDestSlug}|${initialCity}`}
        destinations={destinations}
        packages={packages}
        flashSale={flashSale}
        initialDestSlug={initialDestSlug}
        initialCity={initialCity}
      />

      {/* 2. Destinations Portfolio */}
      <section className="border-y border-slate-200 bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <span className="text-[11px] font-semibold tracking-[0.22em] text-[#8F6327] uppercase">
                Iconic Regions
              </span>
              <h2 className="font-editorial mt-2 text-4xl font-semibold text-[#111827] sm:text-5xl">
                Destinations Worth Traveling Slowly For
              </h2>
            </div>
            <Link
              href="/destinations"
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-[#1E3250] uppercase transition hover:text-[#8F6327]"
            >
              Explore All Regions
              <ArrowRight className="h-4 w-4 text-[#8F6327]" />
            </Link>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {displayDestinations.map((dest) => (
              <Link
                key={dest.slug}
                href={`/?country=${encodeURIComponent(dest.name)}`}
                className="group relative flex min-h-[340px] flex-col justify-end overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 p-6 shadow-xs"
              >
                <Image
                  src={dest.heroImage}
                  alt={dest.name}
                  fill
                  className="object-cover transition duration-700 group-hover:scale-105"
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />

                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.14em] text-[#1E3250] uppercase">
                      <MapPin className="h-3 w-3 text-[#8F6327]" />
                      {dest.region}
                    </span>
                    <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-medium tracking-wider text-slate-800 uppercase">
                      Best: {dest.bestSeason}
                    </span>
                  </div>
                  <h3 className="font-editorial mt-2 text-3xl font-semibold text-white">
                    {dest.name}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-100">
                    {dest.tagline}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Warm Alabaster "Our Promise" Section */}
      <section className="bg-[#FAF7F2] py-20 text-slate-900 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <span className="text-[11px] font-semibold tracking-[0.22em] text-[#8F6327] uppercase">
                Our Travel Standard
              </span>
              <h2 className="font-editorial mt-3 text-4xl font-semibold leading-tight text-[#111827] sm:text-5xl">
                Simple, Transparent &amp; Thoughtfully Planned Journeys
              </h2>
              <p className="mt-5 text-sm leading-relaxed text-slate-600 sm:text-base">
                Great holidays feel effortless—confirmed flights, vetted hotels,
                upfront pricing, and dedicated specialists handling every detail
                before you depart.
              </p>

              <div className="mt-8 grid grid-cols-2 gap-6 border-t border-[#E6DEC8] pt-8">
                <div>
                  <p className="font-editorial text-4xl font-semibold text-[#1E3250]">
                    18+
                  </p>
                  <p className="mt-1 text-xs tracking-wider text-slate-600 uppercase">
                    Years Curating Holidays
                  </p>
                </div>
                <div>
                  <p className="font-editorial text-4xl font-semibold text-[#1E3250]">
                    99.4%
                  </p>
                  <p className="mt-1 text-xs tracking-wider text-slate-600 uppercase">
                    Guest Return &amp; Referral
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
              {TRUST_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="rounded-2xl border border-[#E7E2D8] bg-white p-6 shadow-xs transition hover:border-[#1E3250]/40 hover:shadow-md"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E7DEC9] bg-[#FAF6EE] text-[#8F6327]">
                      <Icon className="h-5 w-5" strokeWidth={1.7} />
                    </div>
                    <h3 className="font-editorial mt-4 text-2xl font-semibold text-[#111827]">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {pillar.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Official Accreditations & Memberships */}
      <AffiliationsSection />

      {/* 5. Luxury Cinema Video Testimonials (5 Featured Guest Films) */}
      <VideoTestimonialsSection />

      {/* 6. Guest Chronicles — Verified Indian Traveler Stories Slider */}
      <GuestChroniclesSlider reviews={reviews} />

      {/* 5. Editorial Journal Preview */}
      <section className="border-t border-slate-200 bg-[#F7F8FA] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="text-[11px] font-semibold tracking-[0.22em] text-[#8F6327] uppercase">
                The Editorial Journal
              </span>
              <h2 className="font-editorial mt-2 text-4xl font-semibold text-[#111827] sm:text-5xl">
                Dispatches &amp; Seasonal Intelligence
              </h2>
            </div>
            <Link
              href="/journal"
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-[#1E3250] uppercase transition hover:text-[#8F6327]"
            >
              Read All Articles
              <ArrowRight className="h-4 w-4 text-[#8F6327]" />
            </Link>
          </div>

          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {articles.map((article) => (
              <Link
                key={article.slug}
                href={`/journal#${article.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white transition hover:border-[#1E3250]/35 hover:shadow-lg"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                  <Image
                    src={article.coverImage}
                    alt={article.title}
                    fill
                    className="object-cover transition duration-700 group-hover:scale-105"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#8F6327] uppercase">
                    <span>{article.category}</span>
                    <span className="text-slate-400">{article.readTime}</span>
                  </div>
                  <h3 className="font-editorial mt-2 text-2xl font-semibold leading-snug text-[#111827] transition group-hover:text-[#1E3250]">
                    {article.title}
                  </h3>
                  <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-slate-600">
                    {article.excerpt}
                  </p>
                  <p className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    By{" "}
                    <span className="font-semibold text-slate-900">
                      {article.authorName}
                    </span>{" "}
                    · {article.authorRole}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Deep Heritage Navy Final Concierge CTA Band */}
      <section className="bg-[#F7F8FA] px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl overflow-hidden rounded-3xl bg-gradient-to-br from-[#13223A] via-[#1E3250] to-[#273F66] px-6 py-16 text-center text-white shadow-xl sm:px-12">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#E2B96F]/40 bg-white/10 text-[#E2B96F]">
            <Award className="h-6 w-6" strokeWidth={1.6} />
          </div>
          <h2 className="font-editorial mx-auto mt-5 max-w-3xl text-4xl font-semibold sm:text-5xl">
            Begin Your Custom Journey Blueprint
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Tell our specialists your preferred dates, pace, and inspirations.
            Receive an itemised proposal within 24 hours.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/inquire"
              className="rounded-full bg-[#B4833E] px-8 py-4 text-xs font-semibold tracking-[0.16em] text-white uppercase shadow-sm transition hover:bg-[#9E7031]"
            >
              Consult With Concierge
            </Link>
            <Link
              href="/"
              className="rounded-full border border-white/35 px-8 py-4 text-xs font-semibold tracking-[0.16em] text-white uppercase transition hover:bg-white/10"
            >
              Browse All Departures
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
