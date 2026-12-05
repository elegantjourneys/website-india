import { redirect } from "next/navigation";
import {
  getAdminSession,
  getConfiguredAdminCredentials,
} from "@/lib/admin-auth";
import { AdminLoginClient } from "@/components/AdminLoginClient";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session) {
    redirect("/admin");
  }

  const { email } = getConfiguredAdminCredentials();
  return <AdminLoginClient defaultEmailHint={email} />;
}
