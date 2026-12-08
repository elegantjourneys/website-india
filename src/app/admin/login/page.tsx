import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import { AdminLoginClient } from "@/components/AdminLoginClient";

export const dynamic = "force-dynamic";

function resolveSafeNextPath(raw: string | undefined): string {
  if (!raw) return "/admin";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/admin";
  }
  return trimmed;
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const nextPath = resolveSafeNextPath(params.next);
  const session = await getAdminSession();
  if (session) {
    redirect(nextPath);
  }

  return <AdminLoginClient nextPath={nextPath} />;
}
