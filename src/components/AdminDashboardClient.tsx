"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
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
  LayoutGrid,
  List as ListIcon,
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
  Send,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import type {
  AdminDestinationStat,
  AdminInquiryItem,
  AdminJournalArticleItem,
  AdminSubscriberItem,
} from "@/lib/admin-queries";
import type { PackageSyncSummary, SyncLogItem } from "@/lib/sync-queries";
import { AdminDestinationModal } from "@/components/AdminDestinationModal";
import { AdminJournalModal } from "@/components/AdminJournalModal";
import { AdminPackageEditorModal } from "@/components/AdminPackageEditorModal";
import { RichTextEditor } from "@/components/RichTextEditor";
import { stripHtmlTags } from "@/lib/rich-text";
import {
  computeSeatHoldExpiry,
  REMINDER_HOUR_OPTIONS,
  REMINDER_PLACEHOLDERS,
  type SeatHoldReminderConfigDTO,
  type SeatHoldReminderLogDTO,
} from "@/lib/seat-hold-reminder";
import { AdminInquiryDetailModal } from "@/components/AdminInquiryDetailModal";
import {
  calculateCommissionBreakdown,
  DEFAULT_COMMISSION_CONDITIONS,
  type CommissionCondition,
  type CommissionMode,
  type CommissionRuleDTO,
} from "@/lib/commission";
import {
  applyFlashSaleDiscount,
  DEFAULT_FLASH_SALE,
  evaluateFlashSaleStatus,
  formatCountdownParts,
  type FlashSaleDiscountType,
  type FlashSaleDTO,
  type FlashSaleScheduleMode,
  type FlashSaleTargetScope,
} from "@/lib/flash-sale";

type AdminTab =
  | "overview"
  | "inquiries"
  | "packages"
  | "commission"
  | "flash-sale"
  | "sync"
  | "destinations"
  | "journal"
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
  destinations: initialDestinations,
  initialJournalArticles,
  subscribers,
  reviewsCount,
  journalCount,
  initialCommissionRule,
  initialFlashSale,
  initialSeatHoldReminderConfig,
  initialSeatHoldReminderLogs,
}: {
  adminEmail: string;
  initialPackages: PackageSyncSummary[];
  initialLogs: SyncLogItem[];
  initialInquiries: AdminInquiryItem[];
  destinations: AdminDestinationStat[];
  initialJournalArticles: AdminJournalArticleItem[];
  subscribers: AdminSubscriberItem[];
  reviewsCount: number;
  journalCount: number;
  initialCommissionRule: CommissionRuleDTO;
  initialFlashSale: FlashSaleDTO;
  initialSeatHoldReminderConfig: SeatHoldReminderConfigDTO;
  initialSeatHoldReminderLogs: SeatHoldReminderLogDTO[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [packages, setPackages] = useState(initialPackages);
  const [logs, setLogs] = useState(initialLogs);
  const [inquiries, setInquiries] = useState(initialInquiries);
  const [destinations, setDestinations] = useState<AdminDestinationStat[]>(
    initialDestinations
  );
  const [journalArticles, setJournalArticles] = useState<
    AdminJournalArticleItem[]
  >(initialJournalArticles);
  const [editingDestination, setEditingDestination] = useState<
    AdminDestinationStat | "NEW" | null
  >(null);
  const [deletingDestinationId, setDeletingDestinationId] = useState<
    string | null
  >(null);
  const [editingJournal, setEditingJournal] = useState<
    AdminJournalArticleItem | "NEW" | null
  >(null);
  const [deletingJournalId, setDeletingJournalId] = useState<string | null>(
    null
  );
  const [reminderConfig, setReminderConfig] =
    useState<SeatHoldReminderConfigDTO>(initialSeatHoldReminderConfig);
  const [reminderLogs, setReminderLogs] = useState<SeatHoldReminderLogDTO[]>(
    initialSeatHoldReminderLogs
  );
  const [showReminderPanel, setShowReminderPanel] = useState(false);
  const [savingReminderConfig, setSavingReminderConfig] = useState(false);
  const [sendingReminderId, setSendingReminderId] = useState<string | null>(
    null
  );
  const [runningAutoReminders, setRunningAutoReminders] = useState(false);
  const [customReminderHourInput, setCustomReminderHourInput] = useState("");
  const [reminderNowMs] = useState<number>(() => Date.now());
  const [commissionRule, setCommissionRule] = useState<CommissionRuleDTO>(
    initialCommissionRule
  );
  const [savingCommission, setSavingCommission] = useState(false);
  const [flashSale, setFlashSale] = useState<FlashSaleDTO>(initialFlashSale);
  const [savingFlashSale, setSavingFlashSale] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [flashNowMs, setFlashNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (activeTab !== "flash-sale") return;
    const timer = window.setInterval(() => setFlashNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [activeTab]);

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
  const [pkgViewMode, setPkgViewMode] = useState<"list" | "grid">("list");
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

  async function handleSaveFlashSale(nextRule?: FlashSaleDTO) {
    const payload = nextRule ?? flashSale;
    setSavingFlashSale(true);
    setToast(null);
    try {
      const res = await fetch("/api/admin/flash-sale", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        flashSale?: FlashSaleDTO;
        error?: string;
      };
      if (!res.ok || !data.flashSale) {
        setToast({
          type: "error",
          text: data.error ?? `Failed to save Flash Sale (HTTP ${res.status}).`,
        });
        return;
      }
      setFlashSale(data.flashSale);
      setToast({
        type: "success",
        text: data.flashSale.enabled
          ? "Flash Sale configuration saved & published."
          : "Flash Sale saved (Currently Paused).",
      });
      router.refresh();
    } catch (err) {
      setToast({
        type: "error",
        text:
          err instanceof Error
            ? `Network error saving Flash Sale: ${err.message}`
            : "Network error saving Flash Sale.",
      });
    } finally {
      setSavingFlashSale(false);
    }
  }

  async function handleUploadFlashBanner(file: File) {
    setUploadingBanner(true);
    setToast(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        setToast({
          type: "error",
          text: data.error ?? "Failed to upload banner image.",
        });
        return;
      }
      setFlashSale((prev) => ({ ...prev, bannerImage: data.url! }));
      setToast({
        type: "success",
        text: "Flash Sale banner uploaded! Click 'Save Flash Sale' to publish.",
      });
    } catch (err) {
      setToast({
        type: "error",
        text:
          err instanceof Error
            ? `Banner upload failed: ${err.message}`
            : "Banner upload failed.",
      });
    } finally {
      setUploadingBanner(false);
    }
  }

  async function handleDeleteDestination(dest: AdminDestinationStat) {
    if (
      !window.confirm(
        `Delete destination "${dest.name}"? This cannot be undone.`
      )
    ) {
      return;
    }
    setDeletingDestinationId(dest.id);
    setToast(null);
    try {
      const res = await fetch(`/api/admin/destinations/${dest.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setToast({
          type: "error",
          text: data.error ?? "Failed to delete destination.",
        });
        return;
      }
      setDestinations((prev) => prev.filter((item) => item.id !== dest.id));
      setToast({
        type: "success",
        text: `Destination "${dest.name}" deleted.`,
      });
      router.refresh();
    } finally {
      setDeletingDestinationId(null);
    }
  }

  async function handleDeleteJournal(article: AdminJournalArticleItem) {
    if (
      !window.confirm(
        `Delete journal article "${article.title}"? This cannot be undone.`
      )
    ) {
      return;
    }
    setDeletingJournalId(article.id);
    setToast(null);
    try {
      const res = await fetch(`/api/admin/journal/${article.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setToast({
          type: "error",
          text: data.error ?? "Failed to delete journal article.",
        });
        return;
      }
      setJournalArticles((prev) =>
        prev.filter((item) => item.id !== article.id)
      );
      setToast({
        type: "success",
        text: `Journal article "${article.title}" deleted.`,
      });
      router.refresh();
    } finally {
      setDeletingJournalId(null);
    }
  }

  async function handleSaveReminderConfig(
    nextConfig?: SeatHoldReminderConfigDTO
  ) {
    const payload = nextConfig ?? reminderConfig;
    setSavingReminderConfig(true);
    setToast(null);
    try {
      const res = await fetch("/api/admin/seat-hold-reminders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        config?: SeatHoldReminderConfigDTO;
        error?: string;
      };
      if (!res.ok || !data.config) {
        setToast({
          type: "error",
          text: data.error ?? "Failed to save reminder settings.",
        });
        return;
      }
      setReminderConfig(data.config);
      setToast({
        type: "success",
        text: data.config.autoEnabled
          ? `Reminder mail saved & Auto-Send enabled (${data.config.triggerHoursBefore
              .map((h) => `${h}h`)
              .join(", ")} before expiry).`
          : "Reminder mail template saved (Auto-Send paused).",
      });
    } finally {
      setSavingReminderConfig(false);
    }
  }

  async function handleSendManualReminder(inq: AdminInquiryItem) {
    setSendingReminderId(inq.id);
    setToast(null);
    try {
      const res = await fetch("/api/admin/seat-hold-reminders/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inquiryId: inq.id }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        log?: SeatHoldReminderLogDTO;
        error?: string;
      };
      if (!res.ok || !data.log) {
        setToast({
          type: "error",
          text: data.error ?? "Failed to send reminder email.",
        });
        return;
      }
      setReminderLogs((prev) => [data.log!, ...prev]);
      setToast({
        type: "success",
        text: `24h Seat Hold reminder sent to ${inq.email} (${inq.referenceCode}).`,
      });
    } finally {
      setSendingReminderId(null);
    }
  }

  async function handleRunAutoReminders() {
    setRunningAutoReminders(true);
    setToast(null);
    try {
      const res = await fetch("/api/admin/seat-hold-reminders/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runAuto: true }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        checked?: number;
        sent?: number;
        skippedReason?: string;
        logs?: SeatHoldReminderLogDTO[];
        error?: string;
      };
      if (!res.ok) {
        setToast({
          type: "error",
          text: data.error ?? "Failed to run auto-reminder check.",
        });
        return;
      }
      if (data.logs && data.logs.length > 0) {
        setReminderLogs((prev) => [...data.logs!, ...prev]);
      }
      setToast({
        type: "success",
        text: data.skippedReason
          ? data.skippedReason
          : `Checked ${data.checked ?? 0} active 24h seat hold(s) · Sent ${data.sent ?? 0} reminder email(s).`,
      });
    } finally {
      setRunningAutoReminders(false);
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
          key: "flash-sale",
          label: "Flash Sale",
          hint: "Timed discounts & banner",
          icon: Zap,
          iconBox: "bg-rose-500/15 text-rose-300",
          activeIconBox: "bg-rose-500 text-white",
          badge: flashSale.enabled ? "Active" : "Off",
          badgeTone: flashSale.enabled ? "rose" : "neutral",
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
      ],
    },
    {
      groupLabel: "Content & Audience",
      items: [
        {
          key: "destinations",
          label: "Destinations Manager",
          hint: "Edit /destinations page",
          icon: Globe2,
          iconBox: "bg-teal-500/15 text-teal-300",
          activeIconBox: "bg-teal-500 text-white",
          badge: destinations.length,
        },
        {
          key: "journal",
          label: "Travel Journal",
          hint: "Edit /journal articles",
          icon: FileText,
          iconBox: "bg-amber-500/15 text-amber-300",
          activeIconBox: "bg-amber-500 text-white",
          badge: journalArticles.length,
        },
        {
          key: "audience",
          label: "Subscribers",
          hint: "Newsletter & reviews",
          icon: Mail,
          iconBox: "bg-sky-500/15 text-sky-300",
          activeIconBox: "bg-sky-500 text-white",
          badge: subscribers.length,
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
              onClick={() => setActiveTab("sync")}
              title="View full sync history"
              className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-left text-[11px] transition hover:border-blue-300 hover:bg-blue-50/50 md:inline-flex"
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  logs[0]?.status === "SUCCESS"
                    ? "bg-emerald-500"
                    : logs[0]?.status === "FAILED"
                    ? "bg-rose-500"
                    : logs[0]
                    ? "animate-pulse bg-amber-500"
                    : "bg-slate-400"
                }`}
              />
              <div className="leading-tight">
                <span className="block font-semibold text-slate-800">
                  {logs[0]
                    ? `Last Sync: ${formatAdminDateTime(logs[0].startedAt)}`
                    : "Last Sync: Not run yet"}
                </span>
                {logs[0] && (
                  <span className="block text-[10px] text-slate-500">
                    {logs[0].syncScope === "ALL"
                      ? "Full Catalog"
                      : logs[0].packageTitle || logs[0].packageSlug || "Package"}{" "}
                    · {logs[0].packagesSynced}/{logs[0].packagesFound} synced ·{" "}
                    <span
                      className={
                        logs[0].status === "SUCCESS"
                          ? "font-semibold text-emerald-700"
                          : logs[0].status === "FAILED"
                          ? "font-semibold text-rose-600"
                          : "font-semibold text-amber-700"
                      }
                    >
                      {logs[0].status}
                    </span>
                  </span>
                )}
              </div>
            </button>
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
                    targetTab: "packages" as AdminTab,
                    actionLabel: "Open Packages & Plans",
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
                    targetTab: "inquiries" as AdminTab,
                    actionLabel: "Open Seat Holds & Leads",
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
                    targetTab: "sync" as AdminTab,
                    actionLabel: "Open Sync History",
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
                    targetTab: "audience" as AdminTab,
                    actionLabel: "Open Destinations & Content",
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
                    <button
                      key={kpi.label}
                      type="button"
                      onClick={() => setActiveTab(kpi.targetTab)}
                      className={`group rounded-2xl border p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${kpi.cardClass}`}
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
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className={`text-xs ${kpi.subClass}`}>{kpi.sub}</p>
                        <span
                          className={`inline-flex items-center gap-0.5 text-[11px] font-semibold opacity-75 transition group-hover:translate-x-0.5 group-hover:opacity-100 ${kpi.labelClass}`}
                        >
                          View →
                        </span>
                      </div>
                    </button>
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

                {/* 24h Seat Hold Reminder Auto-Schedule & Mail Editor */}
                <div className="mt-4 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-[#FFFDF9] via-white to-amber-50/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-900">
                        <Bell className="h-3.5 w-3.5 text-amber-700" />
                        24h Seat Hold Reminder Mail
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          reminderConfig.autoEnabled
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {reminderConfig.autoEnabled
                          ? `Auto-Send ON (${
                              reminderConfig.triggerHoursBefore.length > 0
                                ? reminderConfig.triggerHoursBefore
                                    .map((h) => `${h}h`)
                                    .join(", ")
                                : "No hours"
                            } before expiry)`
                          : "Auto-Send Paused (Manual only)"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={runningAutoReminders}
                        onClick={handleRunAutoReminders}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-50 disabled:opacity-50"
                      >
                        {runningAutoReminders ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        Run Auto-Check Now
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowReminderPanel((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3250] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#15243B]"
                      >
                        <Pencil className="h-3 w-3" />
                        {showReminderPanel
                          ? "Hide Mail & Timing"
                          : "Edit Mail & Timing"}
                      </button>
                    </div>
                  </div>

                  {showReminderPanel && (
                    <div className="mt-4 space-y-4 border-t border-amber-200/70 pt-4">
                      <div className="grid gap-4 lg:grid-cols-12">
                        {/* Left: Auto-Send & Hours Before */}
                        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4">
                          <label className="flex cursor-pointer items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              Enable Auto-Reminder
                            </span>
                            <input
                              type="checkbox"
                              checked={reminderConfig.autoEnabled}
                              onChange={(e) =>
                                setReminderConfig((prev) => ({
                                  ...prev,
                                  autoEnabled: e.target.checked,
                                }))
                              }
                              className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                            />
                          </label>

                          <div>
                            <p className="text-[11px] font-semibold text-slate-600">
                              Send automatically before 24h expiry:
                            </p>
                            <div className="mt-2 space-y-2">
                              {Array.from(
                                new Set([
                                  ...REMINDER_HOUR_OPTIONS,
                                  ...reminderConfig.triggerHoursBefore,
                                ])
                              )
                                .sort((a, b) => b - a)
                                .map((hrs) => {
                                  const checked =
                                    reminderConfig.triggerHoursBefore.includes(
                                      hrs
                                    );
                                  const isPreset = (
                                    REMINDER_HOUR_OPTIONS as readonly number[]
                                  ).includes(hrs);
                                  return (
                                    <label
                                      key={hrs}
                                      className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                                        checked
                                          ? "border-amber-400 bg-amber-50 text-amber-950"
                                          : "border-slate-200 bg-slate-50 text-slate-600"
                                      }`}
                                    >
                                      <span>
                                        Before {hrs}{" "}
                                        {hrs === 1 ? "Hour" : "Hours"}
                                        {!isPreset && (
                                          <span className="ml-1.5 rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-bold text-blue-700 uppercase">
                                            Custom
                                          </span>
                                        )}
                                      </span>
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(e) =>
                                          setReminderConfig((prev) => ({
                                            ...prev,
                                            triggerHoursBefore: e.target.checked
                                              ? [
                                                  ...prev.triggerHoursBefore,
                                                  hrs,
                                                ].sort((a, b) => b - a)
                                              : prev.triggerHoursBefore.filter(
                                                  (x) => x !== hrs
                                                ),
                                          }))
                                        }
                                        className="h-4 w-4 rounded border-slate-300 text-amber-600"
                                      />
                                    </label>
                                  );
                                })}
                            </div>

                            <div className="mt-3 flex items-center gap-1.5">
                              <input
                                type="number"
                                min={1}
                                max={23}
                                value={customReminderHourInput}
                                onChange={(e) =>
                                  setCustomReminderHourInput(e.target.value)
                                }
                                placeholder="Custom hrs (1-23)"
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const parsed = Number.parseInt(
                                    customReminderHourInput,
                                    10
                                  );
                                  if (
                                    !Number.isFinite(parsed) ||
                                    parsed < 1 ||
                                    parsed > 23
                                  ) {
                                    setToast({
                                      type: "error",
                                      text: "Enter a custom hour between 1 and 23.",
                                    });
                                    return;
                                  }
                                  setReminderConfig((prev) => ({
                                    ...prev,
                                    triggerHoursBefore: Array.from(
                                      new Set([
                                        ...prev.triggerHoursBefore,
                                        parsed,
                                      ])
                                    ).sort((a, b) => b - a),
                                  }));
                                  setCustomReminderHourInput("");
                                }}
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1E3250] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#15243B]"
                              >
                                <Plus className="h-3 w-3" />
                                Add
                              </button>
                            </div>
                          </div>

                          <p className="text-[11px] leading-relaxed text-slate-500">
                            Server cron endpoint:{" "}
                            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-800">
                              /api/cron/seat-hold-reminders
                            </code>
                          </p>
                        </div>

                        {/* Right: Editable Mail Subject & Rich Content */}
                        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-8">
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                              Email Subject
                            </label>
                            <input
                              type="text"
                              value={reminderConfig.emailSubject}
                              onChange={(e) =>
                                setReminderConfig((prev) => ({
                                  ...prev,
                                  emailSubject: e.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                            />
                          </div>

                          <div>
                            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                              <label className="text-xs font-semibold text-slate-700">
                                Email Content (Formatted)
                              </label>
                              <div className="flex flex-wrap gap-1">
                                {REMINDER_PLACEHOLDERS.map((ph) => (
                                  <button
                                    key={ph.key}
                                    type="button"
                                    title={ph.desc}
                                    onClick={() =>
                                      setReminderConfig((prev) => ({
                                        ...prev,
                                        emailBody: `${prev.emailBody} ${ph.key}`,
                                      }))
                                    }
                                    className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                                  >
                                    +{ph.key}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <RichTextEditor
                              value={reminderConfig.emailBody}
                              onChange={(html) =>
                                setReminderConfig((prev) => ({
                                  ...prev,
                                  emailBody: html,
                                }))
                              }
                              minHeightClass="min-h-[140px]"
                            />
                          </div>

                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={savingReminderConfig}
                              onClick={() => handleSaveReminderConfig()}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60"
                            >
                              {savingReminderConfig ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Save className="h-3.5 w-3.5" />
                              )}
                              {savingReminderConfig
                                ? "Saving..."
                                : "Save Reminder Settings"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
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
                    const holdExpiry = isHold
                      ? computeSeatHoldExpiry(inq.createdAt, reminderNowMs)
                      : null;
                    const rowReminders = isHold
                      ? reminderLogs.filter((l) => l.inquiryId === inq.id)
                      : [];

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
                            {isHold && holdExpiry && (
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                                  holdExpiry.isExpired
                                    ? "border-slate-200 bg-slate-100 text-slate-500"
                                    : holdExpiry.remainingHoursExact <= 5
                                    ? "border-rose-200 bg-rose-50 text-rose-700"
                                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                                }`}
                              >
                                {holdExpiry.isExpired
                                  ? "24h Expired"
                                  : `${holdExpiry.hoursLeftLabel} left`}
                              </span>
                            )}
                            {rowReminders.length > 0 && (
                              <span className="rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                                {rowReminders.length} reminder
                                {rowReminders.length === 1 ? "" : "s"} sent
                              </span>
                            )}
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
                          {isHold && (
                            <button
                              type="button"
                              disabled={sendingReminderId === inq.id}
                              onClick={() => handleSendManualReminder(inq)}
                              title="Send 24h Seat Hold reminder email now"
                              className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
                            >
                              {sendingReminderId === inq.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Send className="h-3 w-3" />
                              )}
                              <span>Send Reminder</span>
                            </button>
                          )}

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

                    {/* Grid / List View Switcher */}
                    <div className="flex gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-medium">
                      <button
                        type="button"
                        onClick={() => setPkgViewMode("list")}
                        title="List View"
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                          pkgViewMode === "list"
                            ? "bg-[#1E3250] text-white shadow-2xs"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        <ListIcon className="h-3.5 w-3.5" />
                        <span>List</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPkgViewMode("grid")}
                        title="Grid View"
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                          pkgViewMode === "grid"
                            ? "bg-[#1E3250] text-white shadow-2xs"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        <LayoutGrid className="h-3.5 w-3.5" />
                        <span>Grid</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {filteredPackages.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  No packages match the selected search or filters.
                </div>
              ) : pkgViewMode === "grid" ? (
                <div className="grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredPackages.map((pkg) => {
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
                    const bd = commissionRule.enabled
                      ? calculateCommissionBreakdown(
                          pkg.pricePerGuest,
                          commissionRule
                        )
                      : null;

                    return (
                      <div
                        key={pkg.id}
                        className={`flex flex-col overflow-hidden rounded-2xl border shadow-2xs transition hover:shadow-md ${
                          pkg.removedFromLive
                            ? "border-rose-200 bg-rose-50/40"
                            : pkg.isVisibleOnFront
                            ? "border-slate-200 bg-white"
                            : "border-amber-200 bg-amber-50/30"
                        }`}
                      >
                        <div className="relative h-40 w-full bg-slate-200">
                          <Image
                            src={pkg.heroImage}
                            alt={pkg.title}
                            fill
                            className={`object-cover ${
                              pkg.isVisibleOnFront ? "" : "opacity-65 grayscale"
                            }`}
                            sizes="(max-width: 768px) 100vw, 33vw"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold shadow-xs ${
                                pkg.frontVisibilityReason === "removed_from_live"
                                  ? "bg-rose-600 text-white"
                                  : pkg.isVisibleOnFront
                                  ? pkg.frontVisibilityReason === "shown_override"
                                    ? "bg-blue-600 text-white"
                                    : "bg-emerald-600 text-white"
                                  : "bg-amber-500 text-white"
                              }`}
                            >
                              {pkg.frontVisibilityReason ===
                              "removed_from_live"
                                ? "Removed from Live"
                                : pkg.frontVisibilityReason === "hidden_low_seats"
                                ? `Auto-Hidden (${pkg.seatsLeft} seats)`
                                : pkg.frontVisibilityReason === "hidden_manual"
                                ? "Hidden"
                                : pkg.frontVisibilityReason === "shown_override"
                                ? `Shown Override (${pkg.seatsLeft})`
                                : "Live"}
                            </span>
                            {pkg.paymentCancellationLocked && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950 shadow-xs">
                                <Lock className="h-2.5 w-2.5" />
                                Locked
                              </span>
                            )}
                          </div>
                          <div className="absolute right-2.5 bottom-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-white/95 px-2 py-0.5 text-[11px] font-bold text-slate-900 shadow-xs">
                              Base ₹{pkg.pricePerGuest.toLocaleString("en-IN")}
                            </span>
                            {bd && (
                              <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-xs">
                                Sell ₹{bd.finalPrice.toLocaleString("en-IN")}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-4">
                          <div>
                            <Link
                              href={href}
                              target="_blank"
                              className="line-clamp-2 text-sm font-bold text-slate-900 hover:text-[#1E3250] hover:underline"
                            >
                              {pkg.title}
                            </Link>

                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold">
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
                                <CalendarCheck className="h-3 w-3" />
                                {pkg.openDatesCount}/{pkg.datesCount} Dates (
                                {pkg.seatsLeft} seats)
                              </span>
                            </div>
                          </div>

                          <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                            <button
                              type="button"
                              onClick={() => handleToggleFrontShow(pkg)}
                              disabled={rowToggling || pkg.removedFromLive}
                              className={`inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold shadow-2xs transition disabled:cursor-not-allowed ${
                                pkg.removedFromLive
                                  ? "border border-rose-200 bg-rose-100 text-rose-800 opacity-90"
                                  : pkg.isVisibleOnFront
                                  ? "bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                                  : "bg-rose-500 text-white hover:bg-rose-600 disabled:opacity-50"
                              }`}
                            >
                              {rowToggling ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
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
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 text-[11px] font-semibold text-sky-700 transition hover:bg-sky-100"
                              >
                                <span>View</span>
                                <ExternalLink className="h-3 w-3" />
                              </Link>
                            )}

                            <button
                              type="button"
                              onClick={() => handleTriggerSync(pkg.slug)}
                              disabled={syncingTarget !== null}
                              className="ml-auto inline-flex h-7 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                            >
                              {rowSyncing ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <RefreshCw className="h-3 w-3" />
                              )}
                              <span>{rowSyncing ? "Syncing" : "Sync"}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredPackages.map((pkg) => {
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
                  })}
                </div>
              )}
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

          {/* TAB: FLASH SALE */}
          {activeTab === "flash-sale" && (
            <div className="space-y-6">
              {(() => {
                const evalNow = evaluateFlashSaleStatus(flashSale, flashNowMs);
                const targetMs = evalNow.activeEndsAtMs ?? evalNow.nextStartsAtMs ?? 0;
                const countdown = formatCountdownParts(Math.max(0, targetMs - flashNowMs));
                const weekdayOptions = [
                  { idx: 0, label: "Sun" },
                  { idx: 1, label: "Mon" },
                  { idx: 2, label: "Tue" },
                  { idx: 3, label: "Wed" },
                  { idx: 4, label: "Thu" },
                  { idx: 5, label: "Fri" },
                  { idx: 6, label: "Sat" },
                ];

                return (
                  <>
                    <div className="overflow-hidden rounded-3xl border border-rose-200/80 bg-white shadow-sm">
                      <div className="flex flex-col justify-between gap-4 bg-gradient-to-r from-[#2A0E1C] via-[#4C142B] to-[#1E3250] p-6 text-white lg:flex-row lg:items-center">
                        <div>
                          <div className="inline-flex items-center gap-2 rounded-full bg-rose-500/25 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-200">
                            <Zap className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                            Flash Sale &amp; Timed Promotions
                          </div>
                          <h2 className="mt-2 font-editorial text-2xl font-semibold text-white">
                            Manage Flash Sale Banner &amp; Discounts
                          </h2>
                          <p className="mt-1 text-xs text-slate-300">
                            Run instant percentage or flat INR discounts on a specific date range or recurring weekly window (e.g. Sunday 6 PM – 8 PM IST).
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                              evalNow.isActiveNow
                                ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
                                : evalNow.isUpcomingTeaser
                                ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40"
                                : "bg-slate-700/80 text-slate-300"
                            }`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${
                                evalNow.isActiveNow
                                  ? "animate-ping bg-emerald-400"
                                  : evalNow.isUpcomingTeaser
                                  ? "bg-amber-300"
                                  : "bg-slate-400"
                              }`}
                            />
                            {evalNow.isActiveNow
                              ? "LIVE ON STOREFRONT"
                              : evalNow.isUpcomingTeaser
                              ? "SCHEDULED / TEASER"
                              : "PAUSED / INACTIVE"}
                          </span>

                          <button
                            type="button"
                            disabled={savingFlashSale}
                            onClick={() =>
                              handleSaveFlashSale({
                                ...flashSale,
                                enabled: !flashSale.enabled,
                              })
                            }
                            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition disabled:opacity-60 ${
                              flashSale.enabled
                                ? "bg-slate-700 text-slate-200 hover:bg-slate-600"
                                : "bg-emerald-500 text-white hover:bg-emerald-600"
                            }`}
                          >
                            {flashSale.enabled ? "Pause Flash Sale" : "Activate Now"}
                          </button>

                          <button
                            type="button"
                            disabled={savingFlashSale}
                            onClick={() =>
                              handleSaveFlashSale({
                                ...flashSale,
                                enabled: true,
                              })
                            }
                            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#D92B4B] to-[#B08434] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
                          >
                            {savingFlashSale ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Save className="h-3.5 w-3.5" />
                            )}
                            {savingFlashSale
                              ? "Saving..."
                              : flashSale.enabled
                              ? "Save Flash Sale"
                              : "Save & Activate Flash Sale"}
                          </button>
                        </div>
                      </div>

                      <div className="grid gap-6 p-6 lg:grid-cols-12">
                        {/* Left Column: Discount & Schedule */}
                        <div className="space-y-6 lg:col-span-7">
                          {/* Discount Config */}
                          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                            <h3 className="text-sm font-bold text-slate-900">
                              1. Discount Rule
                            </h3>
                            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                              <div>
                                <label className="text-xs font-semibold text-slate-600">
                                  Discount Type
                                </label>
                                <div className="mt-1.5 grid grid-cols-2 gap-2">
                                  {(
                                    [
                                      { key: "PERCENT", label: "Percentage (%)" },
                                      { key: "FLAT", label: "Flat INR (₹)" },
                                    ] as {
                                      key: FlashSaleDiscountType;
                                      label: string;
                                    }[]
                                  ).map((opt) => (
                                    <button
                                      key={opt.key}
                                      type="button"
                                      onClick={() =>
                                        setFlashSale((prev) => ({
                                          ...prev,
                                          discountType: opt.key,
                                        }))
                                      }
                                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                                        flashSale.discountType === opt.key
                                          ? "border-rose-500 bg-rose-50 text-rose-700"
                                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div>
                                <label className="text-xs font-semibold text-slate-600">
                                  {flashSale.discountType === "PERCENT"
                                    ? "Discount Percentage (%)"
                                    : "Flat Discount Amount (₹ per adult)"}
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={flashSale.discountType === "PERCENT" ? 90 : 500000}
                                  value={flashSale.discountValue}
                                  onChange={(e) =>
                                    setFlashSale((prev) => ({
                                      ...prev,
                                      discountValue: Math.max(
                                        0,
                                        Number(e.target.value) || 0
                                      ),
                                    }))
                                  }
                                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-rose-400 focus:outline-none"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Schedule Config */}
                          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-sm font-bold text-slate-900">
                                2. Schedule &amp; Timing (IST)
                              </h3>
                              <button
                                type="button"
                                onClick={() =>
                                  setFlashSale((prev) => ({
                                    ...prev,
                                    scheduleMode: "WEEKLY_WINDOW",
                                    daysOfWeek: [0],
                                    startTime: "18:00",
                                    endTime: "20:00",
                                    showUpcomingTeaser: true,
                                    title: "Sunday Evening Flash Sale",
                                    subtitle:
                                      "2-hour exclusive window every Sunday 6 PM – 8 PM IST on select luxury departures.",
                                  }))
                                }
                                className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                              >
                                Preset: Sunday 6 PM – 8 PM
                              </button>
                            </div>

                            <div className="mt-3 grid grid-cols-3 gap-2">
                              {(
                                [
                                  { key: "WEEKLY_WINDOW", label: "Day & Time Window" },
                                  { key: "DATE_RANGE", label: "Specific Dates" },
                                  { key: "ALWAYS", label: "Always Active" },
                                ] as {
                                  key: FlashSaleScheduleMode;
                                  label: string;
                                }[]
                              ).map((mode) => (
                                <button
                                  key={mode.key}
                                  type="button"
                                  onClick={() =>
                                    setFlashSale((prev) => ({
                                      ...prev,
                                      scheduleMode: mode.key,
                                    }))
                                  }
                                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                                    flashSale.scheduleMode === mode.key
                                      ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                  }`}
                                >
                                  {mode.label}
                                </button>
                              ))}
                            </div>

                            {flashSale.scheduleMode === "WEEKLY_WINDOW" && (
                              <div className="mt-4 space-y-3">
                                <div>
                                  <label className="text-xs font-semibold text-slate-600">
                                    Active Days of Week
                                  </label>
                                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                                    {weekdayOptions.map((d) => {
                                      const active = flashSale.daysOfWeek.includes(
                                        d.idx
                                      );
                                      return (
                                        <button
                                          key={d.idx}
                                          type="button"
                                          onClick={() =>
                                            setFlashSale((prev) => {
                                              const exists =
                                                prev.daysOfWeek.includes(d.idx);
                                              const nextDays = exists
                                                ? prev.daysOfWeek.filter(
                                                    (x) => x !== d.idx
                                                  )
                                                : [...prev.daysOfWeek, d.idx].sort(
                                                    (a, b) => a - b
                                                  );
                                              return {
                                                ...prev,
                                                daysOfWeek:
                                                  nextDays.length > 0
                                                    ? nextDays
                                                    : [d.idx],
                                              };
                                            })
                                          }
                                          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                                            active
                                              ? "bg-[#1E3250] text-white"
                                              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                                          }`}
                                        >
                                          {d.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="text-xs font-semibold text-slate-600">
                                      Start Time (IST)
                                    </label>
                                    <input
                                      type="time"
                                      value={flashSale.startTime}
                                      onChange={(e) =>
                                        setFlashSale((prev) => ({
                                          ...prev,
                                          startTime: e.target.value,
                                        }))
                                      }
                                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-xs font-semibold text-slate-600">
                                      End Time (IST)
                                    </label>
                                    <input
                                      type="time"
                                      value={flashSale.endTime}
                                      onChange={(e) =>
                                        setFlashSale((prev) => ({
                                          ...prev,
                                          endTime: e.target.value,
                                        }))
                                      }
                                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                                    />
                                  </div>
                                </div>
                              </div>
                            )}

                            {flashSale.scheduleMode === "DATE_RANGE" && (
                              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                  <label className="text-xs font-semibold text-slate-600">
                                    Start Date &amp; Time
                                  </label>
                                  <input
                                    type="datetime-local"
                                    value={
                                      flashSale.startAt
                                        ? flashSale.startAt.slice(0, 16)
                                        : ""
                                    }
                                    onChange={(e) =>
                                      setFlashSale((prev) => ({
                                        ...prev,
                                        startAt: e.target.value
                                          ? new Date(e.target.value).toISOString()
                                          : null,
                                      }))
                                    }
                                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                                  />
                                </div>
                                <div>
                                  <label className="text-xs font-semibold text-slate-600">
                                    End Date &amp; Time
                                  </label>
                                  <input
                                    type="datetime-local"
                                    value={
                                      flashSale.endAt
                                        ? flashSale.endAt.slice(0, 16)
                                        : ""
                                    }
                                    onChange={(e) =>
                                      setFlashSale((prev) => ({
                                        ...prev,
                                        endAt: e.target.value
                                          ? new Date(e.target.value).toISOString()
                                          : null,
                                      }))
                                    }
                                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                                  />
                                </div>
                              </div>
                            )}

                            <label className="mt-4 flex items-center gap-2 text-xs font-medium text-slate-700">
                              <input
                                type="checkbox"
                                checked={flashSale.showUpcomingTeaser}
                                onChange={(e) =>
                                  setFlashSale((prev) => ({
                                    ...prev,
                                    showUpcomingTeaser: e.target.checked,
                                  }))
                                }
                                className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                              />
                              Show Home Banner countdown teaser before the sale starts
                            </label>
                          </div>

                          {/* Target Packages */}
                          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                            <h3 className="text-sm font-bold text-slate-900">
                              3. Target Packages
                            </h3>
                            <div className="mt-2.5 flex gap-2">
                              {(
                                [
                                  { key: "ALL", label: "All Storefront Packages" },
                                  {
                                    key: "SELECTED",
                                    label: `Selected Packages (${flashSale.packageSlugs.length})`,
                                  },
                                ] as {
                                  key: FlashSaleTargetScope;
                                  label: string;
                                }[]
                              ).map((s) => (
                                <button
                                  key={s.key}
                                  type="button"
                                  onClick={() =>
                                    setFlashSale((prev) => ({
                                      ...prev,
                                      targetScope: s.key,
                                    }))
                                  }
                                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                                    flashSale.targetScope === s.key
                                      ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                                      : "border-slate-200 bg-white text-slate-600"
                                  }`}
                                >
                                  {s.label}
                                </button>
                              ))}
                            </div>

                            {flashSale.targetScope === "SELECTED" && (
                              <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2.5">
                                {packages.map((p) => {
                                  const checked = flashSale.packageSlugs.includes(
                                    p.slug
                                  );
                                  return (
                                    <label
                                      key={p.id}
                                      className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50"
                                    >
                                      <span className="flex items-center gap-2 font-medium text-slate-800">
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={(e) =>
                                            setFlashSale((prev) => ({
                                              ...prev,
                                              packageSlugs: e.target.checked
                                                ? [...prev.packageSlugs, p.slug]
                                                : prev.packageSlugs.filter(
                                                    (slug) => slug !== p.slug
                                                  ),
                                            }))
                                          }
                                          className="h-3.5 w-3.5 rounded border-slate-300 text-rose-600"
                                        />
                                        {p.title}
                                      </span>
                                      <span className="text-[11px] text-slate-400">
                                        {p.destinationName}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right Column: Banner Copy, Image Upload & Live Preview */}
                        <div className="space-y-6 lg:col-span-5">
                          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                            <h3 className="text-sm font-bold text-slate-900">
                              4. Home Banner Copy &amp; Artwork
                            </h3>
                            <div className="mt-3 space-y-3">
                              <div>
                                <label className="text-xs font-semibold text-slate-600">
                                  Banner Badge Pill
                                </label>
                                <input
                                  type="text"
                                  value={flashSale.badgeText}
                                  onChange={(e) =>
                                    setFlashSale((prev) => ({
                                      ...prev,
                                      badgeText: e.target.value,
                                    }))
                                  }
                                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                                />
                              </div>

                              <div>
                                <label className="text-xs font-semibold text-slate-600">
                                  Banner Headline
                                </label>
                                <input
                                  type="text"
                                  value={flashSale.title}
                                  onChange={(e) =>
                                    setFlashSale((prev) => ({
                                      ...prev,
                                      title: e.target.value,
                                    }))
                                  }
                                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
                                />
                              </div>

                              <div>
                                <label className="text-xs font-semibold text-slate-600">
                                  Banner Subtitle
                                </label>
                                <textarea
                                  rows={2}
                                  value={flashSale.subtitle}
                                  onChange={(e) =>
                                    setFlashSale((prev) => ({
                                      ...prev,
                                      subtitle: e.target.value,
                                    }))
                                  }
                                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                                />
                              </div>

                              <div>
                                <label className="text-xs font-semibold text-slate-600">
                                  Banner Image (Upload or URL)
                                </label>
                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#1E3250] px-3 py-2 text-xs font-semibold text-white hover:bg-[#16253C]">
                                    {uploadingBanner ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Upload className="h-3.5 w-3.5" />
                                    )}
                                    {uploadingBanner
                                      ? "Uploading..."
                                      : "Upload Banner"}
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) void handleUploadFlashBanner(file);
                                        e.target.value = "";
                                      }}
                                    />
                                  </label>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setFlashSale((prev) => ({
                                        ...prev,
                                        bannerImage:
                                          DEFAULT_FLASH_SALE.bannerImage,
                                      }))
                                    }
                                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                  >
                                    Use Default Banner
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  value={flashSale.bannerImage}
                                  onChange={(e) =>
                                    setFlashSale((prev) => ({
                                      ...prev,
                                      bannerImage: e.target.value,
                                    }))
                                  }
                                  placeholder="/images/flash-sale-banner.jpg"
                                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Live Banner Preview */}
                          <div className="overflow-hidden rounded-2xl border border-amber-300/60 bg-[#1B1220] text-white shadow-md">
                            <div className="relative h-36 w-full overflow-hidden">
                              <Image
                                src={
                                  flashSale.bannerImage ||
                                  DEFAULT_FLASH_SALE.bannerImage
                                }
                                alt="Flash Sale Banner Preview"
                                fill
                                unoptimized
                                className="object-cover opacity-55"
                              />
                              <div className="absolute inset-0 bg-gradient-to-r from-[#1A0D18]/90 via-[#1A0D18]/65 to-transparent" />
                              <div className="absolute inset-0 flex flex-col justify-between p-4">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                                    <Zap className="h-3 w-3 fill-amber-200 text-amber-200" />
                                    {flashSale.badgeText || "FLASH SALE"}
                                  </span>
                                  <span
                                    className="rounded-full bg-black/50 px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-amber-200"
                                    suppressHydrationWarning
                                  >
                                    {countdown.hours}:{countdown.minutes}:
                                    {countdown.seconds}
                                  </span>
                                </div>
                                <div>
                                  <p className="font-editorial text-lg font-semibold leading-tight text-white">
                                    {flashSale.title}
                                  </p>
                                  <p className="mt-0.5 line-clamp-2 text-[11px] text-amber-100/85">
                                    {flashSale.subtitle}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Live Discount Price Preview */}
                    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            Flash Sale Price Preview ({packages.length} Packages)
                          </h3>
                          <p className="text-xs text-slate-500">
                            Shows how your current discount applies on top of Commission-adjusted selling prices.
                          </p>
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                            <tr>
                              <th className="px-5 py-3">Package</th>
                              <th className="px-4 py-3">Selling Price</th>
                              <th className="px-4 py-3">Flash Discount</th>
                              <th className="px-4 py-3">Flash Sale Price</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {packages.slice(0, 12).map((pkg) => {
                              const comm = calculateCommissionBreakdown(
                                pkg.pricePerGuest,
                                commissionRule
                              );
                              const flashRes = applyFlashSaleDiscount(
                                comm.finalPrice,
                                { ...flashSale, enabled: true, scheduleMode: "ALWAYS" },
                                pkg.slug
                              );
                              return (
                                <tr key={pkg.id} className="hover:bg-slate-50/80">
                                  <td className="px-5 py-3 font-semibold text-slate-800">
                                    {pkg.title}
                                  </td>
                                  <td className="px-4 py-3 tabular-nums text-slate-600">
                                    ₹{comm.finalPrice.toLocaleString("en-IN")}
                                  </td>
                                  <td className="px-4 py-3 font-semibold text-rose-600 tabular-nums">
                                    {flashRes.isApplied
                                      ? `-₹${flashRes.discountAmount.toLocaleString("en-IN")} (${flashRes.discountLabel})`
                                      : "Not targeted"}
                                  </td>
                                  <td className="px-4 py-3 font-bold text-emerald-700 tabular-nums">
                                    ₹{flashRes.discountedPrice.toLocaleString("en-IN")}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                );
              })()}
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
          {/* TAB: DESTINATIONS MANAGER (/destinations) */}
          {activeTab === "destinations" && (
            <div className="space-y-6">
              {/* Destinations Manager (/destinations) */}
              <div className="rounded-3xl border border-blue-200/70 bg-gradient-to-br from-slate-50 via-white to-blue-50/70 p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-editorial text-2xl font-semibold text-slate-900">
                      Destinations Manager ({destinations.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Add, edit, or remove sanctuaries shown on{" "}
                      <Link
                        href="/destinations"
                        target="_blank"
                        className="font-semibold text-blue-600 hover:underline"
                      >
                        /destinations
                      </Link>
                      .
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href="/destinations"
                      target="_blank"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700"
                    >
                      View /destinations
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setEditingDestination("NEW")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Destination
                    </button>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {destinations.map((d) => (
                    <div
                      key={d.id}
                      className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs transition hover:shadow-sm"
                    >
                      <div className="relative h-32 w-full bg-slate-200">
                        <Image
                          src={d.heroImage || "/images/dest-bali.jpg"}
                          alt={d.name}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                          <span className="rounded-full bg-[#0B1120]/80 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                            {d.region}
                          </span>
                          {d.featured && (
                            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-900">
                              Featured
                            </span>
                          )}
                        </div>
                        <span className="absolute right-2.5 bottom-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-blue-700 shadow-xs">
                          {d.packageCount} pkg{d.packageCount === 1 ? "" : "s"}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-slate-900">
                              {d.name}
                            </h3>
                            <span className="text-[11px] font-medium text-slate-400">
                              #{d.sortOrder}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-xs font-medium text-blue-700">
                            {d.tagline}
                          </p>
                          <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                            {stripHtmlTags(d.description)}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                          <span className="text-[11px] text-slate-500">
                            Season: {d.bestSeason}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingDestination(d)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={
                                deletingDestinationId === d.id ||
                                d.packageCount > 0
                              }
                              title={
                                d.packageCount > 0
                                  ? `Cannot delete while ${d.packageCount} package(s) are linked`
                                  : "Delete destination"
                              }
                              onClick={() => handleDeleteDestination(d)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {deletingDestinationId === d.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Trash2 className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: TRAVEL JOURNAL MANAGER (/journal) */}
          {activeTab === "journal" && (
            <div className="space-y-6">
              {/* Travel Journal Manager (/journal) */}
              <div className="rounded-3xl border border-amber-200/70 bg-gradient-to-br from-[#FFFDF9] via-white to-amber-50/50 p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-editorial text-2xl font-semibold text-slate-900">
                      Travel Journal Manager ({journalArticles.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Publish, edit, or delete editorial articles shown on{" "}
                      <Link
                        href="/journal"
                        target="_blank"
                        className="font-semibold text-[#8F6327] hover:underline"
                      >
                        /journal
                      </Link>
                      .
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href="/journal"
                      target="_blank"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#B4833E] hover:text-[#1E3250]"
                    >
                      View /journal
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setEditingJournal("NEW")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3250] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#15243B]"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#E2B96F]" />
                      Add Journal Article
                    </button>
                  </div>
                </div>

                {journalArticles.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">
                    No database journal articles yet. Click &quot;Add Journal Article&quot; to publish your first story.
                  </p>
                ) : (
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    {journalArticles.map((art) => (
                      <div
                        key={art.id}
                        className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                      >
                        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-200">
                          <Image
                            src={art.coverImage || "/images/dest-kerala.jpg"}
                            alt={art.title}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between gap-2 text-[10px] font-bold tracking-wider text-[#8F6327] uppercase">
                              <span>{art.category}</span>
                              <span className="text-slate-400">
                                {art.readTime}
                              </span>
                            </div>
                            <h3 className="mt-0.5 truncate text-sm font-bold text-slate-900">
                              {art.title}
                            </h3>
                            <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                              {art.excerpt}
                            </p>
                          </div>

                          <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
                            <span className="truncate text-[11px] text-slate-500">
                              By {art.authorName}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingJournal(art)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                <Pencil className="h-3 w-3" />
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={deletingJournalId === art.id}
                                onClick={() => handleDeleteJournal(art)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                              >
                                {deletingJournalId === art.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3 w-3" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: SUBSCRIBERS & AUDIENCE */}
          {activeTab === "audience" && (
            <div className="space-y-6">
              {/* Newsletter Subscribers */}
              <div className="rounded-3xl bg-[#0B1120] p-6 text-slate-100 shadow-md">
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
                    {reviewsCount} Guest Reviews ·{" "}
                    {journalArticles.length || journalCount} Editorial Articles
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {editingDestination && (
        <AdminDestinationModal
          initialDestination={
            editingDestination === "NEW" ? null : editingDestination
          }
          onClose={() => setEditingDestination(null)}
          onSaved={(savedDest, isNew) => {
            setDestinations((prev) =>
              isNew
                ? [...prev, savedDest].sort(
                    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
                  )
                : prev.map((d) => (d.id === savedDest.id ? savedDest : d))
            );
            setEditingDestination(null);
            setToast({
              type: "success",
              text: isNew
                ? `Destination "${savedDest.name}" created & live on /destinations.`
                : `Destination "${savedDest.name}" updated.`,
            });
            router.refresh();
          }}
        />
      )}

      {editingJournal && (
        <AdminJournalModal
          initialArticle={editingJournal === "NEW" ? null : editingJournal}
          onClose={() => setEditingJournal(null)}
          onSaved={(savedArt, isNew) => {
            setJournalArticles((prev) =>
              isNew
                ? [savedArt, ...prev]
                : prev.map((a) => (a.id === savedArt.id ? savedArt : a))
            );
            setEditingJournal(null);
            setToast({
              type: "success",
              text: isNew
                ? `Journal article "${savedArt.title}" published to /journal.`
                : `Journal article "${savedArt.title}" updated.`,
            });
            router.refresh();
          }}
        />
      )}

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
