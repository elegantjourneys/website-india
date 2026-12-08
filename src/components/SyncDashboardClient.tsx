"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Loader2,
  MapPin,
  Plane,
  RefreshCw,
  Search,
  Terminal,
  XCircle,
} from "lucide-react";
import type { PackageSyncSummary, SyncLogItem } from "@/lib/sync-queries";
import type { SyncPartStatus, SyncProgressEvent } from "@/lib/sync-trustedgetaways";

export type { PackageSyncSummary, SyncLogItem };

interface PackageLiveStatus {
  slug: string;
  title: string;
  homeStatus: SyncPartStatus;
  detailStatus: SyncPartStatus;
  changedFields: string[];
  message: string;
}

interface SyncProgressState {
  running: boolean;
  percent: number;
  current: number;
  total: number;
  message: string;
  homeUpdatedCount: number;
  detailUpdatedCount: number;
  createdCount: number;
  unchangedCount: number;
}

function renderPartBadge(label: string, status: SyncPartStatus) {
  if (status === "syncing") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
        <Loader2 className="h-2.5 w-2.5 animate-spin" />
        {label}: Checking...
      </span>
    );
  }
  if (status === "updated") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
        <CheckCircle2 className="h-2.5 w-2.5" />
        {label}: Updated
      </span>
    );
  }
  if (status === "created") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
        <CheckCircle2 className="h-2.5 w-2.5" />
        {label}: New
      </span>
    );
  }
  if (status === "unchanged") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
        <CheckCircle2 className="h-2.5 w-2.5 text-slate-400" />
        {label}: Up to Date
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
        <XCircle className="h-2.5 w-2.5" />
        {label}: Error
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-400">
      <Clock className="h-2.5 w-2.5" />
      {label}: Queued
    </span>
  );
}

function formatDuration(startedAt: string, finishedAt: string | null): string {
  if (!finishedAt) return "Running...";
  const ms = new Date(finishedAt).getTime() - new Date(startedAt).getTime();
  if (Number.isNaN(ms) || ms < 0) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function SyncDashboardClient({
  initialLogs,
  initialPackages,
  initialPackageCount,
}: {
  initialLogs: SyncLogItem[];
  initialPackages: PackageSyncSummary[];
  initialPackageCount: number;
}) {
  const router = useRouter();
  const [logs, setLogs] = useState<SyncLogItem[]>(initialLogs);
  const [packages, setPackages] =
    useState<PackageSyncSummary[]>(initialPackages);
  const [packageCount, setPackageCount] = useState(initialPackageCount);

  const [syncingTarget, setSyncingTarget] = useState<string | null>(null);
  const [pkgSearch, setPkgSearch] = useState("");
  const [pkgPlanFilter, setPkgPlanFilter] = useState<
    "ALL" | "MULTI" | "SINGLE"
  >("ALL");

  const [historyScopeFilter, setHistoryScopeFilter] = useState<
    "ALL_LOGS" | "ALL" | "PACKAGE"
  >("ALL_LOGS");
  const [historySearch, setHistorySearch] = useState("");

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [syncProgress, setSyncProgress] = useState<SyncProgressState | null>(
    null
  );
  const [liveStatuses, setLiveStatuses] = useState<
    Record<string, PackageLiveStatus>
  >({});

  async function refreshSnapshot() {
    const listRes = await fetch("/api/sync");
    if (listRes.ok) {
      const listData = await listRes.json();
      setLogs(listData.logs ?? []);
      setPackages(listData.packages ?? []);
      setPackageCount(listData.packageCount ?? packageCount);
    }
  }

  function applyProgressEvent(ev: SyncProgressEvent) {
    if (ev.packageSlug) {
      const slug = ev.packageSlug;
      setLiveStatuses((prev) => ({
        ...prev,
        [slug]: {
          slug,
          title: ev.packageTitle ?? prev[slug]?.title ?? slug,
          homeStatus: ev.homeStatus ?? prev[slug]?.homeStatus ?? "syncing",
          detailStatus: ev.detailStatus ?? prev[slug]?.detailStatus ?? "syncing",
          changedFields: ev.changedFields ?? prev[slug]?.changedFields ?? [],
          message: ev.message,
        },
      }));
    }

    setSyncProgress((prev) => {
      const next = {
        running: ev.type !== "complete" && ev.type !== "error",
        percent: ev.percent ?? prev?.percent ?? 0,
        current: ev.current ?? prev?.current ?? 0,
        total: ev.total ?? prev?.total ?? 0,
        message: ev.message,
        homeUpdatedCount: prev?.homeUpdatedCount ?? 0,
        detailUpdatedCount: prev?.detailUpdatedCount ?? 0,
        createdCount: prev?.createdCount ?? 0,
        unchangedCount: prev?.unchangedCount ?? 0,
      };
      if (ev.type === "complete" && ev.result) {
        next.homeUpdatedCount = ev.result.homeUpdatedCount ?? 0;
        next.detailUpdatedCount = ev.result.detailUpdatedCount ?? 0;
        next.createdCount = ev.result.createdCount ?? 0;
        next.unchangedCount = ev.result.unchangedCount ?? 0;
      }
      return next;
    });

    if (ev.type === "complete" && ev.result) {
      setFeedback({
        type: "success",
        text: ev.result.message,
      });
    } else if (ev.type === "error") {
      setFeedback({
        type: "error",
        text: ev.message || "Unable to complete sync.",
      });
    }
  }

  async function handleRunSync(packageSlug?: string) {
    const targetKey = packageSlug ?? "__ALL__";
    setSyncingTarget(targetKey);
    setFeedback(null);

    if (packageSlug) {
      const targetPkg = packages.find((p) => p.slug === packageSlug);
      setLiveStatuses((prev) => ({
        ...prev,
        [packageSlug]: {
          slug: packageSlug,
          title: targetPkg?.title ?? packageSlug,
          homeStatus: "syncing",
          detailStatus: "syncing",
          changedFields: [],
          message: `Checking ${targetPkg?.title ?? packageSlug}...`,
        },
      }));
      setSyncProgress({
        running: true,
        percent: 8,
        current: 0,
        total: 1,
        message: `Checking ${targetPkg?.title ?? packageSlug} for changes...`,
        homeUpdatedCount: 0,
        detailUpdatedCount: 0,
        createdCount: 0,
        unchangedCount: 0,
      });
    } else {
      const queuedMap: Record<string, PackageLiveStatus> = {};
      for (const p of packages) {
        queuedMap[p.slug] = {
          slug: p.slug,
          title: p.title,
          homeStatus: "pending",
          detailStatus: "pending",
          changedFields: [],
          message: "Queued for inspection...",
        };
      }
      setLiveStatuses(queuedMap);
      setSyncProgress({
        running: true,
        percent: 4,
        current: 0,
        total: packages.length,
        message: "Connecting to live source catalog...",
        homeUpdatedCount: 0,
        detailUpdatedCount: 0,
        createdCount: 0,
        unchangedCount: 0,
      });
    }

    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(packageSlug ? { packageSlug } : {}),
          stream: true,
        }),
      });

      const contentType = res.headers.get("content-type") ?? "";
      if (res.body && contentType.includes("application/x-ndjson")) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              const ev = JSON.parse(trimmed) as SyncProgressEvent;
              applyProgressEvent(ev);
            } catch {
              // ignore malformed chunk
            }
          }
        }
        if (buffer.trim()) {
          try {
            const ev = JSON.parse(buffer.trim()) as SyncProgressEvent;
            applyProgressEvent(ev);
          } catch {
            // ignore trailing chunk
          }
        }
      } else {
        const data = await res.json();
        if (!res.ok) {
          setFeedback({
            type: "error",
            text: data.error ?? "Unable to complete sync.",
          });
          setSyncProgress((prev) =>
            prev
              ? {
                  ...prev,
                  running: false,
                  percent: 100,
                  message: data.error ?? "Sync failed.",
                }
              : null
          );
        } else {
          setFeedback({
            type: "success",
            text: data.result.message,
          });
          setSyncProgress({
            running: false,
            percent: 100,
            current: data.result.packagesSynced ?? 0,
            total: data.result.packagesFound ?? 0,
            message: data.result.message,
            homeUpdatedCount: data.result.homeUpdatedCount ?? 0,
            detailUpdatedCount: data.result.detailUpdatedCount ?? 0,
            createdCount: data.result.createdCount ?? 0,
            unchangedCount: data.result.unchangedCount ?? 0,
          });
        }
      }

      await refreshSnapshot();
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while triggering package sync.",
      });
      setSyncProgress((prev) =>
        prev
          ? {
              ...prev,
              running: false,
              percent: 100,
              message: "Network error while triggering package sync.",
            }
          : null
      );
    } finally {
      setSyncingTarget(null);
    }
  }

  const isBusy = syncingTarget !== null;

  const withDetailsCount = packages.filter(
    (p) => p.datesCount > 0 || p.flightsCount > 0 || p.plansCount > 0
  ).length;
  const multiPlanCount = packages.filter((p) => p.plansCount > 1).length;
  const singlePlanCount = packages.length - multiPlanCount;

  const qPkg = pkgSearch.trim().toLowerCase();
  const filteredPackages = packages.filter((p) => {
    if (pkgPlanFilter === "MULTI" && p.plansCount <= 1) return false;
    if (pkgPlanFilter === "SINGLE" && p.plansCount > 1) return false;
    if (!qPkg) return true;
    return (
      p.title.toLowerCase().includes(qPkg) ||
      p.destinationName.toLowerCase().includes(qPkg) ||
      p.slug.toLowerCase().includes(qPkg) ||
      (p.externalId ?? "").toLowerCase().includes(qPkg)
    );
  });

  const allScopeCount = logs.filter((l) => l.syncScope === "ALL").length;
  const pkgScopeCount = logs.filter((l) => l.syncScope === "PACKAGE").length;
  const qHist = historySearch.trim().toLowerCase();
  const filteredLogs = logs.filter((l) => {
    if (historyScopeFilter !== "ALL_LOGS" && l.syncScope !== historyScopeFilter) {
      return false;
    }
    if (!qHist) return true;
    return (
      (l.message ?? "").toLowerCase().includes(qHist) ||
      (l.packageTitle ?? "").toLowerCase().includes(qHist) ||
      (l.packageSlug ?? "").toLowerCase().includes(qHist) ||
      l.sourceUrl.toLowerCase().includes(qHist) ||
      l.status.toLowerCase().includes(qHist)
    );
  });

  return (
    <div className="space-y-8">
      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Packages Stored
          </span>
          <p className="font-editorial mt-1.5 text-3xl font-semibold text-slate-900">
            {packageCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Synced homepage cards
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Details &amp; Plans Ready
          </span>
          <p className="font-editorial mt-1.5 text-3xl font-semibold text-blue-700">
            {withDetailsCount} / {packageCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Flights, hotels, dates &amp; itineraries
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Plan Configurations
          </span>
          <p className="font-editorial mt-1.5 text-3xl font-semibold text-slate-900">
            {multiPlanCount} Multi · {singlePlanCount} Std
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Combo / Saver / Popular / Premium
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Total Sync Runs
          </span>
          <p className="font-editorial mt-1.5 text-3xl font-semibold text-slate-900">
            {logs.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {allScopeCount} full · {pkgScopeCount} per-package
          </p>
        </div>
      </div>

      {/* Full Sync Control Card */}
      <div className="flex flex-col justify-between gap-6 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-[#9C7936] uppercase">
            <Database className="h-4 w-4" />
            Full Catalog + Package Details &amp; Plans Sync
          </div>
          <h2 className="font-editorial mt-2 text-3xl font-semibold text-slate-900">
            Sync All {packageCount} Packages &amp; Detail Pages
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Fetches live listings from{" "}
            <span className="font-mono text-xs text-blue-700">
              https://trustedgetaways.lovable.app/
            </span>{" "}
            and updates every package&apos;s plan tiers, flight segments,
            departure dates, connecting hub cities, hotels, add-ons, and local
            images into{" "}
            <span className="font-mono text-xs text-blue-700">
              public/images/synced/
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleRunSync()}
          disabled={isBusy}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-blue-600 px-6 py-3.5 text-xs font-semibold tracking-[0.16em] text-white uppercase shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
        >
          {syncingTarget === "__ALL__" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Syncing All Data...
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4" />
              Sync All Packages &amp; Details
            </>
          )}
        </button>
      </div>

      {syncProgress && (
        <div
          id="sync-progress-panel"
          className="overflow-hidden rounded-3xl border border-blue-200 bg-white shadow-sm"
        >
          <div className="border-b border-slate-100 bg-gradient-to-r from-slate-900 to-[#162742] px-6 py-5 text-white">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2.5">
                {syncProgress.running ? (
                  <Loader2 className="h-5 w-5 animate-spin text-amber-300" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                )}
                <div>
                  <h3 className="font-editorial text-xl font-semibold text-white">
                    {syncProgress.running
                      ? "Live Package & Detail/Plan Sync Progress"
                      : "Latest Sync Check Summary"}
                  </h3>
                  <p className="text-xs text-slate-300">
                    {syncProgress.message}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tabular-nums">
                  {syncProgress.total > 0
                    ? `${syncProgress.current} / ${syncProgress.total} packages`
                    : "Initializing"}
                </span>
                <span className="text-lg font-bold text-amber-300 tabular-nums">
                  {syncProgress.percent}%
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  syncProgress.running
                    ? "bg-gradient-to-r from-amber-400 via-blue-400 to-emerald-400"
                    : "bg-emerald-400"
                }`}
                style={{ width: `${Math.max(2, syncProgress.percent)}%` }}
              />
            </div>

            {!syncProgress.running && (
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-emerald-200">
                  Home Updated: {syncProgress.homeUpdatedCount}
                </span>
                <span className="rounded-full bg-blue-500/20 px-2.5 py-0.5 text-blue-200">
                  Details/Plans Updated: {syncProgress.detailUpdatedCount}
                </span>
                <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-indigo-200">
                  Created: {syncProgress.createdCount}
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-slate-200">
                  Up to Date: {syncProgress.unchangedCount}
                </span>
              </div>
            )}
          </div>

          {Object.keys(liveStatuses).length > 0 && (
            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto bg-slate-50/50">
              {Object.values(liveStatuses).map((item) => (
                <div
                  key={item.slug}
                  className="flex flex-col justify-between gap-2 px-6 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/journeys/${item.slug}`}
                      className="text-xs font-semibold text-slate-900 hover:text-blue-700"
                    >
                      {item.title}
                    </Link>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {item.changedFields.length > 0
                        ? `Updated: ${item.changedFields.join(" · ")}`
                        : item.message}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {renderPartBadge("Home", item.homeStatus)}
                    {renderPartBadge("Detail/Plans", item.detailStatus)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
            feedback.type === "success"
              ? "border-blue-200 bg-blue-50 text-slate-900"
              : "border-amber-300 bg-amber-50 text-amber-900"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
          ) : (
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Per-Package Details & Plan Sync Management */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 px-6 py-5 lg:flex-row lg:items-center">
          <div>
            <h3 className="font-editorial text-2xl font-semibold text-slate-900">
              Each Package Details &amp; Plan Sync Management
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Inspect synced detail/plan coverage and trigger a targeted sync for
              any individual package.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={pkgSearch}
                onChange={(e) => setPkgSearch(e.target.value)}
                placeholder="Search package or destination..."
                className="w-56 rounded-full border border-slate-200 bg-slate-50 py-1.5 pr-3.5 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-full bg-slate-100 p-1 text-[11px] font-semibold">
              {[
                { key: "ALL", label: `All (${packages.length})` },
                { key: "MULTI", label: `Multi-Plan (${multiPlanCount})` },
                { key: "SINGLE", label: `Single-Plan (${singlePlanCount})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() =>
                    setPkgPlanFilter(tab.key as "ALL" | "MULTI" | "SINGLE")
                  }
                  className={`rounded-full px-3 py-1 transition ${
                    pkgPlanFilter === tab.key
                      ? "bg-white text-blue-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredPackages.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No matching packages found.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredPackages.map((pkg) => {
              const isRowSyncing = syncingTarget === pkg.slug;
              const detailHref =
                pkg.plansCount > 1
                  ? `/journeys/${pkg.slug}?plan=${pkg.planLabels[0]?.toLowerCase().includes("combo") ? "combo" : "saver"}`
                  : `/journeys/${pkg.slug}`;

              return (
                <div
                  key={pkg.id}
                  className="flex flex-col justify-between gap-4 px-6 py-4 transition hover:bg-slate-50/70 lg:flex-row lg:items-center"
                >
                  <div className="flex min-w-0 items-start gap-4">
                    <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                      <Image
                        src={pkg.heroImage}
                        alt={pkg.title}
                        fill
                        className="object-cover"
                        sizes="96px"
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={detailHref}
                          className="text-sm font-semibold text-slate-900 transition hover:text-blue-700"
                        >
                          {pkg.title}
                        </Link>
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                          ₹{pkg.pricePerGuest.toLocaleString("en-IN")}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {pkg.destinationName}
                        </span>
                        {pkg.removedFromLive && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                            <XCircle className="h-3 w-3" />
                            Removed from Live (Hidden from Front)
                          </span>
                        )}
                      </div>

                      {/* Live Home & Detail/Plan Sync Status */}
                      {(() => {
                        const live = liveStatuses[pkg.slug];
                        if (live) {
                          return (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {renderPartBadge("Home Page", live.homeStatus)}
                              {renderPartBadge(
                                "Detail & Plan Page",
                                live.detailStatus
                              )}
                              {live.changedFields.length > 0 && (
                                <span className="text-[11px] font-medium text-emerald-700">
                                  Updated: {live.changedFields.join(", ")}
                                </span>
                              )}
                            </div>
                          );
                        }
                        return (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                              <CheckCircle2 className="h-2.5 w-2.5 text-emerald-600" />
                              Home Page: {pkg.lastSyncedAt ? "Synced" : "Pending"}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                              <CheckCircle2 className="h-2.5 w-2.5 text-blue-600" />
                              Detail &amp; Plan Page:{" "}
                              {pkg.datesCount > 0 || pkg.flightsCount > 0 || pkg.plansCount > 0
                                ? "Synced"
                                : "Pending"}
                            </span>
                          </div>
                        );
                      })()}

                      {/* Synced Detail/Plan Coverage Badges */}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${
                            pkg.plansCount > 1
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          <Layers className="h-3 w-3" />
                          {pkg.plansCount > 1
                            ? `${pkg.plansCount} Plans`
                            : "Single Plan"}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          <Calendar className="h-3 w-3 text-blue-600" />
                          {pkg.openDatesCount}/{pkg.datesCount} Dates
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          <Plane className="h-3 w-3 text-blue-600" />
                          {pkg.flightsCount} Flight Legs
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          <MapPin className="h-3 w-3 text-blue-600" />
                          {pkg.pickupCitiesCount} Cities
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          <Building2 className="h-3 w-3 text-blue-600" />
                          {pkg.hotelsCount} Hotels · {pkg.itineraryDaysCount} Days
                        </span>
                        {pkg.addonsCount > 0 && (
                          <span className="rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                            {pkg.addonsCount} Add-ons
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                        <span>
                          Last synced:{" "}
                          {pkg.lastSyncedAt
                            ? new Date(pkg.lastSyncedAt).toLocaleString()
                            : "Never"}
                        </span>
                        <Link
                          href={detailHref}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          Open Local Page →
                        </Link>
                        {pkg.sourceUrl && (
                          <a
                            href={pkg.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-600"
                          >
                            Source
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRunSync(pkg.slug)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 transition hover:border-blue-400 hover:bg-blue-100 disabled:opacity-50"
                    >
                      {isRowSyncing ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Syncing...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="h-3.5 w-3.5" />
                          Sync Details
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Complete Sync History (All Runs) */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 px-6 py-5 lg:flex-row lg:items-center">
          <div>
            <h3 className="font-editorial text-2xl font-semibold text-slate-900">
              Complete Sync History ({logs.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Full chronological log of all catalog-wide and per-package detail
              sync runs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Filter sync history..."
                className="w-52 rounded-full border border-slate-200 bg-slate-50 py-1.5 pr-3.5 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-full bg-slate-100 p-1 text-[11px] font-semibold">
              {[
                { key: "ALL_LOGS", label: `All (${logs.length})` },
                { key: "ALL", label: `Full Catalog (${allScopeCount})` },
                { key: "PACKAGE", label: `Package Detail (${pkgScopeCount})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() =>
                    setHistoryScopeFilter(
                      tab.key as "ALL_LOGS" | "ALL" | "PACKAGE"
                    )
                  }
                  className={`rounded-full px-3 py-1 transition ${
                    historyScopeFilter === tab.key
                      ? "bg-white text-blue-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No sync runs recorded matching this filter.
          </div>
        ) : (
          <div className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase ${
                        log.status === "SUCCESS"
                          ? "bg-emerald-50 text-emerald-700"
                          : log.status === "RUNNING"
                          ? "bg-slate-100 text-slate-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {log.status}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase ${
                        log.syncScope === "PACKAGE"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {log.syncScope === "PACKAGE"
                        ? "Package Details"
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
                      {new Date(log.startedAt).toLocaleString()}
                    </span>
                    <span className="text-[11px] font-medium text-slate-400">
                      ({formatDuration(log.startedAt, log.finishedAt)})
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-700">
                    {log.message ?? log.sourceUrl}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-4 text-xs font-medium text-slate-600">
                  <span>
                    {log.packagesSynced} pkg{log.packagesSynced === 1 ? "" : "s"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-blue-600">
                    <ImageIcon className="h-3.5 w-3.5" />
                    {log.imagesDownloaded} images
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Automation Instructions */}
      <div className="rounded-3xl border border-blue-100 bg-blue-50/70 p-7 text-slate-900">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-blue-700 uppercase">
          <Terminal className="h-4 w-4" />
          Run Periodically (CLI &amp; Windows Scheduler)
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Syncs all packages along with every package&apos;s plan tiers, flight
          legs, hotels, connecting cities, add-ons, and itineraries:
        </p>
        <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-800">
          npm run sync:packages
        </pre>
        <p className="mt-4 text-sm text-slate-600">
          Or schedule automatic daily sync at 6:00 AM via Windows Task Scheduler:
        </p>
        <pre className="mt-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-800">
          {`schtasks /create /tn "ElegantJourneysPackageSync" /tr "cmd /c cd /d D:\\elegant-india && npm run sync:packages" /sc daily /st 06:00 /f`}
        </pre>
      </div>
    </div>
  );
}
