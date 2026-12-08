import { getPackages } from "@/lib/queries";
import { HoldSeatsClient } from "@/components/HoldSeatsClient";

export const dynamic = "force-dynamic";

function parseNonNegInt(val: string | undefined): number | undefined {
  if (!val) return undefined;
  const parsed = Number.parseInt(val, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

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
    adults?: string;
    childWb?: string;
    childWob?: string;
    infants?: string;
    addons?: string;
    transfer?: string;
  }>;
}) {
  const [query, { items: packages }] = await Promise.all([
    searchParams,
    getPackages({}),
  ]);

  const parsedSeats = Number.parseInt(query.seats ?? "1", 10);
  const parsedAddons = query.addons
    ? query.addons
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
    : [];

  return (
    <HoldSeatsClient
      packages={packages}
      initialPackageSlug={query.package || query.fd}
      initialDate={query.date}
      initialSeats={Number.isFinite(parsedSeats) ? parsedSeats : 1}
      initialCity={query.city}
      initialPlan={query.plan}
      initialAdults={parseNonNegInt(query.adults)}
      initialChildWb={parseNonNegInt(query.childWb)}
      initialChildWob={parseNonNegInt(query.childWob)}
      initialInfants={parseNonNegInt(query.infants)}
      initialAddons={parsedAddons}
      initialTransfer={query.transfer}
    />
  );
}
