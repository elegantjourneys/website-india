import { notFound } from "next/navigation";
import { getPackageBySlug } from "@/lib/queries";
import { PackageDetailClient } from "@/components/PackageDetailClient";

export const dynamic = "force-dynamic";

export default async function DepartureDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ plan?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { item: pkg, reviews } = await getPackageBySlug(id);

  if (!pkg) {
    notFound();
  }

  return (
    <PackageDetailClient
      key={`${pkg.slug}-${query.plan ?? ""}`}
      pkg={pkg}
      reviews={reviews}
      initialPlanCode={query.plan}
    />
  );
}
