import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import { getAdminDashboardData } from "@/lib/admin-queries";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const data = await getAdminDashboardData();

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
