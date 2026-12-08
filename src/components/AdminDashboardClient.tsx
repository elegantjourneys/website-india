"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe2,
  History,
  Image as ImageIcon,
  IndianRupee,
  Layers,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Package as PackageIcon,
  Pencil,
  Percent,
  Plane,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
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
import { AdminPackageEditorModal } from "@/components/AdminPackageEditorModal";
import { AdminInquiryDetailModal } from "@/components/AdminInquiryDetailModal";
import {
  calculateCommissionBreakdown,
  DEFAULT_COMMISSION_CONDITIONS,
  type CommissionCondition,
  type CommissionMode,
  type CommissionRuleDTO,
} from "@/lib/commission";

type AdminTab =
  | "overview"
  | "inquiries"
  | "packages"
  | "commission"
  | "sync"
  | "audience";

function formatDuration(startedAt: string, finishedAt: string | null): string {
  if (!finishedAt) return "Running";
  const ms = new Date(finishedAt).getTime() - new Date(startedAt).getTime();
  if (Number.isNaN(ms) || ms < 0) return "—";
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;
}

function formatAdminDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
}

function formatAdminDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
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
  initialCommissionRule,
}: {
  adminEmail: string;
  initialPackages: PackageSyncSummary[];
  initialLogs: SyncLogItem[];
  initialInquiries: AdminInquiryItem[];
  destinations: AdminDestinationStat[];
  subscribers: AdminSubscriberItem[];
  reviewsCount: number;
  journalCount: number;
  initialCommissionRule: CommissionRuleDTO;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [packages, setPackages] = useState(initialPackages);
  const [logs, setLogs] = useState(initialLogs);
  const [inquiries, setInquiries] = useState(initialInquiries);
  const [commissionRule, setCommissionRule] = useState<CommissionRuleDTO>(
    initialCommissionRule
  );
  const [savingCommission, setSavingCommission] = useState(false);

  const [syncingTarget, setSyncingTarget] = useState<string | null>(null);
  const [updatingInquiryId, setUpdatingInquiryId] = useState<string | null>(
    null
  );
  const [loggingOut, setLoggingOut] = useState(false);

  const [pkgSearch, setPkgSearch] = useState("");
  const [pkgFilter, setPkgFilter] = useState<"ALL" | "MULTI" | "SINGLE">("ALL");
  const [frontFilter, setFrontFilter] = useState<
    "ALL" | "SHOWN" | "HIDDEN" | "REMOVED"
  >("ALL");
  const [editingPackageId, setEditingPackageId] = useState<string | null>(null);
  const [editorInitialTab, setEditorInitialTab] = useState<"overview" | "policy">(
    "overview"
  );
  const [editorApplyPolicyToAll, setEditorApplyPolicyToAll] = useState(false);
  const [inspectingInquiryId, setInspectingInquiryId] = useState<string | null>(
    null
  );
  const [togglingFrontId, setTogglingFrontId] = useState<string | null>(null);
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

  async function handleToggleFrontShow(
    pkg: PackageSyncSummary,
    explicitShowOnFront?: boolean | null
  ) {
    const nextValue =
      explicitShowOnFront !== undefined
        ? explicitShowOnFront
        : !pkg.isVisibleOnFront;
    setTogglingFrontId(pkg.id);
    setToast(null);
    try {
      const res = await fetch(`/api/admin/packages/${pkg.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ showOnFront: nextValue }),
      });
      const data = await res.json();
      if (!res.ok || !data.summary) {
        setToast({
          type: "error",
          text: data.error ?? "Failed to update frontend visibility.",
        });
        return;
      }
      const updatedSummary = data.summary as PackageSyncSummary;
      setPackages((prev) =>
        prev.map((item) => (item.id === pkg.id ? updatedSummary : item))
      );
      setToast({
        type: "success",
        text:
          nextValue === null
            ? `${pkg.title} reset to automatic visibility (hides if ≤2 seats left).`
            : updatedSummary.isVisibleOnFront
            ? `${pkg.title} is now visible on the storefront.`
            : `${pkg.title} is now hidden from the storefront.`,
      });
    } catch {
      setToast({
        type: "error",
        text: "Network error updating frontend visibility.",
      });
    } finally {
      setTogglingFrontId(null);
    }
  }

  function handlePackageEdited(
    updatedSummary: PackageSyncSummary,
    updatedSummaries?: PackageSyncSummary[],
    appliedToAllCount?: number
  ) {
    if (updatedSummaries && updatedSummaries.length > 0) {
      const byId = new Map(updatedSummaries.map((s) => [s.id, s]));
      setPackages((prev) => prev.map((item) => byId.get(item.id) ?? item));
    } else {
      setPackages((prev) =>
        prev.map((item) =>
          item.id === updatedSummary.id ? updatedSummary : item
        )
      );
    }
    setToast({
      type: "success",
      text:
        appliedToAllCount && appliedToAllCount > 0
          ? `Applied Payment & Cancellation Policy to all ${appliedToAllCount} packages and locked from sync.`
          : `Updated ${updatedSummary.title} and published to storefront.`,
    });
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

  async function handleSaveCommission(nextRule?: CommissionRuleDTO) {
    const payload = nextRule ?? commissionRule;
    setSavingCommission(true);
    setToast(null);
    try {
      const res = await fetch("/api/admin/commission", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: payload.enabled,
          mode: payload.mode,
          thresholdAmount: Number(payload.thresholdAmount) || 0,
          percentRate: Number(payload.percentRate) || 0,
          flatAmount: Number(payload.flatAmount) || 0,
          conditions: (
            payload.conditions ?? DEFAULT_COMMISSION_CONDITIONS
          ).map((c) => ({
            id: c.id,
            minPrice: Math.max(0, Math.round(Number(c.minPrice) || 0)),
            maxPrice:
              c.maxPrice === null || c.maxPrice === undefined
                ? null
                : Math.max(0, Math.round(Number(c.maxPrice) || 0)),
            type: c.type === "FLAT" ? "FLAT" : "PERCENT",
            value: Math.max(0, Number(c.value) || 0),
          })),
        }),
      });
      const rawText = await res.text();
      let data: { ok?: boolean; rule?: CommissionRuleDTO; error?: string } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          setToast({
            type: "error",
            text: `Server returned status ${res.status}. Please refresh the page and try again.`,
          });
          return;
        }
      }
      if (!res.ok || !data.rule) {
        setToast({
          type: "error",
          text:
            data.error ??
            `Failed to update commission rule (HTTP ${res.status}).`,
        });
        return;
      }
      setCommissionRule(data.rule);
      setToast({
        type: "success",
        text: data.rule.enabled
          ? `Commission rule saved (${data.rule.mode}). All storefront package prices updated.`
          : "Commission rule saved (Currently Paused).",
      });
      router.refresh();
    } catch (err) {
      setToast({
        type: "error",
        text:
          err instanceof Error
            ? `Network error saving commission rule: ${err.message}`
            : "Network error saving commission rule.",
      });
    } finally {
      setSavingCommission(false);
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

  const navGroups: {
    groupLabel: string;
    items: {
      key: AdminTab;
      label: string;
      hint: string;
      icon: typeof LayoutDashboard;
      iconBox: string;
      activeIconBox: string;
      badge?: number | string;
      badgeTone?: "emerald" | "rose" | "neutral";
    }[];
  }[] = [
    {
      groupLabel: "Operations",
      items: [
        {
          key: "overview",
          label: "Overview",
          hint: "Metrics & quick actions",
          icon: LayoutDashboard,
          iconBox: "bg-sky-500/15 text-sky-300",
          activeIconBox: "bg-sky-500 text-white",
        },
        {
          key: "inquiries",
          label: "Seat Holds & Leads",
          hint: "24h holds & callbacks",
          icon: CalendarCheck,
          iconBox: "bg-amber-500/15 text-amber-300",
          activeIconBox: "bg-amber-500 text-white",
          badge: inquiries.length,
          badgeTone: newLeadCount > 0 ? "rose" : "neutral",
        },
        {
          key: "packages",
          label: "Packages & Plans",
          hint: "Edit, visibility & tiers",
          icon: PackageIcon,
          iconBox: "bg-indigo-500/15 text-indigo-300",
          activeIconBox: "bg-indigo-500 text-white",
          badge: packages.length,
        },
      ],
    },
    {
      groupLabel: "Pricing & Catalog",
      items: [
        {
          key: "commission",
          label: "Commission Rules",
          hint: "Dynamic markup slabs",
          icon: Percent,
          iconBox: "bg-emerald-500/15 text-emerald-300",
          activeIconBox: "bg-emerald-500 text-white",
          badge: commissionRule.enabled ? "Active" : "Off",
          badgeTone: commissionRule.enabled ? "emerald" : "neutral",
        },
        {
          key: "sync",
          label: "Sync History",
          hint: "Catalog refresh logs",
          icon: History,
          iconBox: "bg-violet-500/15 text-violet-300",
          activeIconBox: "bg-violet-500 text-white",
          badge: logs.length,
        },
        {
          key: "audience",
          label: "Destinations & Content",
          hint: "Regions & subscribers",
          icon: Globe2,
          iconBox: "bg-teal-500/15 text-teal-300",
          activeIconBox: "bg-teal-500 text-white",
          badge: destinations.length,
        },
      ],
    },
  ];

  const navItems = navGroups.flatMap((g) => g.items);

  const filteredPackages = packages.filter((p) => {
    if (pkgFilter === "MULTI" && p.plansCount <= 1) return false;
    if (pkgFilter === "SINGLE" && p.plansCount > 1) return false;
    if (frontFilter === "SHOWN" && !p.isVisibleOnFront) return false;
    if (frontFilter === "HIDDEN" && (p.isVisibleOnFront || p.removedFromLive))
      return false;
    if (frontFilter === "REMOVED" && !p.removedFromLive) return false;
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
      {mobileNavOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Executive Heritage Navy Left Sidebar (Desktop + Slide-over Mobile) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col justify-between border-r border-[#23395B] bg-gradient-to-b from-[#162742] via-[#122038] to-[#0D1829] text-slate-200 shadow-xl transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col overflow-y-auto p-5">
          {/* Brand Logo */}
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              className="inline-flex items-center rounded-xl border border-white/15 bg-white px-3.5 py-2 shadow-sm transition hover:opacity-95"
            >
              <Image
                src="/images/logo-ej.webp"
                alt="Elegant Journeys"
                width={150}
                height={34}
                className="h-7 w-auto object-contain"
              />
            </Link>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close sidebar"
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px]">
            <span className="inline-flex items-center gap-2 font-medium text-slate-200">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
              Workspace Live
            </span>
            <span className="rounded bg-[#B4833E]/20 px-1.5 py-0.5 text-[9.5px] font-semibold tracking-wider text-[#F3D9AD] uppercase">
              Admin
            </span>
          </div>

          {/* Grouped Navigation Menu */}
          <nav aria-label="Admin navigation" className="mt-5 space-y-5">
            {navGroups.map((group) => (
              <div key={group.groupLabel}>
                <span className="px-2.5 text-[10px] font-semibold tracking-[0.16em] text-[#D1A35D]/85 uppercase">
                  {group.groupLabel}
                </span>
                <div className="mt-2 space-y-1">
                  {group.items.map((item) => {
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
                        className={`group relative flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                          active
                            ? "bg-white/[0.11] text-white ring-1 ring-[#D1A35D]/50 shadow-sm"
                            : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-[#D1A35D]"
                          />
                        )}
                        <span className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                              active
                                ? `${item.activeIconBox} shadow-xs`
                                : `${item.iconBox} group-hover:scale-105`
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold">
                              {item.label}
                            </span>
                            <span
                              className={`block truncate text-[10px] ${
                                active ? "text-slate-200" : "text-slate-400"
                              }`}
                            >
                              {item.hint}
                            </span>
                          </span>
                        </span>

                        {item.badge !== undefined && (
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              item.badgeTone === "emerald"
                                ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30"
                                : item.badgeTone === "rose"
                                ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/30"
                                : active
                                ? "bg-white/20 text-white"
                                : "bg-white/10 text-slate-300"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Shortcuts */}
          <div className="mt-6 border-t border-white/10 pt-4">
            <span className="px-2.5 text-[10px] font-semibold tracking-[0.16em] text-slate-400 uppercase">
              Shortcuts
            </span>
            <div className="mt-2 space-y-1 text-xs">
              <Link
                href="/sync"
                className="group flex items-center justify-between rounded-xl px-2.5 py-2 text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
                    <RefreshCw className="h-3.5 w-3.5" />
                  </span>
                  <span className="font-medium">Dedicated Sync Page</span>
                </span>
                <ExternalLink className="h-3.5 w-3.5 text-slate-400 transition group-hover:text-white" />
              </Link>
            </div>
          </div>
        </div>

        {/* Sidebar Footer: Account & Logout */}
        <div className="border-t border-white/10 bg-[#0A1322] p-4">
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D1A35D]/40 bg-[#B4833E]/20 text-xs font-bold text-[#F3D9AD]">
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
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-60"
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
                    <button
                      type="button"
                      onClick={() => setActiveTab("commission")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/20 px-4 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/30"
                    >
                      <Percent className="h-3.5 w-3.5" />
                      Commission ({commissionRule.enabled ? "On" : "Off"})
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
                    sub: `${seatHoldCount} 24h holds · ${newLeadCount} new`,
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
                      ? `Last: ${formatAdminDate(logs[0].startedAt)}`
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
                      No concierge inquiries or 24h seat holds submitted yet.
                      Requests from <code className="font-mono">/inquire</code>{" "}
                      or <code className="font-mono">/hold-seats</code> appear
                      here live.
                    </div>
                  ) : (
                    <div className="mt-4 space-y-2.5">
                      {inquiries.slice(0, 5).map((inq) => (
                        <button
                          key={inq.id}
                          type="button"
                          onClick={() => setInspectingInquiryId(inq.id)}
                          className="flex w-full flex-col justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/90 p-3.5 text-left shadow-2xs transition hover:border-indigo-300 hover:bg-white sm:flex-row sm:items-center"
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
                              {inq.packageDetails?.status === "REMOVED" && (
                                <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                                  Package Removed
                                </span>
                              )}
                              {inq.packageDetails?.status ===
                                "HIDDEN_FROM_FRONT" && (
                                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                  Hidden on Front
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {inq.packageTitle || inq.destinationSlug || "Custom"} ·{" "}
                              {inq.guestsCount} guest(s) · {inq.budgetTier}
                            </p>
                          </div>
                          <span className="shrink-0 text-[11px] font-semibold text-indigo-600">
                            {formatAdminDate(inq.createdAt)} · Details →
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SEAT HOLDS & INQUIRIES */}
          {activeTab === "inquiries" && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-200 bg-white px-6 py-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-editorial text-xl font-semibold text-[#1E3250] sm:text-2xl">
                        Seat Holds &amp; Concierge Leads
                      </h2>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {inquiries.length} Total
                      </span>
                      <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        {seatHoldCount} 24h Holds
                      </span>
                      <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                        {newLeadCount} New
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Inspect full guest briefs, UPI deposit references, and
                      complete related package snapshots even if a package was
                      hidden or removed from the front.
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#FAF9F6] p-2.5 lg:flex-row lg:items-center">
                  <div className="relative w-full lg:w-72">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={inqSearch}
                      onChange={(e) => setInqSearch(e.target.value)}
                      placeholder="Search name, email, ref, package..."
                      className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#B4833E] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-medium">
                    {[
                      { key: "ALL", label: "All" },
                      { key: "SEAT_HOLD", label: "24h Holds" },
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
                        className={`rounded-md px-2.5 py-1 transition ${
                          inqFilter === tab.key
                            ? "bg-indigo-600 text-white shadow-2xs"
                            : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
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
                <div className="divide-y divide-slate-100">
                  {filteredInquiries.map((inq) => {
                    const isHold = /seat hold/i.test(
                      `${inq.budgetTier} ${inq.travelStyle ?? ""}`
                    );
                    const pkgInfo = inq.packageDetails;

                    return (
                      <div
                        key={inq.id}
                        className="flex flex-col justify-between gap-4 bg-white px-6 py-4 transition hover:bg-slate-50/70 lg:flex-row lg:items-center"
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-[#1E3250] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F3D9AD]">
                              {inq.referenceCode}
                            </span>
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                                isHold
                                  ? "border-amber-200 bg-amber-50 text-amber-800"
                                  : "border-sky-200 bg-sky-50 text-sky-700"
                              }`}
                            >
                              {isHold ? "24h Seat Hold" : "Lead Inquiry"}
                            </span>
                            <span className="text-sm font-bold text-slate-900">
                              {inq.fullName}
                            </span>
                            <span className="text-xs text-slate-500">
                              {inq.email} {inq.phone ? `· ${inq.phone}` : ""}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              · {formatAdminDate(inq.createdAt)}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                            <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-indigo-800">
                              <PackageIcon className="h-3 w-3 text-indigo-600" />
                              {inq.packageTitle ||
                                inq.destinationSlug ||
                                "Bespoke Journey"}
                            </span>

                            {pkgInfo?.status === "LIVE" && (
                              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700">
                                Live on Front
                              </span>
                            )}
                            {pkgInfo?.status === "HIDDEN_FROM_FRONT" && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] text-amber-800">
                                <EyeOff className="h-3 w-3" />
                                Hidden on Front
                              </span>
                            )}
                            {pkgInfo?.status === "REMOVED" && (
                              <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] text-rose-700">
                                Removed (Snapshot Saved)
                              </span>
                            )}

                            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700">
                              {inq.guestsCount} Guest(s)
                            </span>
                            <span className="rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-violet-700">
                              {inq.travelDate || "Flexible dates"}
                            </span>
                            <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-700">
                              {inq.budgetTier}
                            </span>
                            {inq.pricingSnapshot && (
                              <>
                                <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-slate-700 tabular-nums">
                                  Base ₹
                                  {inq.pricingSnapshot.basePricePerGuest.toLocaleString(
                                    "en-IN"
                                  )}
                                </span>
                                {inq.pricingSnapshot.commissionAmount > 0 && (
                                  <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-800 tabular-nums">
                                    Comm +₹
                                    {inq.pricingSnapshot.commissionAmount.toLocaleString(
                                      "en-IN"
                                    )}
                                  </span>
                                )}
                                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700 tabular-nums">
                                  Sell ₹
                                  {inq.pricingSnapshot.commissionPricePerGuest.toLocaleString(
                                    "en-IN"
                                  )}
                                </span>
                              </>
                            )}
                            {inq.bookingSummary && (
                              <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-indigo-800 tabular-nums">
                                Quote ₹
                                {inq.bookingSummary.totalPackageCost.toLocaleString(
                                  "en-IN"
                                )}
                              </span>
                            )}
                          </div>

                          {inq.notes && (
                            <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                              {inq.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setInspectingInquiryId(inq.id)}
                            className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-[11px] font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View Details</span>
                          </button>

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
                            className={`h-7 rounded-lg border px-2.5 text-[11px] font-semibold focus:outline-none ${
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
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PACKAGES & PLANS */}
          {activeTab === "packages" && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              {/* Realistic Clean Operational Header */}
              <div className="border-b border-slate-200 bg-white px-6 py-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-editorial text-xl font-semibold text-[#1E3250] sm:text-2xl">
                        Package Catalog &amp; Plan Inventory
                      </h2>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {packages.length} Total
                      </span>
                      <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {packages.filter((p) => p.isVisibleOnFront).length} Live
                      </span>
                      {packages.some((p) => !p.isVisibleOnFront) && (
                        <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          {packages.filter((p) => !p.isVisibleOnFront).length}{" "}
                          Hidden
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Control storefront visibility, edit itinerary, inclusions
                      &amp; policies, or sync live departure fares. Packages
                      with ≤2 seats left hide automatically unless overridden.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                    {packages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditorInitialTab("policy");
                          setEditorApplyPolicyToAll(true);
                          setEditingPackageId(packages[0].id);
                        }}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-2xs transition hover:bg-amber-100"
                        title="Edit & apply the same Payment & Cancellation Policy to all packages"
                      >
                        <Lock className="h-3.5 w-3.5 text-amber-700" />
                        Same Policy (All)
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleTriggerSync()}
                      disabled={syncingTarget !== null}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:from-indigo-700 hover:to-blue-700 disabled:opacity-50"
                    >
                      {syncingTarget === "__ALL__" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      {syncingTarget === "__ALL__" ? "Syncing All..." : "Sync Catalog"}
                    </button>
                  </div>
                </div>

                {/* Search & Segmented Filters Toolbar */}
                <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#FAF9F6] p-2.5 lg:flex-row lg:items-center">
                  <div className="relative w-full lg:w-72">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={pkgSearch}
                      onChange={(e) => setPkgSearch(e.target.value)}
                      placeholder="Search by package name, city, or slug..."
                      className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#B4833E] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-medium">
                      {[
                        { key: "ALL", label: "All Plans" },
                        { key: "MULTI", label: "Multi-Plan" },
                        { key: "SINGLE", label: "Single-Plan" },
                      ].map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() =>
                            setPkgFilter(t.key as "ALL" | "MULTI" | "SINGLE")
                          }
                          className={`rounded-md px-2.5 py-1 transition ${
                            pkgFilter === t.key
                              ? "bg-indigo-600 text-white shadow-2xs"
                              : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-medium">
                      {[
                        { key: "ALL", label: "All Status" },
                        {
                          key: "SHOWN",
                          label: `Live (${
                            packages.filter((p) => p.isVisibleOnFront).length
                          })`,
                        },
                        {
                          key: "HIDDEN",
                          label: `Hidden (${
                            packages.filter(
                              (p) => !p.isVisibleOnFront && !p.removedFromLive
                            ).length
                          })`,
                        },
                        {
                          key: "REMOVED",
                          label: `Removed from Live (${
                            packages.filter((p) => p.removedFromLive).length
                          })`,
                        },
                      ].map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() =>
                            setFrontFilter(
                              t.key as "ALL" | "SHOWN" | "HIDDEN" | "REMOVED"
                            )
                          }
                          className={`rounded-md px-2.5 py-1 transition ${
                            frontFilter === t.key
                              ? t.key === "HIDDEN" || t.key === "REMOVED"
                                ? "bg-rose-500 text-white shadow-2xs"
                                : t.key === "SHOWN"
                                ? "bg-emerald-600 text-white shadow-2xs"
                                : "bg-teal-600 text-white shadow-2xs"
                              : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {filteredPackages.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    No packages match the selected search or filters.
                  </div>
                ) : (
                  filteredPackages.map((pkg) => {
                    const rowSyncing = syncingTarget === pkg.slug;
                    const rowToggling = togglingFrontId === pkg.id;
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
                        className={`flex flex-col justify-between gap-3 px-6 py-3.5 transition lg:flex-row lg:items-center ${
                          pkg.removedFromLive
                            ? "bg-rose-50/40 hover:bg-rose-50/60"
                            : pkg.isVisibleOnFront
                            ? "bg-white hover:bg-slate-50/70"
                            : "bg-amber-50/30 hover:bg-amber-50/50"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                            <Image
                              src={pkg.heroImage}
                              alt={pkg.title}
                              fill
                              className={`object-cover ${
                                pkg.isVisibleOnFront ? "" : "opacity-60 grayscale"
                              }`}
                              sizes="64px"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={href}
                                target="_blank"
                                className="text-sm font-semibold text-slate-900 hover:text-[#1E3250] hover:underline"
                              >
                                {pkg.title}
                              </Link>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                Base ₹{pkg.pricePerGuest.toLocaleString("en-IN")}
                              </span>
                              {commissionRule.enabled && (() => {
                                const bd = calculateCommissionBreakdown(
                                  pkg.pricePerGuest,
                                  commissionRule
                                );
                                return (
                                  <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                    Sell ₹{bd.finalPrice.toLocaleString("en-IN")} ·{" "}
                                    {bd.appliedLabel}
                                  </span>
                                );
                              })()}
                              <span
                                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  pkg.frontVisibilityReason ===
                                  "removed_from_live"
                                    ? "border border-rose-200 bg-rose-100 text-rose-800"
                                    : pkg.isVisibleOnFront
                                    ? pkg.frontVisibilityReason ===
                                      "shown_override"
                                      ? "bg-blue-50 text-blue-700"
                                      : "bg-emerald-50 text-emerald-700"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {pkg.frontVisibilityReason ===
                                  "removed_from_live" && (
                                  <AlertTriangle className="h-3 w-3 text-rose-600" />
                                )}
                                {pkg.frontVisibilityReason ===
                                "removed_from_live"
                                  ? "Removed from Live"
                                  : pkg.frontVisibilityReason ===
                                    "hidden_low_seats"
                                  ? `Auto-Hidden (≤2 seats: ${pkg.seatsLeft})`
                                  : pkg.frontVisibilityReason === "hidden_manual"
                                  ? "Hidden"
                                  : pkg.frontVisibilityReason ===
                                    "shown_override"
                                  ? `Shown Override (${pkg.seatsLeft} seats)`
                                  : "Live"}
                              </span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold">
                              <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-indigo-700">
                                <Layers className="h-3 w-3 text-indigo-600" />
                                {pkg.plansCount > 1
                                  ? `${pkg.plansCount} Plans`
                                  : "Single Plan"}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-800">
                                <FileText className="h-3 w-3 text-amber-600" />
                                {pkg.itineraryDaysCount} Days
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-700">
                                <Plane className="h-3 w-3 text-sky-600" />
                                {pkg.flightsCount} Flights
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-violet-700">
                                <MapPin className="h-3 w-3 text-violet-600" />
                                {pkg.pickupCitiesCount} Cities
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-teal-700">
                                <Building2 className="h-3 w-3 text-teal-600" />
                                {pkg.hotelsCount} Hotels
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 ${
                                  pkg.seatsLeft <= 2
                                    ? "border-rose-200 bg-rose-50 text-rose-700"
                                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                                }`}
                              >
                                <CalendarCheck
                                  className={`h-3 w-3 ${
                                    pkg.seatsLeft <= 2
                                      ? "text-rose-600"
                                      : "text-emerald-600"
                                  }`}
                                />
                                {pkg.openDatesCount}/{pkg.datesCount} Dates (
                                {pkg.seatsLeft} seats)
                              </span>
                              {pkg.paymentCancellationLocked && (
                                <span
                                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-amber-800"
                                  title="Payment & Cancellation Policy is locked and won't be overwritten on sync"
                                >
                                  <Lock className="h-3 w-3 text-amber-600" />
                                  Policy Locked
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Compact Colorful User-Friendly Actions */}
                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleFrontShow(pkg)}
                            disabled={rowToggling || pkg.removedFromLive}
                            className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold shadow-2xs transition disabled:cursor-not-allowed ${
                              pkg.removedFromLive
                                ? "border border-rose-200 bg-rose-100 text-rose-800 opacity-90"
                                : pkg.isVisibleOnFront
                                ? "bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                                : "bg-rose-500 text-white hover:bg-rose-600 disabled:opacity-50"
                            }`}
                            title={
                              pkg.removedFromLive
                                ? "Removed from live source — kept in database and hidden from storefront"
                                : pkg.isVisibleOnFront
                                ? "Showing on storefront — click to hide"
                                : "Hidden on storefront — click to show"
                            }
                          >
                            {rowToggling ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : pkg.removedFromLive ? (
                              <AlertTriangle className="h-3 w-3 text-rose-600" />
                            ) : pkg.isVisibleOnFront ? (
                              <Eye className="h-3 w-3" />
                            ) : (
                              <EyeOff className="h-3 w-3" />
                            )}
                            <span>
                              {pkg.removedFromLive
                                ? "Removed"
                                : pkg.isVisibleOnFront
                                ? "Show: ON"
                                : "Show: OFF"}
                            </span>
                          </button>

                          {!pkg.removedFromLive && pkg.showOnFront !== null && (
                            <button
                              type="button"
                              onClick={() => handleToggleFrontShow(pkg, null)}
                              disabled={rowToggling}
                              className="inline-flex h-7 items-center rounded-lg border border-violet-300 bg-violet-100 px-2 text-[11px] font-semibold text-violet-800 transition hover:bg-violet-200 disabled:opacity-50"
                              title="Reset to Auto rule (hide when ≤2 seats left)"
                            >
                              Auto
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setEditorInitialTab("overview");
                              setEditorApplyPolicyToAll(false);
                              setEditingPackageId(pkg.id);
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded-lg bg-indigo-600 px-2.5 text-[11px] font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>

                          {!pkg.removedFromLive && (
                            <Link
                              href={href}
                              target="_blank"
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 text-[11px] font-semibold text-sky-700 transition hover:border-sky-300 hover:bg-sky-100"
                              title="Open storefront page"
                            >
                              <span>View</span>
                              <ExternalLink className="h-3 w-3 text-sky-600" />
                            </Link>
                          )}

                          <button
                            type="button"
                            onClick={() => handleTriggerSync(pkg.slug)}
                            disabled={syncingTarget !== null}
                            className="inline-flex h-7 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-800 transition hover:border-amber-300 hover:bg-amber-100 disabled:opacity-50"
                            title="Sync latest details from source"
                          >
                            {rowSyncing ? (
                              <Loader2 className="h-3 w-3 animate-spin text-amber-700" />
                            ) : (
                              <RefreshCw className="h-3 w-3 text-amber-600" />
                            )}
                            <span>{rowSyncing ? "Syncing" : "Sync"}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB: COMMISSION RULES */}
          {activeTab === "commission" && (
            <div className="space-y-6">
              {/* Header + Enable Toggle */}
              <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
                <div className="flex flex-col justify-between gap-4 bg-gradient-to-r from-[#0B1120] to-[#162340] p-6 text-white lg:flex-row lg:items-center">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-0.5 text-[10px] font-semibold tracking-wider text-amber-200 uppercase">
                      <Sliders className="h-3 w-3" />
                      Dynamic Pricing Markup
                    </span>
                    <h2 className="font-editorial mt-2 text-2xl font-semibold text-white">
                      Global Package Commission Rules
                    </h2>
                    <p className="mt-1 text-xs text-slate-300">
                      Configure percentage (%) and flat (₹) markups applied
                      dynamically across every synced package and departure tier.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={commissionRule.enabled}
                      disabled={savingCommission}
                      onClick={() =>
                        handleSaveCommission({
                          ...commissionRule,
                          enabled: !commissionRule.enabled,
                        })
                      }
                      className={`inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
                        commissionRule.enabled
                          ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100"
                          : "border-rose-400/50 bg-rose-500/20 text-rose-100"
                      }`}
                    >
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          commissionRule.enabled ? "bg-emerald-500" : "bg-slate-600"
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                            commissionRule.enabled ? "translate-x-4" : "translate-x-1"
                          }`}
                        />
                      </span>
                      <span>
                        {commissionRule.enabled
                          ? "Commission ON (Live)"
                          : "Commission OFF (Paused)"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={savingCommission}
                      onClick={() =>
                        handleSaveCommission({
                          ...commissionRule,
                          enabled: true,
                        })
                      }
                      className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500 disabled:opacity-60"
                    >
                      {savingCommission ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      {savingCommission
                        ? "Saving..."
                        : commissionRule.enabled
                        ? "Save & Apply"
                        : "Save & Activate"}
                    </button>
                  </div>
                </div>

                {!commissionRule.enabled && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-6 py-3 text-xs text-amber-950">
                    <span>
                      <strong>Commission is currently OFF:</strong> Homepage and
                      package detail/plan pages are showing base supplier prices.
                      Click <strong>Save &amp; Activate</strong> to apply prices on
                      the website.
                    </span>
                    <button
                      type="button"
                      disabled={savingCommission}
                      onClick={() =>
                        handleSaveCommission({
                          ...commissionRule,
                          enabled: true,
                        })
                      }
                      className="rounded-full bg-amber-600 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                    >
                      Activate &amp; Apply Now
                    </button>
                  </div>
                )}

                {/* Rule Mode Selector + Dynamic Conditions / Numeric Inputs */}
                <div className="space-y-6 p-6">
                  <div>
                    <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      1. Select Commission Strategy
                    </span>
                    <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                      {(
                        [
                          {
                            mode: "CONDITIONS" as CommissionMode,
                            title: "Multi-Range Rules (Dynamic)",
                            desc: `${(
                              commissionRule.conditions ??
                              DEFAULT_COMMISSION_CONDITIONS
                            ).length} dynamic price brackets with Flat (₹) or Percent (%) per slab.`,
                            badge: "Recommended",
                          },
                          {
                            mode: "TIERED" as CommissionMode,
                            title: "Smart Tiered (% + Flat)",
                            desc: `Price over ₹${commissionRule.thresholdAmount.toLocaleString(
                              "en-IN"
                            )} → add Flat ₹${commissionRule.flatAmount.toLocaleString(
                              "en-IN"
                            )}; otherwise add ${commissionRule.percentRate}%.`,
                            badge: "1 Threshold",
                          },
                          {
                            mode: "PERCENT" as CommissionMode,
                            title: "Percentage Only (%)",
                            desc: `Add ${commissionRule.percentRate}% markup over base price on every package.`,
                            badge: "% All",
                          },
                          {
                            mode: "FLAT" as CommissionMode,
                            title: "Flat Amount Only (₹)",
                            desc: `Add fixed ₹${commissionRule.flatAmount.toLocaleString(
                              "en-IN"
                            )} over base price on every package.`,
                            badge: "₹ Flat All",
                          },
                        ] as const
                      ).map((opt) => {
                        const selected = commissionRule.mode === opt.mode;
                        return (
                          <button
                            key={opt.mode}
                            type="button"
                            onClick={() =>
                              setCommissionRule((prev) => ({
                                ...prev,
                                mode: opt.mode,
                              }))
                            }
                            className={`flex flex-col items-start justify-between rounded-2xl border p-4 text-left transition ${
                              selected
                                ? "border-indigo-600 bg-gradient-to-br from-indigo-50/90 via-white to-blue-50/50 ring-1 ring-indigo-600 shadow-xs"
                                : "border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-white"
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="text-sm font-bold text-slate-900">
                                {opt.title}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  selected
                                    ? "bg-indigo-600 text-white"
                                    : "bg-slate-200 text-slate-600"
                                }`}
                              >
                                {opt.badge}
                              </span>
                            </div>
                            <p className="mt-2 text-xs leading-relaxed text-slate-600">
                              {opt.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Multi-Range Conditions Builder OR Legacy Single-Tier Inputs */}
                  {commissionRule.mode === "CONDITIONS" ? (
                    <div className="space-y-4 rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/40 via-white to-blue-50/40 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="font-editorial text-lg font-semibold text-[#1E3250]">
                            2. Price Range Conditions (
                            {(
                              commissionRule.conditions ??
                              DEFAULT_COMMISSION_CONDITIONS
                            ).length}{" "}
                            Slabs)
                          </h3>
                          <p className="text-xs text-slate-500">
                            For each base price bracket, choose Flat (₹) or
                            Percentage (%) markup. The first matching condition
                            applies across homepage cards, plan tiers, and
                            checkout.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setCommissionRule((prev) => {
                              const current =
                                prev.conditions ?? DEFAULT_COMMISSION_CONDITIONS;
                              const last = current[current.length - 1];
                              const nextMin = last
                                ? (last.maxPrice ?? last.minPrice + 20000) + 1
                                : 1;
                              const nextCond: CommissionCondition = {
                                id: `cond-${Date.now()}`,
                                minPrice: nextMin,
                                maxPrice: nextMin + 19999,
                                type: "FLAT",
                                value: 15000,
                              };
                              return {
                                ...prev,
                                conditions: [...current, nextCond],
                              };
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:from-indigo-700 hover:to-blue-700"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Condition
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {(
                          commissionRule.conditions ??
                          DEFAULT_COMMISSION_CONDITIONS
                        ).map((cond, idx) => {
                          const sampleBase =
                            cond.maxPrice !== null
                              ? Math.round((cond.minPrice + cond.maxPrice) / 2)
                              : Math.max(cond.minPrice, 50000);
                          const sampleComm =
                            cond.type === "FLAT"
                              ? Math.round(cond.value)
                              : Math.round((sampleBase * cond.value) / 100);

                          return (
                            <div
                              key={cond.id}
                              className="grid items-end gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs md:grid-cols-12"
                            >
                              <div className="md:col-span-2">
                                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                  Min Price (₹)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step={500}
                                  value={cond.minPrice}
                                  onChange={(e) =>
                                    setCommissionRule((prev) => ({
                                      ...prev,
                                      conditions: (
                                        prev.conditions ??
                                        DEFAULT_COMMISSION_CONDITIONS
                                      ).map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              minPrice: Math.max(
                                                0,
                                                Number(e.target.value) || 0
                                              ),
                                            }
                                          : item
                                      ),
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none"
                                />
                              </div>

                              <div className="md:col-span-3">
                                <div className="mb-1 flex items-center justify-between gap-1">
                                  <label className="text-[11px] font-semibold text-slate-600">
                                    Max Price (₹)
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCommissionRule((prev) => ({
                                        ...prev,
                                        conditions: (
                                          prev.conditions ??
                                          DEFAULT_COMMISSION_CONDITIONS
                                        ).map((item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                maxPrice:
                                                  item.maxPrice === null
                                                    ? item.minPrice + 20000
                                                    : null,
                                              }
                                            : item
                                        ),
                                      }))
                                    }
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold transition ${
                                      cond.maxPrice === null
                                        ? "bg-violet-600 text-white"
                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                    }`}
                                  >
                                    {cond.maxPrice === null
                                      ? "No Limit (+)"
                                      : "Set Limit"}
                                  </button>
                                </div>
                                {cond.maxPrice === null ? (
                                  <div className="flex h-[34px] items-center rounded-lg border border-dashed border-violet-300 bg-violet-50 px-3 text-xs font-semibold text-violet-700">
                                    &amp; Above (Unlimited)
                                  </div>
                                ) : (
                                  <input
                                    type="number"
                                    min={cond.minPrice}
                                    step={500}
                                    value={cond.maxPrice}
                                    onChange={(e) =>
                                      setCommissionRule((prev) => ({
                                        ...prev,
                                        conditions: (
                                          prev.conditions ??
                                          DEFAULT_COMMISSION_CONDITIONS
                                        ).map((item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                maxPrice: Math.max(
                                                  item.minPrice,
                                                  Number(e.target.value) ||
                                                    item.minPrice
                                                ),
                                              }
                                            : item
                                        ),
                                      }))
                                    }
                                    className="w-full rounded-lg border border-slate-200 bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none"
                                  />
                                )}
                              </div>

                              <div className="md:col-span-3">
                                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                  Commission Type
                                </label>
                                <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCommissionRule((prev) => ({
                                        ...prev,
                                        conditions: (
                                          prev.conditions ??
                                          DEFAULT_COMMISSION_CONDITIONS
                                        ).map((item, i) =>
                                          i === idx
                                            ? { ...item, type: "FLAT" }
                                            : item
                                        ),
                                      }))
                                    }
                                    className={`rounded-md py-1.5 transition ${
                                      cond.type === "FLAT"
                                        ? "bg-amber-500 text-white shadow-2xs"
                                        : "text-slate-600 hover:text-slate-900"
                                    }`}
                                  >
                                    Flat (₹)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCommissionRule((prev) => ({
                                        ...prev,
                                        conditions: (
                                          prev.conditions ??
                                          DEFAULT_COMMISSION_CONDITIONS
                                        ).map((item, i) =>
                                          i === idx
                                            ? { ...item, type: "PERCENT" }
                                            : item
                                        ),
                                      }))
                                    }
                                    className={`rounded-md py-1.5 transition ${
                                      cond.type === "PERCENT"
                                        ? "bg-emerald-600 text-white shadow-2xs"
                                        : "text-slate-600 hover:text-slate-900"
                                    }`}
                                  >
                                    Percent (%)
                                  </button>
                                </div>
                              </div>

                              <div className="md:col-span-2">
                                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                  {cond.type === "FLAT"
                                    ? "Add Amount (₹)"
                                    : "Add Rate (%)"}
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={cond.type === "PERCENT" ? 500 : 10000000}
                                  step={cond.type === "FLAT" ? 500 : 0.5}
                                  value={cond.value}
                                  onChange={(e) =>
                                    setCommissionRule((prev) => ({
                                      ...prev,
                                      conditions: (
                                        prev.conditions ??
                                        DEFAULT_COMMISSION_CONDITIONS
                                      ).map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              value: Math.max(
                                                0,
                                                Number(e.target.value) || 0
                                              ),
                                            }
                                          : item
                                      ),
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none"
                                />
                              </div>

                              <div className="flex items-center justify-between gap-2 md:col-span-2 md:justify-end">
                                <span
                                  className={`rounded-md px-2 py-1 text-[10px] font-bold ${
                                    cond.type === "FLAT"
                                      ? "bg-amber-50 text-amber-800"
                                      : "bg-emerald-50 text-emerald-700"
                                  }`}
                                  title={`Example: ₹${sampleBase.toLocaleString("en-IN")} + ₹${sampleComm.toLocaleString("en-IN")}`}
                                >
                                  e.g. +₹{sampleComm.toLocaleString("en-IN")}
                                </span>
                                {(
                                  commissionRule.conditions ??
                                  DEFAULT_COMMISSION_CONDITIONS
                                ).length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCommissionRule((prev) => ({
                                        ...prev,
                                        conditions: (
                                          prev.conditions ??
                                          DEFAULT_COMMISSION_CONDITIONS
                                        ).filter((_, i) => i !== idx),
                                      }))
                                    }
                                    aria-label="Remove condition"
                                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 transition hover:bg-rose-100"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-4 rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-blue-50/40 p-5 md:grid-cols-3">
                      <div>
                        <label
                          htmlFor="comm-threshold"
                          className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-800"
                        >
                          <IndianRupee className="h-3.5 w-3.5 text-blue-600" />
                          Threshold Price (₹)
                        </label>
                        <input
                          id="comm-threshold"
                          type="number"
                          min={0}
                          step={5000}
                          disabled={commissionRule.mode !== "TIERED"}
                          value={commissionRule.thresholdAmount}
                          onChange={(e) =>
                            setCommissionRule((prev) => ({
                              ...prev,
                              thresholdAmount: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            }))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                        />
                        <p className="mt-1 text-[11px] text-slate-500">
                          Default ₹1,00,000 (1 Lac). Prices strictly over this
                          use Flat ₹.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="comm-percent"
                          className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-800"
                        >
                          <Percent className="h-3.5 w-3.5 text-emerald-600" />
                          Percentage Rate (%)
                        </label>
                        <input
                          id="comm-percent"
                          type="number"
                          min={0}
                          max={100}
                          step={0.5}
                          disabled={commissionRule.mode === "FLAT"}
                          value={commissionRule.percentRate}
                          onChange={(e) =>
                            setCommissionRule((prev) => ({
                              ...prev,
                              percentRate: Math.min(
                                100,
                                Math.max(0, Number(e.target.value) || 0)
                              ),
                            }))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                        />
                        <p className="mt-1 text-[11px] text-slate-500">
                          Applied on packages up to ₹
                          {commissionRule.thresholdAmount.toLocaleString(
                            "en-IN"
                          )}
                          .
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="comm-flat"
                          className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-800"
                        >
                          <IndianRupee className="h-3.5 w-3.5 text-amber-600" />
                          Flat Markup (₹)
                        </label>
                        <input
                          id="comm-flat"
                          type="number"
                          min={0}
                          step={500}
                          disabled={commissionRule.mode === "PERCENT"}
                          value={commissionRule.flatAmount}
                          onChange={(e) =>
                            setCommissionRule((prev) => ({
                              ...prev,
                              flatAmount: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            }))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                        />
                        <p className="mt-1 text-[11px] text-slate-500">
                          Added on packages over ₹
                          {commissionRule.thresholdAmount.toLocaleString(
                            "en-IN"
                          )}
                          .
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Quick Presets */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-500">
                        Quick Presets:
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCommissionRule((prev) => ({
                            ...prev,
                            enabled: true,
                            mode: "CONDITIONS",
                            conditions: [
                              {
                                id: "cond-1",
                                minPrice: 1,
                                maxPrice: 20000,
                                type: "FLAT",
                                value: 10000,
                              },
                              {
                                id: "cond-2",
                                minPrice: 20001,
                                maxPrice: 40000,
                                type: "FLAT",
                                value: 15000,
                              },
                              {
                                id: "cond-3",
                                minPrice: 40001,
                                maxPrice: null,
                                type: "PERCENT",
                                value: 15,
                              },
                            ],
                          }))
                        }
                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1 font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        1–20k: ₹10k · 20k–40k: ₹15k · 40k+: 15%
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCommissionRule((prev) => ({
                            ...prev,
                            enabled: true,
                            mode: "CONDITIONS",
                            conditions: [
                              {
                                id: "cond-1",
                                minPrice: 1,
                                maxPrice: 20000,
                                type: "PERCENT",
                                value: 20,
                              },
                              {
                                id: "cond-2",
                                minPrice: 20001,
                                maxPrice: 40000,
                                type: "PERCENT",
                                value: 25,
                              },
                              {
                                id: "cond-3",
                                minPrice: 40001,
                                maxPrice: null,
                                type: "FLAT",
                                value: 10000,
                              },
                            ],
                          }))
                        }
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        1–20k: 20% · 20k–40k: 25% · 40k+: ₹10k
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCommissionRule((prev) => ({
                            ...prev,
                            enabled: true,
                            mode: "TIERED",
                            thresholdAmount: 100000,
                            percentRate: 5,
                            flatAmount: 5000,
                          }))
                        }
                        className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        1L Tier · 5% / ₹5,000
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={savingCommission}
                      onClick={() =>
                        handleSaveCommission({
                          ...commissionRule,
                          enabled: true,
                        })
                      }
                      className="inline-flex items-center gap-2 rounded-full bg-[#0B1120] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
                    >
                      {savingCommission ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      {savingCommission
                        ? "Saving Commission..."
                        : commissionRule.enabled
                        ? "Save Commission Rules"
                        : "Save & Activate Commission"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Package Price Preview Table */}
              <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-6 py-4">
                  <div>
                    <h3 className="font-editorial text-xl font-semibold text-slate-900">
                      Live Commission Impact Preview ({packages.length} Packages)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Re-syncing packages preserves base supplier pricing and
                      re-applies this commission rule automatically.
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      commissionRule.enabled
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {commissionRule.enabled ? "Live Preview Active" : "Rule Paused (Base Prices)"}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      <tr>
                        <th className="px-5 py-3">Package</th>
                        <th className="px-4 py-3">Base Price</th>
                        <th className="px-4 py-3">Applied Rule</th>
                        <th className="px-4 py-3">Commission</th>
                        <th className="px-4 py-3">Final Storefront</th>
                        <th className="px-5 py-3 text-right">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {packages.map((pkg) => {
                        const bd = calculateCommissionBreakdown(
                          pkg.pricePerGuest,
                          commissionRule
                        );
                        return (
                          <tr
                            key={pkg.id}
                            className="transition hover:bg-blue-50/30"
                          >
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-slate-900">
                                {pkg.title}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {pkg.destinationName}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 font-medium text-slate-700 tabular-nums">
                              ₹{bd.basePrice.toLocaleString("en-IN")}
                            </td>
                            <td className="px-4 py-3.5">
                              {bd.appliedType === "NONE" ? (
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                  {bd.appliedLabel}
                                </span>
                              ) : bd.appliedType === "FLAT" ? (
                                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                                  {bd.appliedLabel}
                                </span>
                              ) : (
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                  {bd.appliedLabel}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 font-semibold text-emerald-700 tabular-nums">
                              +₹{bd.commissionAmount.toLocaleString("en-IN")}
                            </td>
                            <td className="px-4 py-3.5 text-sm font-bold text-slate-900 tabular-nums">
                              ₹{bd.finalPrice.toLocaleString("en-IN")}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <Link
                                href={`/journeys/${pkg.slug}`}
                                className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-800"
                              >
                                View
                                <ExternalLink className="h-3 w-3" />
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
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
                          {formatAdminDateTime(log.startedAt)} (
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
                          {formatAdminDate(sub.createdAt)}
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

      {editingPackageId && (
        <AdminPackageEditorModal
          key={`${editingPackageId}-${editorInitialTab}-${editorApplyPolicyToAll}`}
          packageId={editingPackageId}
          initialTab={editorInitialTab}
          defaultApplyPolicyToAll={editorApplyPolicyToAll}
          onClose={() => {
            setEditingPackageId(null);
            setEditorApplyPolicyToAll(false);
          }}
          onSaved={handlePackageEdited}
        />
      )}

      {(() => {
        const inspectingInquiry = inspectingInquiryId
          ? inquiries.find((item) => item.id === inspectingInquiryId) ?? null
          : null;
        if (!inspectingInquiry) return null;
        return (
          <AdminInquiryDetailModal
            inquiry={inspectingInquiry}
            updatingStatus={updatingInquiryId === inspectingInquiry.id}
            onStatusChange={handleInquiryStatusChange}
            onClose={() => setInspectingInquiryId(null)}
          />
        );
      })()}
    </div>
  );
}
