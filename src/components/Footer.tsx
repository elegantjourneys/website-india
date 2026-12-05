import Image from "next/image";
import Link from "next/link";
import { Mail, MapPin, ShieldCheck } from "lucide-react";
import { NewsletterForm } from "@/components/NewsletterForm";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white text-slate-600">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <Link href="/" className="inline-block focus:outline-none">
              <Image
                src="/images/logo-ej.webp"
                alt="Elegant Journeys — Our Expertise. Your Experience."
                width={220}
                height={48}
                className="h-12 w-auto max-w-[220px] object-contain"
              />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-600">
              Confirmed flights, vetted stays, and transparent pricing across
              Thailand, Japan, Bali, Kerala, Singapore, and Sri Lanka.
            </p>
            <div className="mt-5 flex items-center gap-2 text-xs font-semibold text-[#1E3250]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#B4833E]" />
              <span>Guaranteed Inventory · No Last-Minute Price Hikes</span>
            </div>
            <div className="mt-4 space-y-1.5 text-xs text-slate-500">
              <p className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#1E3250]" />
                New Delhi · Mumbai · Bengaluru
              </p>
              <p className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-[#1E3250]" />
                concierge@elegantjourneys.travel
              </p>
            </div>
          </div>

          {/* Reference Footer Menu Columns: Products, Community, Company */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-5">
            <div>
              <h3 className="text-sm font-semibold tracking-wide text-slate-900">
                Products
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-sm text-slate-600">
                <li>
                  <Link href="/" className="transition hover:text-[#1E3250]">
                    Packages
                  </Link>
                </li>
                <li>
                  <Link
                    href="/inquire?service=flights"
                    className="transition hover:text-[#1E3250]"
                  >
                    Flights
                  </Link>
                </li>
                <li>
                  <Link
                    href="/destinations"
                    className="transition hover:text-[#1E3250]"
                  >
                    Hotels
                  </Link>
                </li>
                <li>
                  <Link
                    href="/inquire#tracker"
                    className="transition hover:text-[#1E3250]"
                  >
                    Concierge Tracker
                  </Link>
                </li>
                <li>
                  <Link href="/sync" className="transition hover:text-[#1E3250]">
                    Package Sync
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold tracking-wide text-slate-900">
                Community
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-sm text-slate-600">
                <li>
                  <Link href="/journal" className="transition hover:text-[#1E3250]">
                    Blogs
                  </Link>
                </li>
                <li>
                  <Link
                    href="/destinations"
                    className="transition hover:text-[#1E3250]"
                  >
                    Destinations
                  </Link>
                </li>
                <li>
                  <Link href="/inquire" className="transition hover:text-[#1E3250]">
                    Plan a Trip
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold tracking-wide text-slate-900">
                Company
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-sm text-slate-600">
                <li>
                  <Link href="/about" className="transition hover:text-[#1E3250]">
                    About Us
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="transition hover:text-[#1E3250]">
                    Terms &amp; Conditions
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="transition hover:text-[#1E3250]">
                    Privacy &amp; Advertising Settings
                  </Link>
                </li>
                <li>
                  <Link href="/admin" className="transition hover:text-[#1E3250]">
                    Admin Portal
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Newsletter Column */}
          <div className="lg:col-span-3">
            <h3 className="text-sm font-semibold tracking-wide text-slate-900">
              Seasonal Alerts
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Receive early-bird pricing, cherry blossom departures, and curated
              offers.
            </p>
            <div className="mt-4">
              <NewsletterForm />
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-7 text-xs text-slate-500 sm:flex-row">
          <p>
            © {new Date().getFullYear()} Elegant Journeys — Bespoke Escapes. All
            rights reserved.
          </p>
          <p className="tracking-[0.14em] text-slate-400 uppercase">
            Next.js &amp; PostgreSQL
          </p>
        </div>
      </div>
    </footer>
  );
}
