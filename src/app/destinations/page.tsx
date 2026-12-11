import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Calendar, MapPin } from "lucide-react";
import { getDestinations } from "@/lib/queries";
import { RichTextContent } from "@/components/RichTextContent";

export const dynamic = "force-dynamic";

export default async function DestinationsPage() {
  const { items: destinations } = await getDestinations();

  return (
    <div className="bg-[#F8FAFC] pb-24">
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50 to-white py-14 text-slate-900 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="text-[11px] font-semibold tracking-[0.22em] text-blue-600 uppercase">
            Regional Atlas
          </span>
          <h1 className="font-editorial mt-2 text-4xl font-semibold text-slate-900 sm:text-5xl">
            Iconic Sanctuaries &amp; Regions
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            From Thailand&apos;s island lagoons and Japan&apos;s cherry blossom
            cities to Sri Lanka&apos;s tea estates and Kerala&apos;s backwaters.
          </p>
        </div>
      </section>

      <div className="mx-auto mt-12 max-w-7xl space-y-10 px-4 sm:px-6 lg:px-8">
        {destinations.map((dest, index) => (
          <article
            key={dest.slug}
            className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:grid-cols-12"
          >
            <div
              className={`relative min-h-[280px] bg-[#0B1B34] lg:col-span-5 ${
                index % 2 === 1 ? "lg:order-2" : ""
              }`}
            >
              <Image
                src={dest.heroImage}
                alt={dest.name}
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 42vw"
              />
            </div>

            <div className="flex flex-col justify-between p-8 sm:p-10 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.16em] text-blue-600 uppercase">
                    <MapPin className="h-3.5 w-3.5" />
                    {dest.region}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
                    <Calendar className="h-3.5 w-3.5 text-blue-600" />
                    Optimal Season: {dest.bestSeason}
                  </span>
                </div>

                <h2 className="font-editorial mt-3 text-3xl font-semibold text-slate-900 sm:text-4xl">
                  {dest.name}
                </h2>
                <p className="mt-2 text-base font-medium text-blue-700">
                  {dest.tagline}
                </p>
                <RichTextContent
                  content={dest.description}
                  className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base"
                />
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-6">
                <Link
                  href={`/journeys?destination=${encodeURIComponent(dest.slug)}`}
                  className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-xs font-semibold tracking-[0.14em] text-white uppercase transition hover:bg-blue-700"
                >
                  View Curated Journeys
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href={`/inquire?destination=${encodeURIComponent(dest.slug)}`}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-6 py-3 text-xs font-semibold tracking-[0.14em] text-slate-800 uppercase transition hover:border-blue-400 hover:text-blue-700"
                >
                  Plan {dest.name.split("&")[0].trim()} Trip
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
