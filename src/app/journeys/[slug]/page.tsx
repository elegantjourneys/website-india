import { notFound } from "next/navigation";
import { getPackageBySlug } from "@/lib/queries";
import { PackageDetailClient } from "@/components/PackageDetailClient";

export const dynamic = "force-dynamic";

export default async function JourneyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ plan?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const { item: pkg, reviews } = await getPackageBySlug(slug);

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
