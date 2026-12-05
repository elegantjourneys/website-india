"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  BarChart3,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Globe2,
  History,
  Image as ImageIcon,
  Inbox,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Package as PackageIcon,
  Plane,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  XCircle,
} from "lucide-react";
import type {
  AdminDestinationStat,
  AdminInquiryItem,
  AdminSubscriberItem,
} from "@/lib/admin-queries";
import type { PackageSyncSummary, SyncLogItem } from "@/lib/sync-queries";

type AdminTab = "overview" | "inquiries" | "packages" | "sync" | "audience";

function formatDuration(startedAt: string, finishedAt: string | null): string {
  if (!finishedAt) return "Running";
  const ms = new Date(finishedAt).getTime() - new Date(startedAt).getTime();
  if (Number.isNaN(ms) || ms < 0) return "—";
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;
}

const STATUS_BADGE_MAP: Record<string, string> = {
  NEW: "bg-blue-50 text-blue-700 border-blue-200",
  CONTACTED: "bg-amber-50 text-amber-700 border-amber-200",
  CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ARCHIVED: "bg-slate-100 text-slate-600 border-slate-200",
};

export function AdminDashboardClient({
  adminEmail,
  initialPackages,
  initialLogs,
  initialInquiries,
  destinations,
  subscribers,
  reviewsCount,
  journalCount,
}: {
  adminEmail: string;
  initialPackages: PackageSyncSummary[];
  initialLogs: SyncLogItem[];
  initialInquiries: AdminInquiryItem[];
  destinations: AdminDestinationStat[];
  subscribers: AdminSubscriberItem[];
  reviewsCount: number;
  journalCount: number;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [packages, setPackages] = useState(initialPackages);
  const [logs, setLogs] = useState(initialLogs);
  const [inquiries, setInquiries] = useState(initialInquiries);

  const [syncingTarget, setSyncingTarget] = useState<string | null>(null);
  const [updatingInquiryId, setUpdatingInquiryId] = useState<string | null>(
    null
  );
  const [loggingOut, setLoggingOut] = useState(false);

  const [pkgSearch, setPkgSearch] = useState("");
  const [pkgFilter, setPkgFilter] = useState<"ALL" | "MULTI" | "SINGLE">("ALL");
  const [inqFilter, setInqFilter] = useState<
    "ALL" | "SEAT_HOLD" | "INQUIRY" | "NEW" | "CONFIRMED"
  >("ALL");
  const [inqSearch, setInqSearch] = useState("");
  const [logScopeFilter, setLogScopeFilter] = useState<
    "ALL_LOGS" | "ALL" | "PACKAGE"
  >("ALL_LOGS");

  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
      router.push("/admin/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  async function refreshSyncData() {
    const res = await fetch("/api/sync");
    if (res.ok) {
      const data = await res.json();
      setPackages(data.packages ?? []);
      setLogs(data.logs ?? []);
    }
  }

  async function handleTriggerSync(packageSlug?: string) {
    const target = packageSlug ?? "__ALL__";
    setSyncingTarget(target);
    setToast(null);
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: packageSlug ? JSON.stringify({ packageSlug }) : undefined,
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({
          type: "error",
          text: data.error ?? "Sync request failed.",
        });
      } else {
        setToast({
          type: "success",
          text: data.result?.message ?? "Sync completed.",
        });
      }
      await refreshSyncData();
    } catch {
      setToast({
        type: "error",
        text: "Network error triggering sync.",
      });
    } finally {
      setSyncingTarget(null);
    }
  }

  async function handleInquiryStatusChange(
    id: string,
    nextStatus: "NEW" | "CONTACTED" | "CONFIRMED" | "ARCHIVED"
  ) {
    setUpdatingInquiryId(id);
    setToast(null);
    try {
      const res = await fetch(`/api/admin/inquiries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({
          type: "error",
          text: data.error ?? "Could not update status.",
        });
        return;
      }
      setInquiries((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: nextStatus } : item
        )
      );
      setToast({
        type: "success",
        text: `Updated request status to ${nextStatus}.`,
      });
    } catch {
      setToast({
        type: "error",
        text: "Network error updating inquiry status.",
      });
    } finally {
      setUpdatingInquiryId(null);
    }
  }

  const totalOpenDates = packages.reduce((s, p) => s + p.openDatesCount, 0);
  const multiPlanCount = packages.filter((p) => p.plansCount > 1).length;
  const seatHoldCount = inquiries.filter((i) =>
    /seat hold/i.test(i.budgetTier + " " + (i.travelStyle ?? ""))
  ).length;
  const newLeadCount = inquiries.filter((i) => i.status === "NEW").length;
  const maxDestPkgs = Math.max(
    1,
    ...destinations.map((d) => d.packageCount)
  );

  const navItems: {
    key: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number | string;
  }[] = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    {
      key: "inquiries",
      label: "Seat Holds & Leads",
      icon: Inbox,
      badge: inquiries.length,
    },
    {
      key: "packages",
      label: "Packages & Plans",
      icon: PackageIcon,
      badge: packages.length,
    },
    {
      key: "sync",
      label: "Sync History",
      icon: History,
      badge: logs.length,
    },
    {
      key: "audience",
      label: "Destinations & Content",
      icon: Globe2,
      badge: destinations.length,
    },
  ];

  const filteredPackages = packages.filter((p) => {
    if (pkgFilter === "MULTI" && p.plansCount <= 1) return false;
    if (pkgFilter === "SINGLE" && p.plansCount > 1) return false;
    const q = pkgSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.destinationName.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q)
    );
  });

  const filteredInquiries = inquiries.filter((inq) => {
    const isHold = /seat hold/i.test(
      inq.budgetTier + " " + (inq.travelStyle ?? "")
    );
    if (inqFilter === "SEAT_HOLD" && !isHold) return false;
    if (inqFilter === "INQUIRY" && isHold) return false;
    if (inqFilter === "NEW" && inq.status !== "NEW") return false;
    if (inqFilter === "CONFIRMED" && inq.status !== "CONFIRMED") return false;
    const q = inqSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      inq.fullName.toLowerCase().includes(q) ||
      inq.email.toLowerCase().includes(q) ||
      inq.referenceCode.toLowerCase().includes(q) ||
      (inq.packageTitle ?? "").toLowerCase().includes(q) ||
      (inq.notes ?? "").toLowerCase().includes(q)
    );
  });

  const filteredLogs = logs.filter((l) => {
    if (logScopeFilter === "ALL_LOGS") return true;
    return l.syncScope === logScopeFilter;
  });

  return (
    <div className="flex min-h-screen bg-[#F4F6FA] text-slate-900">
      {/* Dark Left Sidebar (Desktop + Slide-over Mobile) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col justify-between bg-[#0B1120] text-slate-200 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col p-5">
          {/* Logo inside crisp white surface badge */}
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              className="inline-flex items-center rounded-xl bg-white px-3.5 py-2 shadow-sm"
            >
              <Image
                src="/images/logo-ej.webp"
                alt="Elegant Journeys"
                width={150}
                height={34}
                className="h-8 w-auto object-contain"
              />
            </Link>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close sidebar"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-[11px]">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className="font-medium text-slate-300">
              Admin Workspace Active
            </span>
          </div>

          {/* Navigation Menu */}
          <nav aria-label="Admin navigation" className="mt-6 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.key);
                    setMobileNavOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                    active
                      ? "bg-blue-600 text-white shadow-sm shadow-blue-900/40"
                      : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Quick Links */}
          <div className="mt-8 border-t border-slate-800 pt-5">
            <span className="px-2 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              Shortcuts
            </span>
            <div className="mt-2 space-y-1 text-xs">
              <Link
                href="/"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-slate-300 transition hover:bg-slate-800/80 hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <Compass className="h-3.5 w-3.5 text-blue-400" />
                  Public Storefront
                </span>
                <ExternalLink className="h-3 w-3 text-slate-500" />
              </Link>
              <Link
                href="/sync"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-slate-300 transition hover:bg-slate-800/80 hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <RefreshCw className="h-3.5 w-3.5 text-blue-400" />
                  Dedicated Sync Page
                </span>
                <ExternalLink className="h-3 w-3 text-slate-500" />
              </Link>
              <Link
                href="/hold-seats"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-slate-300 transition hover:bg-slate-800/80 hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <CalendarCheck className="h-3.5 w-3.5 text-blue-400" />
                  48h Hold Form
                </span>
                <ExternalLink className="h-3 w-3 text-slate-500" />
              </Link>
            </div>
          </div>
        </div>

        {/* Sidebar Footer: Account & Logout */}
        <div className="border-t border-slate-800 bg-[#080D1A] p-4">
          <div className="flex items-center gap-3 rounded-xl bg-slate-900/80 px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600/20 text-xs font-bold text-blue-300">
              EJ
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">
                Concierge Admin
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {adminEmail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-rose-500/60 hover:bg-rose-950/40 hover:text-rose-200 disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" />
            {loggingOut ? "Signing out..." : "Sign Out"}
          </button>
        </div>
      </aside>

      {/* Main Light Dashboard Surface */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top White Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3.5 shadow-2xs sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <span className="text-[10px] font-semibold tracking-[0.2em] text-blue-600 uppercase">
                Elegant Journeys Console
              </span>
              <h1 className="font-editorial text-2xl font-semibold text-slate-900">
                {navItems.find((n) => n.key === activeTab)?.label ?? "Overview"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleTriggerSync()}
              disabled={syncingTarget !== null}
              className="inline-flex items-center gap-2 rounded-full bg-[#0B1120] px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {syncingTarget === "__ALL__" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Sync Catalog
                </>
              )}
            </button>
            <Link
              href="/"
              className="hidden rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 sm:inline-flex"
            >
              View Website
            </Link>
          </div>
        </header>

        <div className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-8">
          {toast && (
            <div
              className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium shadow-xs ${
                toast.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              <span className="flex items-center gap-2">
                {toast.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
                {toast.text}
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Dark Executive Summary Card inside Light Surface */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B1120] via-[#131F3A] to-[#1E293B] p-6 text-white shadow-lg sm:p-8">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 right-10 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl"
                />
                <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/15 px-3 py-1 text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
                      <Sparkles className="h-3 w-3" />
                      Live Catalog Telemetry
                    </span>
                    <h2 className="font-editorial mt-3 text-3xl font-semibold text-white sm:text-4xl">
                      {packages.length} Packages · {totalOpenDates} Open
                      Departures
                    </h2>
                    <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
                      {multiPlanCount} multi-plan packages (Combo / Saver /
                      Popular / Premium) and {packages.length - multiPlanCount}{" "}
                      fixed packages synced locally with hotel photography,
                      connecting cab/flight matrices, and airline logos.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab("inquiries")}
                      className="rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-700"
                    >
                      Review Leads ({inquiries.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("packages")}
                      className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500"
                    >
                      Manage Packages
                    </button>
                  </div>
                </div>
              </div>

              {/* 4 Mixed Dark/Light KPI Metric Cards */}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: "Synced Packages",
                    value: packages.length,
                    sub: `${multiPlanCount} multi-plan departures`,
                    icon: PackageIcon,
                    cardClass:
                      "border-blue-200/80 bg-gradient-to-br from-blue-50 via-sky-50/70 to-indigo-100/70 text-slate-900",
                    labelClass: "text-blue-900/75",
                    subClass: "text-blue-800/70",
                    iconClass: "bg-blue-600 text-white shadow-xs",
                  },
                  {
                    label: "Seat Holds & Inquiries",
                    value: inquiries.length,
                    sub: `${seatHoldCount} 48h holds · ${newLeadCount} new`,
                    icon: CalendarCheck,
                    cardClass:
                      "border-slate-800 bg-gradient-to-br from-[#0F172A] via-[#132238] to-[#0E2F3D] text-white",
                    labelClass: "text-slate-300",
                    subClass: "text-emerald-300",
                    iconClass: "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30",
                  },
                  {
                    label: "Sync Executions",
                    value: logs.length,
                    sub: logs[0]
                      ? `Last: ${new Date(logs[0].startedAt).toLocaleDateString()}`
                      : "No runs yet",
                    icon: Activity,
                    cardClass:
                      "border-indigo-200/80 bg-gradient-to-br from-indigo-50 via-violet-50/60 to-purple-100/60 text-slate-900",
                    labelClass: "text-indigo-900/75",
                    subClass: "text-indigo-800/70",
                    iconClass: "bg-indigo-600 text-white shadow-xs",
                  },
                  {
                    label: "Audience & Content",
                    value: subscribers.length,
                    sub: `${reviewsCount} reviews · ${journalCount} stories`,
                    icon: Users,
                    cardClass:
                      "border-amber-200/80 bg-gradient-to-br from-amber-50 via-orange-50/60 to-yellow-100/60 text-slate-900",
                    labelClass: "text-amber-900/80",
                    subClass: "text-amber-800/75",
                    iconClass: "bg-amber-600 text-white shadow-xs",
                  },
                ].map((kpi) => {
                  const Icon = kpi.icon;
                  return (
                    <div
                      key={kpi.label}
                      className={`rounded-2xl border p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${kpi.cardClass}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-semibold ${kpi.labelClass}`}>
                          {kpi.label}
                        </span>
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-xl ${kpi.iconClass}`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                      </div>
                      <p className="font-editorial mt-2 text-4xl font-semibold">
                        {kpi.value}
                      </p>
                      <p className={`mt-1 text-xs ${kpi.subClass}`}>{kpi.sub}</p>
                    </div>
                  );
                })}
              </div>

              {/* Dark/Light Split Analytics Row */}
              <div className="grid gap-6 lg:grid-cols-12">
                {/* Dark Card: Destination Portfolio Distribution */}
                <div className="rounded-3xl bg-[#0B1120] p-6 text-slate-100 shadow-md lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-semibold tracking-wider text-blue-400 uppercase">
                        Portfolio Spread
                      </span>
                      <h3 className="font-editorial mt-1 text-2xl font-semibold text-white">
                        Packages by Destination
                      </h3>
                    </div>
                    <BarChart3 className="h-5 w-5 text-blue-400" />
                  </div>

                  <div className="mt-6 space-y-4">
                    {destinations.map((dest) => {
                      const pct = Math.round(
                        (dest.packageCount / maxDestPkgs) * 100
                      );
                      return (
                        <div key={dest.id}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-white">
                              {dest.name}
                            </span>
                            <span className="text-slate-400">
                              {dest.packageCount} pkg
                              {dest.packageCount === 1 ? "" : "s"} · From ₹
                              {dest.startingPrice.toLocaleString("en-IN")}
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-400"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Tinted Light Card: Recent Seat Holds & Leads */}
                <div className="rounded-3xl border border-blue-200/70 bg-gradient-to-br from-slate-50 via-white to-blue-50/80 p-6 shadow-sm lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-semibold tracking-wider text-blue-600 uppercase">
                        Recent Activity
                      </span>
                      <h3 className="font-editorial mt-1 text-2xl font-semibold text-slate-900">
                        Latest Seat Holds &amp; Inquiries
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("inquiries")}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      View all →
                    </button>
                  </div>

                  {inquiries.length === 0 ? (
                    <div className="mt-8 rounded-2xl border border-dashed border-blue-200 bg-blue-50/60 p-8 text-center text-sm text-slate-600">
                      No concierge inquiries or 48h seat holds submitted yet.
                      Requests from <code className="font-mono">/inquire</code>{" "}
                      or <code className="font-mono">/hold-seats</code> appear
                      here live.
                    </div>
                  ) : (
                    <div className="mt-4 space-y-2.5">
                      {inquiries.slice(0, 5).map((inq) => (
                        <div
                          key={inq.id}
                          className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/90 p-3.5 shadow-2xs sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-slate-900">
                                {inq.referenceCode}
                              </span>
                              <span className="text-sm font-semibold text-slate-800">
                                {inq.fullName}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                  STATUS_BADGE_MAP[inq.status] ??
                                  STATUS_BADGE_MAP.NEW
                                }`}
                              >
                                {inq.status}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {inq.packageTitle || inq.destinationSlug || "Custom"} ·{" "}
                              {inq.guestsCount} guest(s) · {inq.budgetTier}
                            </p>
                          </div>
                          <span className="shrink-0 text-[11px] text-slate-400">
                            {new Date(inq.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SEAT HOLDS & INQUIRIES */}
          {activeTab === "inquiries" && (
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-br from-slate-50 via-white to-blue-50/50 shadow-sm">
              <div className="flex flex-col justify-between gap-4 bg-gradient-to-r from-[#0B1120] to-[#162340] p-6 text-white lg:flex-row lg:items-center">
                <div>
                  <h2 className="font-editorial text-2xl font-semibold text-white">
                    Seat Holds &amp; Concierge Inquiries ({inquiries.length})
                  </h2>
                  <p className="text-xs text-slate-300">
                    Update booking status as payments and reservations are
                    confirmed.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={inqSearch}
                      onChange={(e) => setInqSearch(e.target.value)}
                      placeholder="Search name, email, ref..."
                      className="w-52 rounded-full border border-slate-700 bg-slate-900/80 py-1.5 pr-3.5 pl-8 text-xs text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1 rounded-full bg-slate-900/80 p-1 text-[11px] font-semibold">
                    {[
                      { key: "ALL", label: "All" },
                      { key: "SEAT_HOLD", label: "48h Holds" },
                      { key: "INQUIRY", label: "Inquiries" },
                      { key: "NEW", label: "New" },
                      { key: "CONFIRMED", label: "Confirmed" },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() =>
                          setInqFilter(
                            tab.key as
                              | "ALL"
                              | "SEAT_HOLD"
                              | "INQUIRY"
                              | "NEW"
                              | "CONFIRMED"
                          )
                        }
                        className={`rounded-full px-3 py-1 transition ${
                          inqFilter === tab.key
                            ? "bg-blue-600 text-white shadow-xs"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredInquiries.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No matching inquiries or seat holds found.
                </div>
              ) : (
                <div className="space-y-3 p-5">
                  {filteredInquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-gradient-to-r from-white via-slate-50/70 to-blue-50/50 p-5 shadow-2xs lg:flex-row lg:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                            {inq.referenceCode}
                          </span>
                          <span className="text-sm font-bold text-slate-900">
                            {inq.fullName}
                          </span>
                          <span className="text-xs text-slate-500">
                            {inq.email} {inq.phone ? `· ${inq.phone}` : ""}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-blue-700">
                          {inq.packageTitle ||
                            inq.destinationSlug ||
                            "Bespoke Journey"}{" "}
                          · {inq.guestsCount} Guest(s) ·{" "}
                          {inq.travelDate || "Flexible dates"} ·{" "}
                          {inq.budgetTier}
                        </p>
                        {inq.notes && (
                          <p className="text-xs text-slate-600">{inq.notes}</p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <select
                          value={inq.status}
                          disabled={updatingInquiryId === inq.id}
                          onChange={(e) =>
                            handleInquiryStatusChange(
                              inq.id,
                              e.target.value as
                                | "NEW"
                                | "CONTACTED"
                                | "CONFIRMED"
                                | "ARCHIVED"
                            )
                          }
                          aria-label={`Status for ${inq.referenceCode}`}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold focus:outline-none ${
                            STATUS_BADGE_MAP[inq.status] ??
                            STATUS_BADGE_MAP.NEW
                          }`}
                        >
                          <option value="NEW">NEW</option>
                          <option value="CONTACTED">CONTACTED</option>
                          <option value="CONFIRMED">CONFIRMED</option>
                          <option value="ARCHIVED">ARCHIVED</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PACKAGES & PLANS */}
          {activeTab === "packages" && (
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 shadow-sm">
              <div className="flex flex-col justify-between gap-4 bg-gradient-to-r from-[#0B1120] to-[#162340] p-6 text-white lg:flex-row lg:items-center">
                <div>
                  <h2 className="font-editorial text-2xl font-semibold text-white">
                    Package Catalog &amp; Plan Inventory ({packages.length})
                  </h2>
                  <p className="text-xs text-slate-300">
                    Trigger targeted detail/plan sync or open any departure page
                    directly.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={pkgSearch}
                      onChange={(e) => setPkgSearch(e.target.value)}
                      placeholder="Search package..."
                      className="w-52 rounded-full border border-slate-700 bg-slate-900/80 py-1.5 pr-3.5 pl-8 text-xs text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
                    />
                  </div>
                  <div className="flex gap-1 rounded-full bg-slate-900/80 p-1 text-[11px] font-semibold">
                    {[
                      { key: "ALL", label: "All" },
                      { key: "MULTI", label: "Multi-Plan" },
                      { key: "SINGLE", label: "Single-Plan" },
                    ].map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() =>
                          setPkgFilter(t.key as "ALL" | "MULTI" | "SINGLE")
                        }
                        className={`rounded-full px-3 py-1 transition ${
                          pkgFilter === t.key
                            ? "bg-blue-600 text-white shadow-xs"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3 p-5">
                {filteredPackages.map((pkg) => {
                  const rowSyncing = syncingTarget === pkg.slug;
                  const href =
                    pkg.plansCount > 1
                      ? `/journeys/${pkg.slug}?plan=${
                          pkg.planLabels[0]?.toLowerCase().includes("combo")
                            ? "combo"
                            : "saver"
                        }`
                      : `/journeys/${pkg.slug}`;

                  return (
                    <div
                      key={pkg.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-gradient-to-r from-white via-slate-50/70 to-blue-50/50 p-4 shadow-2xs transition hover:border-blue-300 lg:flex-row lg:items-center"
                    >
                      <div className="flex min-w-0 items-center gap-4">
                        <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                          <Image
                            src={pkg.heroImage}
                            alt={pkg.title}
                            fill
                            className="object-cover"
                            sizes="80px"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={href}
                              className="text-sm font-semibold text-slate-900 hover:text-blue-700"
                            >
                              {pkg.title}
                            </Link>
                            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                              ₹{pkg.pricePerGuest.toLocaleString("en-IN")}
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-semibold">
                              <Layers className="h-3 w-3 text-blue-600" />
                              {pkg.plansCount > 1
                                ? `${pkg.plansCount} Plans`
                                : "Single Plan"}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5">
                              <Plane className="h-3 w-3 text-blue-600" />
                              {pkg.flightsCount} Flights
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5">
                              <MapPin className="h-3 w-3 text-blue-600" />
                              {pkg.pickupCitiesCount} Cities
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5">
                              <Building2 className="h-3 w-3 text-blue-600" />
                              {pkg.hotelsCount} Hotels
                            </span>
                            <span>
                              {pkg.openDatesCount}/{pkg.datesCount} Open Dates
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Link
                          href={href}
                          className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700"
                        >
                          View Page
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleTriggerSync(pkg.slug)}
                          disabled={syncingTarget !== null}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1120] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                        >
                          {rowSyncing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                          {rowSyncing ? "Syncing..." : "Sync Details"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: SYNC HISTORY */}
          {activeTab === "sync" && (
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-br from-slate-50 via-white to-blue-50/50 shadow-sm">
              <div className="flex flex-col justify-between gap-4 bg-gradient-to-r from-[#0B1120] to-[#162340] p-6 text-white lg:flex-row lg:items-center">
                <div>
                  <h2 className="font-editorial text-2xl font-semibold text-white">
                    All Sync History ({logs.length})
                  </h2>
                  <p className="text-xs text-slate-300">
                    Full catalog syncs and single-package detail/plan sync
                    audit trail.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex gap-1 rounded-full bg-slate-900/80 p-1 text-[11px] font-semibold">
                    {[
                      { key: "ALL_LOGS", label: `All (${logs.length})` },
                      { key: "ALL", label: "Full Catalog" },
                      { key: "PACKAGE", label: "Package Detail" },
                    ].map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() =>
                          setLogScopeFilter(
                            t.key as "ALL_LOGS" | "ALL" | "PACKAGE"
                          )
                        }
                        className={`rounded-full px-3 py-1 transition ${
                          logScopeFilter === t.key
                            ? "bg-blue-600 text-white shadow-xs"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <Link
                    href="/sync"
                    className="rounded-full border border-blue-400/40 bg-blue-500/20 px-3.5 py-1.5 text-xs font-semibold text-blue-200 hover:bg-blue-500/30"
                  >
                    Open Full Sync Console →
                  </Link>
                </div>
              </div>

              <div className="space-y-3 p-5">
                {filteredLogs.map((log) => (
                  <div
                    key={log.id}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow-2xs sm:flex-row sm:items-center ${
                      log.status === "SUCCESS"
                        ? "border-emerald-200/70 bg-gradient-to-r from-white via-slate-50/70 to-emerald-50/50"
                        : "border-amber-200/80 bg-gradient-to-r from-white to-amber-50/50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                            log.status === "SUCCESS"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {log.status}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700 uppercase">
                          {log.syncScope === "PACKAGE"
                            ? "Package Detail"
                            : "Full Catalog"}
                        </span>
                        {log.packageTitle && log.packageSlug && (
                          <Link
                            href={`/journeys/${log.packageSlug}`}
                            className="text-xs font-semibold text-blue-700 hover:underline"
                          >
                            {log.packageTitle}
                          </Link>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Clock className="h-3.5 w-3.5" />
                          {new Date(log.startedAt).toLocaleString()} (
                          {formatDuration(log.startedAt, log.finishedAt)})
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {log.message ?? log.sourceUrl}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-xs font-medium text-slate-600">
                      <span>{log.packagesSynced} pkg</span>
                      <span className="inline-flex items-center gap-1 text-blue-600">
                        <ImageIcon className="h-3.5 w-3.5" />
                        {log.imagesDownloaded}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: DESTINATIONS & AUDIENCE */}
          {activeTab === "audience" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-3xl border border-blue-200/70 bg-gradient-to-br from-slate-50 via-white to-blue-50/70 p-6 shadow-sm lg:col-span-7">
                <h2 className="font-editorial text-2xl font-semibold text-slate-900">
                  Active Destinations ({destinations.length})
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {destinations.map((d, idx) => {
                    const cardTints = [
                      "border-blue-200/80 bg-gradient-to-br from-blue-50/80 to-white",
                      "border-indigo-200/80 bg-gradient-to-br from-indigo-50/80 to-white",
                      "border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 to-white",
                      "border-amber-200/80 bg-gradient-to-br from-amber-50/70 to-white",
                    ];
                    return (
                      <div
                        key={d.id}
                        className={`rounded-2xl border p-4 shadow-2xs ${
                          cardTints[idx % cardTints.length]
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-900">
                            {d.name}
                          </span>
                          <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 shadow-2xs">
                            {d.packageCount} packages
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {d.region} · Starting ₹
                          {d.startingPrice.toLocaleString("en-IN")}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-3xl bg-[#0B1120] p-6 text-slate-100 shadow-md lg:col-span-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-editorial text-2xl font-semibold text-white">
                    Newsletter Subscribers ({subscribers.length})
                  </h2>
                  <Mail className="h-5 w-5 text-blue-400" />
                </div>
                {subscribers.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-400">
                    No seasonal alert subscribers yet.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-800 text-xs">
                    {subscribers.map((sub) => (
                      <li
                        key={sub.id}
                        className="flex items-center justify-between py-2.5"
                      >
                        <span className="font-medium text-white">
                          {sub.email}
                        </span>
                        <span className="text-slate-400">
                          {new Date(sub.createdAt).toLocaleDateString()}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-6 flex items-center gap-2 border-t border-slate-800 pt-4 text-xs text-slate-400">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <span>
                    {reviewsCount} Guest Reviews · {journalCount} Editorial
                    Articles
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
