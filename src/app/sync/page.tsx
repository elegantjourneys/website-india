import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getSyncDashboardSnapshot,
  type PackageSyncSummary,
  type SyncLogItem,
} from "@/lib/sync-queries";
import { SyncDashboardClient } from "@/components/SyncDashboardClient";

export const dynamic = "force-dynamic";

export default async function SyncPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login?next=/sync");
  }

  let logs: SyncLogItem[] = [];
  let packages: PackageSyncSummary[] = [];
  let packageCount = 0;

  try {
    const snapshot = await getSyncDashboardSnapshot();
    logs = snapshot.logs;
    packages = snapshot.packages;
    packageCount = snapshot.packageCount;
  } catch {
    // Database not yet pushed
  }

  return (
    <div className="bg-[#F8FAFC] pb-24">
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50 to-white py-14 text-slate-900 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="text-[11px] font-semibold tracking-[0.22em] text-blue-600 uppercase">
            Automated Catalog &amp; Detail Ingestion
          </span>
          <h1 className="font-editorial mt-2 text-4xl font-semibold text-slate-900 sm:text-5xl">
            Package, Details &amp; Plan Sync
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Sync the full package catalog or refresh any individual
            package&apos;s detail &amp; plan pages (flights, hotels, departure
            dates, connecting cities, add-ons, and itineraries) with full run
            history.
          </p>
        </div>
      </section>

      <div className="mx-auto mt-8 max-w-7xl px-4 sm:px-6 lg:px-8">
        <SyncDashboardClient
          initialLogs={logs}
          initialPackages={packages}
          initialPackageCount={packageCount}
        />
      </div>
    </div>
  );
}
