import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import { getAdminDashboardData } from "@/lib/admin-queries";
import { DEFAULT_COMMISSION_RULE } from "@/lib/commission";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  let data;
  try {
    data = await getAdminDashboardData();
  } catch {
    data = {
      packages: [],
      logs: [],
      inquiries: [],
      destinations: [],
      subscribers: [],
      reviewsCount: 0,
      journalCount: 0,
      commissionRule: DEFAULT_COMMISSION_RULE,
    };
  }

  return (
    <AdminDashboardClient
      adminEmail={session.email}
      initialPackages={data.packages}
      initialLogs={data.logs}
      initialInquiries={data.inquiries}
      destinations={data.destinations}
      subscribers={data.subscribers}
      reviewsCount={data.reviewsCount}
      journalCount={data.journalCount}
      initialCommissionRule={data.commissionRule}
    />
  );
}
