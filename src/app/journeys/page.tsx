import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function JourneysPage({
  searchParams,
}: {
  searchParams: Promise<{
    country?: string;
    destination?: string;
    city?: string;
    exCity?: string;
  }>;
}) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  const country = params.country ?? params.destination;
  const city = params.city ?? params.exCity;
  if (country) qs.set("country", country);
  if (city) qs.set("city", city);
  const query = qs.toString();
  redirect(query ? `/?${query}` : "/");
}
