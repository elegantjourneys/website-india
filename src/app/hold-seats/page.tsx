import { getPackages } from "@/lib/queries";
import { HoldSeatsClient } from "@/components/HoldSeatsClient";

export const dynamic = "force-dynamic";

export default async function HoldSeatsPage({
  searchParams,
}: {
  searchParams: Promise<{
    package?: string;
    fd?: string;
    date?: string;
    seats?: string;
    city?: string;
    plan?: string;
  }>;
}) {
  const [query, { items: packages }] = await Promise.all([
    searchParams,
    getPackages({}),
  ]);

  const parsedSeats = Number.parseInt(query.seats ?? "1", 10);

  return (
    <HoldSeatsClient
      packages={packages}
      initialPackageSlug={query.package || query.fd}
      initialDate={query.date}
      initialSeats={Number.isFinite(parsedSeats) ? parsedSeats : 1}
      initialCity={query.city}
      initialPlan={query.plan}
    />
  );
}
