"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Compass, Menu, Plane, X } from "lucide-react";
import { useState } from "react";

interface SubmenuItem {
  label: string;
  href: string;
}

interface MenuDestination {
  label: string;
  slug: string;
  submenus: SubmenuItem[];
}

const MENU_DESTINATIONS: MenuDestination[] = [
  {
    label: "Thailand",
    slug: "thailand",
    submenus: [
      {
        label: "All Thailand departures",
        href: "/?country=Thailand",
      },
      {
        label: "Ex-BOM",
        href: "/?country=Thailand&city=Ex-BOM",
      },
      {
        label: "Ex-DEL",
        href: "/?country=Thailand&city=Ex-DEL",
      },
    ],
  },
  {
    label: "Japan",
    slug: "japan",
    submenus: [
      {
        label: "All Japan departures",
        href: "/?country=Japan",
      },
      {
        label: "Ex-BLR",
        href: "/?country=Japan&city=Ex-BLR",
      },
      {
        label: "Ex-BOM",
        href: "/?country=Japan&city=Ex-BOM",
      },
      {
        label: "Ex-DEL",
        href: "/?country=Japan&city=Ex-DEL",
      },
    ],
  },
  {
    label: "Bali",
    slug: "bali",
    submenus: [
      {
        label: "All Bali departures",
        href: "/?country=Bali",
      },
      {
        label: "Ex-DEL",
        href: "/?country=Bali&city=Ex-DEL",
      },
    ],
  },
  {
    label: "Kerala",
    slug: "kerala-backwaters",
    submenus: [
      {
        label: "All Kerala departures",
        href: "/?country=Kerala",
      },
      {
        label: "Ex-DEL",
        href: "/?country=Kerala&city=Ex-DEL",
      },
    ],
  },
  {
    label: "Singapore",
    slug: "singapore",
    submenus: [
      {
        label: "All Singapore departures",
        href: "/?country=Singapore",
      },
      {
        label: "Ex-DEL",
        href: "/?country=Singapore&city=Ex-DEL",
      },
    ],
  },
  {
    label: "Sri Lanka",
    slug: "sri-lanka",
    submenus: [
      {
        label: "All Sri Lanka departures",
        href: "/?country=Sri%20Lanka",
      },
      {
        label: "Ex-DEL",
        href: "/?country=Sri%20Lanka&city=Ex-DEL",
      },
    ],
  },
];

const LOGO_URL = "/images/logo-ej.webp";

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white text-slate-900 shadow-xs">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Elegant Journeys Logo */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 focus:outline-none"
        >
          {!logoError ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={LOGO_URL}
              alt="Elegant Journeys"
              onError={() => setLogoError(true)}
              className="h-11 w-auto max-w-[190px] object-contain"
            />
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-blue-600">
                <Compass className="h-4 w-4" strokeWidth={1.7} />
              </div>
              <div className="leading-tight">
                <span className="font-editorial block text-lg font-semibold tracking-wide text-slate-900">
                  ELEGANT JOURNEYS
                </span>
                <span className="block text-[9px] tracking-[0.22em] text-blue-600 uppercase">
                  Curated Travel
                </span>
              </div>
            </div>
          )}
        </Link>

        {/* Center: Destination Menus + Submenus + All Departures */}
        <nav className="hidden items-center gap-1 lg:flex">
          {MENU_DESTINATIONS.map((dest) => {
            const isOpen = openDropdown === dest.slug;
            return (
              <div
                key={dest.slug}
                className="relative flex items-center"
                onMouseEnter={() => setOpenDropdown(dest.slug)}
                onMouseLeave={() => setOpenDropdown(null)}
              >
                <div
                  className={`inline-flex items-center rounded-lg transition ${
                    isOpen
                      ? "bg-[#EEF2F7] text-[#1E3250]"
                      : "text-slate-700 hover:bg-slate-50 hover:text-[#1E3250]"
                  }`}
                >
                  <Link
                    href={`/?country=${encodeURIComponent(dest.label)}`}
                    onClick={() => setOpenDropdown(null)}
                    className="py-2 pl-3 pr-1 text-sm font-medium tracking-wide"
                  >
                    {dest.label}
                  </Link>
                  <button
                    type="button"
                    aria-label={`${dest.label} submenu`}
                    aria-expanded={isOpen}
                    onClick={() =>
                      setOpenDropdown(isOpen ? null : dest.slug)
                    }
                    className="py-2 pr-2.5 pl-0.5"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                        isOpen ? "rotate-180 text-[#1E3250]" : ""
                      }`}
                    />
                  </button>
                </div>

                {isOpen && (
                  <div className="absolute top-full left-0 w-56 pt-2">
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                      {dest.submenus.map((item, idx) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setOpenDropdown(null)}
                          className={`block px-4 py-2 text-sm transition hover:bg-[#EEF2F7] hover:text-[#1E3250] ${
                            idx === 0
                              ? "border-b border-slate-100 font-semibold text-[#1E3250]"
                              : "font-medium text-slate-600"
                          }`}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          <Link
            href="/"
            className={`rounded-lg px-3 py-2 text-sm font-medium tracking-wide transition ${
              pathname === "/"
                ? "text-[#1E3250] underline decoration-[#B4833E] decoration-2 underline-offset-8"
                : "text-slate-700 hover:bg-slate-50 hover:text-[#1E3250]"
            }`}
          >
            All Departures
          </Link>
        </nav>

        {/* Right: Bespoke Escapes CTA */}
        <div className="hidden items-center gap-4 lg:flex">
          <Link
            href="/inquire"
            className="group flex items-center gap-2 rounded-full bg-[#1E3250] px-5 py-2.5 shadow-xs transition hover:bg-[#15243B]"
            title="Plan a Bespoke Escape"
          >
            <span className="text-xs font-semibold tracking-[0.1em] text-white uppercase">
              Bespoke Escapes
            </span>
            <span className="relative flex h-5 w-5 items-center justify-center text-[#E2B96F] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              <Plane className="h-4 w-4 -rotate-12" strokeWidth={2} />
            </span>
          </Link>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-800 lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          <div className="space-y-1">
            {MENU_DESTINATIONS.map((dest) => {
              const expanded = mobileExpanded === dest.slug;
              return (
                <div key={dest.slug} className="border-b border-slate-100 pb-1">
                  <button
                    type="button"
                    onClick={() =>
                      setMobileExpanded(expanded ? null : dest.slug)
                    }
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-900 hover:bg-slate-50"
                  >
                    <span>{dest.label}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#1E3250] transition-transform ${
                        expanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {expanded && (
                    <div className="mt-1 space-y-1 pl-4">
                      {dest.submenus.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className="block rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-[#1E3250]"
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-900 hover:bg-slate-50"
            >
              All Departures
            </Link>

            <Link
              href="/inquire"
              onClick={() => setMobileOpen(false)}
              className="mt-3 flex items-center justify-center gap-2 rounded-full bg-[#1E3250] px-5 py-2.5 text-sm font-semibold text-white"
            >
              <span>Bespoke Escapes</span>
              <Plane className="h-4 w-4 -rotate-12 text-[#E2B96F]" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
