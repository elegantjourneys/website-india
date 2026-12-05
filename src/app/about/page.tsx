import Link from "next/link";
import { Award, CheckCircle2, Compass, ShieldCheck } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="bg-[#F8FAFC] pb-24">
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50 to-white py-14 text-slate-900 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <span className="text-[11px] font-semibold tracking-[0.22em] text-blue-600 uppercase">
            About Elegant Journeys
          </span>
          <h1 className="font-editorial mt-2 text-4xl font-semibold text-slate-900 sm:text-5xl">
            Curated Holidays Backed By Confirmed Inventory
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            We design stress-free international and Indian holidays with locked
            rates, verified airline departures from 33 Indian cities, and vetted
            3★, 4★, and 5★ properties.
          </p>
        </div>
      </section>

      <div className="mx-auto mt-10 max-w-5xl space-y-8 px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: "Price-Lock Guarantee",
              desc: "The price you see is the price you book—with zero hidden local surcharges.",
            },
            {
              icon: Compass,
              title: "33 Departure Gateways",
              desc: "Seamless connecting flights across Ex-DEL, Ex-BOM, Ex-BLR, and regional airports.",
            },
            {
              icon: Award,
              title: "Flexible Tiers & EMI",
              desc: "Choose from Combo, Saver, Popular, and Premium plans with easy monthly EMI options.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="font-editorial mt-4 text-2xl font-semibold text-slate-900">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8">
          <h2 className="font-editorial text-3xl font-semibold text-slate-900">
            Why Travelers Choose Us
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-blue-600" />
              Confirmed flights on Air India, IndiGo, Malaysia Airlines, Akasa Air &amp; VietJet.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-blue-600" />
              Dedicated small-group, private sightseeing, and solo-friendly departures.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-blue-600" />
              24/7 concierge assistance from inquiry to return arrival.
            </li>
          </ul>
          <div className="mt-6">
            <Link
              href="/journeys"
              className="inline-flex rounded-full bg-blue-600 px-6 py-3 text-xs font-semibold tracking-wider text-white uppercase hover:bg-blue-700"
            >
              Browse All Departures
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
