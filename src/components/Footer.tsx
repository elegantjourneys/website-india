import Image from "next/image";
import Link from "next/link";
import {
  ChevronRight,
  Globe,
  Info,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { NewsletterForm } from "@/components/NewsletterForm";
import type { NavDestinationMenu } from "@/lib/queries";

const SHOW_EXTENDED_FOOTER_ITEMS = false;

export function Footer({ menus }: { menus: NavDestinationMenu[] }) {
  const gatewayPairs = menus.flatMap((dest) =>
    dest.submenus
      .filter((s) => s.cityCode)
      .map((s) => ({
        label: `${dest.label} (${s.label})`,
        href: s.href,
      }))
  );

  return (
    <footer className="border-t border-[#DED8CD] bg-[#F7F5F0] text-[#171411]">
      {/* Main Footer Section */}
      <div className="mx-auto max-w-7xl px-4 pt-11 pb-8 sm:px-6 lg:px-8">
        {/* Top Row: Two-Column Directory Cards */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Card 1: Destinations Directory (Dynamic from synced packages) */}
          <div className="rounded-lg border border-[#E6E0D5] bg-white p-5 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
            <div className="mb-3">
              <span className="block text-[11px] font-bold tracking-[0.18em] text-[#945D0B] uppercase">
                Explore Our Journeys
              </span>
              <h3 className="font-editorial mt-1 text-xl font-medium text-[#171411]">
                Curated Destinations
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {menus.map((dest) => (
                <Link
                  key={dest.slug}
                  href={`/?country=${encodeURIComponent(dest.label)}`}
                  className="group flex min-h-[28px] items-start gap-2 rounded px-2 py-1 text-[13px] font-medium text-[#221E19] transition hover:bg-[#F39820]/10 hover:text-[#B86B00]"
                >
                  <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#B86B00] transition group-hover:translate-x-0.5" />
                  <span>{dest.label} Holiday Packages</span>
                </Link>
              ))}
              <Link
                href="/"
                className="group flex min-h-[28px] items-start gap-2 rounded px-2 py-1 text-[13px] font-medium text-[#221E19] transition hover:bg-[#F39820]/10 hover:text-[#B86B00]"
              >
                <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#B86B00] transition group-hover:translate-x-0.5" />
                <span>All Group &amp; Solo Departures</span>
              </Link>
              <Link
                href="/destinations"
                className="group flex min-h-[28px] items-start gap-2 rounded px-2 py-1 text-[13px] font-medium text-[#221E19] transition hover:bg-[#F39820]/10 hover:text-[#B86B00]"
              >
                <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#B86B00] transition group-hover:translate-x-0.5" />
                <span>Regional Travel Atlas</span>
              </Link>
            </div>
          </div>

          {/* Card 2: Departure Gateways (Dynamic from synced cities) */}
          <div className="rounded-lg border border-[#E6E0D5] bg-white p-5 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
            <div className="mb-3">
              <span className="block text-[11px] font-bold tracking-[0.18em] text-[#945D0B] uppercase">
                Travel In Refined Comfort
              </span>
              <h3 className="font-editorial mt-1 text-xl font-medium text-[#171411]">
                Departure Gateways &amp; Offers
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {gatewayPairs.slice(0, 8).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex min-h-[28px] items-start gap-2 rounded px-2 py-1 text-[13px] font-medium text-[#221E19] transition hover:bg-[#F39820]/10 hover:text-[#B86B00]"
                >
                  <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#B86B00] transition group-hover:translate-x-0.5" />
                  <span>{item.label}</span>
                </Link>
              ))}
              <Link
                href="/inquire"
                className="group flex min-h-[28px] items-start gap-2 rounded px-2 py-1 text-[13px] font-medium text-[#221E19] transition hover:bg-[#F39820]/10 hover:text-[#B86B00]"
              >
                <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#B86B00] transition group-hover:translate-x-0.5" />
                <span>Tailor-Make a Private Tour</span>
              </Link>
              <Link
                href="/hold-seats"
                className="group flex min-h-[28px] items-start gap-2 rounded px-2 py-1 text-[13px] font-medium text-[#221E19] transition hover:bg-[#F39820]/10 hover:text-[#B86B00]"
              >
                <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#B86B00] transition group-hover:translate-x-0.5" />
                <span>Hold Confirmed Seats</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Hairline Divider */}
        <div className="my-7 h-px bg-[#DED8CD]" />

        {/* Navigation Columns + Speak to our team Card */}
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Information */}
          <div className="lg:col-span-3">
            {SHOW_EXTENDED_FOOTER_ITEMS && (
              <Link href="/" className="mb-4 inline-block focus:outline-none">
                <Image
                  src="/images/logo-ej.webp"
                  alt="Elegant Journeys — Our Expertise. Your Experience."
                  width={190}
                  height={42}
                  className="h-10 w-auto max-w-[190px] object-contain"
                />
              </Link>
            )}

            <h4 className="font-editorial relative mb-3 pb-1.5 text-[17px] font-semibold text-[#171411] after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-7 after:bg-[#B86B00] after:content-['']">
              Information
            </h4>
            <ul className="space-y-2 text-[13px] font-medium text-[#221E19]">
              <li>
                <Link
                  href="/about"
                  className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                >
                  About Us
                </Link>
              </li>
              <li>
                <Link
                  href="/journal"
                  className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                >
                  Editorial Journal
                </Link>
              </li>
              {SHOW_EXTENDED_FOOTER_ITEMS && (
                <li>
                  <Link
                    href="/inquire#tracker"
                    className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                  >
                    Concierge Dossier Tracker
                  </Link>
                </li>
              )}
              <li>
                <Link
                  href="/terms"
                  className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                >
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                >
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Destinations (Dynamic) */}
          <div className="lg:col-span-2">
            <h4 className="font-editorial relative mb-3 pb-1.5 text-[17px] font-semibold text-[#171411] after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-7 after:bg-[#B86B00] after:content-['']">
              Destinations
            </h4>
            <ul className="space-y-2 text-[13px] font-medium text-[#221E19]">
              {menus.map((dest) => (
                <li key={dest.slug}>
                  <Link
                    href={`/?country=${encodeURIComponent(dest.label)}`}
                    className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                  >
                    {dest.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/destinations"
                  className="inline-block font-semibold text-[#945D0B] transition hover:translate-x-1 hover:text-[#B86B00]"
                >
                  View Regional Atlas
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Enquiry & Plan + Seasonal Alerts */}
          <div className="lg:col-span-3">
            <h4 className="font-editorial relative mb-3 pb-1.5 text-[17px] font-semibold text-[#171411] after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-7 after:bg-[#B86B00] after:content-['']">
              Enquiry &amp; Plan
            </h4>
            <ul className="mb-6 space-y-2 text-[13px] font-medium text-[#221E19]">
              <li>
                <Link
                  href="/inquire"
                  className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                >
                  Tailor-Make a Tour
                </Link>
              </li>
              {SHOW_EXTENDED_FOOTER_ITEMS && (
                <li>
                  <Link
                    href="/inquire?service=flights"
                    className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                  >
                    Flight &amp; Seat Requests
                  </Link>
                </li>
              )}
              <li>
                <Link
                  href="/hold-seats"
                  className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                >
                  Hold Seats Online
                </Link>
              </li>
              {SHOW_EXTENDED_FOOTER_ITEMS && (
                <>
                  <li>
                    <Link
                      href="/sync"
                      className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                    >
                      Package Sync
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/admin"
                      className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                    >
                      Admin Portal
                    </Link>
                  </li>
                </>
              )}
            </ul>

            <h4 className="font-editorial relative mb-3 pb-1.5 text-[17px] font-semibold text-[#171411] after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-7 after:bg-[#B86B00] after:content-['']">
              Journal
            </h4>
            <ul className="space-y-2 text-[13px] font-medium text-[#221E19]">
              <li>
                <Link
                  href="/journal"
                  className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                >
                  Read All Articles
                </Link>
              </li>
              <li>
                <Link
                  href="/destinations"
                  className="inline-block transition hover:translate-x-1 hover:text-[#B86B00]"
                >
                  Travel Inspiration
                </Link>
              </li>
            </ul>

            {SHOW_EXTENDED_FOOTER_ITEMS && (
              <div className="mt-6">
                <h4 className="font-editorial relative mb-2.5 pb-1.5 text-[17px] font-semibold text-[#171411] after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-7 after:bg-[#B86B00] after:content-['']">
                  Seasonal Alerts
                </h4>
                <p className="mb-3 text-xs leading-relaxed text-[#524C43]">
                  Receive early-bird pricing, cherry blossom departures, and curated
                  offers.
                </p>
                <NewsletterForm />
              </div>
            )}
          </div>

          {/* Column 4: Speak to our team Card */}
          <div className="sm:col-span-2 lg:col-span-4">
            <div className="rounded-lg border border-[#E6E0D5] bg-white p-4 shadow-[0_4px_18px_rgba(0,0,0,0.03)] sm:p-5">
              <h4 className="font-editorial relative mb-1.5 pb-2 text-[19px] font-semibold text-[#171411] after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-7 after:bg-[#B86B00] after:content-['']">
                Speak to our team
              </h4>
              <p className="mb-3 text-[13px] text-[#524C43]">
                Direct lines to our luxury travel specialists
              </p>

              <div className="mb-2.5 space-y-1.5">
                <a
                  href="tel:+919811539696"
                  className="group flex items-center justify-between rounded-md border border-[#E6E0D5] bg-[#FAF8F4] px-3 py-2 transition hover:translate-x-0.5 hover:border-[#B86B00] hover:bg-white hover:shadow-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-5 w-7 items-center justify-center rounded-xs border border-[#DED8CD] bg-white text-[10px] font-bold tracking-wider text-[#945D0B]">
                      IN
                    </span>
                    <span className="text-xs font-bold tracking-wider text-[#524C43] uppercase">
                      India Desk
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#171411] tabular-nums transition group-hover:text-[#B86B00]">
                      +91 98115 39696
                    </span>
                    <Phone className="h-3.5 w-3.5 text-[#B86B00] opacity-60 transition group-hover:opacity-100" />
                  </div>
                </a>

                <div className="flex items-center justify-between rounded-md border border-[#E6E0D5] bg-[#FAF8F4] px-3 py-2 text-xs text-[#524C43]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#171411]">
                    <MapPin className="h-3.5 w-3.5 text-[#B86B00]" />
                    Offices
                  </span>
                  <span>New Delhi · Mumbai · Bengaluru</span>
                </div>
              </div>

              <div className="mb-3 flex items-center gap-1.5 text-[11.5px] font-medium text-[#6A6358]">
                <Info className="h-3.5 w-3.5 shrink-0 text-[#B86B00]" />
                <span>Guaranteed inventory · Zero last-minute price hikes</span>
              </div>

              <a
                href="mailto:sales@elegantjourneys.in"
                className="group mb-3.5 flex items-center gap-3 rounded-md border border-[#E6E0D5] bg-[#FAF8F4] px-3 py-2.5 transition hover:-translate-y-0.5 hover:border-[#F39820] hover:bg-white hover:shadow-xs"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F39820]/15 text-[#B86B00]">
                  <Mail className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold text-[#171411] transition group-hover:text-[#B86B00]">
                    sales@elegantjourneys.in
                  </span>
                  <span className="block text-[11px] text-[#6A6358]">
                    Dedicated assistance · Swift response
                  </span>
                </div>
              </a>

              <div className="flex items-center justify-between border-t border-[#E6E0D5] pt-3">
                <span className="text-[11px] font-bold tracking-[0.14em] text-[#524C43] uppercase">
                  Connect
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href="https://www.instagram.com/elegantjourneys/"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow Elegant Journeys on Instagram"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6E0D5] bg-white text-[#524C43] transition hover:border-[#B86B00] hover:text-[#B86B00]"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    >
                      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                    </svg>
                  </a>
                  <a
                    href="https://www.youtube.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow Elegant Journeys on YouTube"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6E0D5] bg-white text-[#524C43] transition hover:border-[#B86B00] hover:text-[#B86B00]"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    >
                      <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.19C2 8.91 2 12 2 12s0 3.09.42 4.81a2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95C22 15.09 22 12 22 12s0-3.09-.42-4.81ZM10 15.2V8.8L15.4 12 10 15.2Z" />
                    </svg>
                  </a>
                  <Link
                    href="/inquire"
                    aria-label="Contact Elegant Journeys Concierge"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6E0D5] bg-white text-[#524C43] transition hover:border-[#B86B00] hover:text-[#B86B00]"
                  >
                    <Globe className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Copyright & Security Strip */}
      <div className="border-t border-[#DED8CD] bg-[#EEEAE0] py-3.5 text-[12px] text-[#221E19]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:px-6 md:flex-row lg:px-8">
          <p>© {new Date().getFullYear()} Elegant Journeys. All rights reserved.</p>

          <div className="flex flex-wrap items-center justify-center gap-3 font-medium">
            <Link href="/privacy" className="transition hover:text-[#B86B00] hover:underline">
              Privacy Policy
            </Link>
            <span className="text-[#CEC5B5]">·</span>
            <Link href="/terms" className="transition hover:text-[#B86B00] hover:underline">
              Terms &amp; Conditions
            </Link>
            <span className="text-[#CEC5B5]">·</span>
            <Link href="/about" className="transition hover:text-[#B86B00] hover:underline">
              About Us
            </Link>
          </div>

          <div
            className="flex flex-wrap items-center justify-center gap-2"
            aria-label={
              SHOW_EXTENDED_FOOTER_ITEMS
                ? "Accepted payment methods"
                : "Site security guarantee"
            }
          >
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#524C43]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              100% Secure
            </span>
            {SHOW_EXTENDED_FOOTER_ITEMS && (
              <>
                <span className="rounded-xs border border-[#CEC5B5] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#221E19]">
                  Visa
                </span>
                <span className="rounded-xs border border-[#CEC5B5] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#221E19]">
                  Mastercard
                </span>
                <span className="rounded-xs border border-[#CEC5B5] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#221E19]">
                  UPI
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
