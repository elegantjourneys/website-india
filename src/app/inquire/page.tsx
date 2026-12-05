import { getDestinations, getPackages } from "@/lib/queries";
import { InquiryForm } from "@/components/InquiryForm";

export const dynamic = "force-dynamic";

export default async function InquirePage({
  searchParams,
}: {
  searchParams: Promise<{ package?: string; destination?: string }>;
}) {
  const params = await searchParams;
  const [destResult, pkgResult] = await Promise.all([
    getDestinations(),
    getPackages(),
  ]);

  return (
    <div className="bg-[#F8FAFC] pb-24">
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50 to-white py-14 text-slate-900 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="text-[11px] font-semibold tracking-[0.22em] text-blue-600 uppercase">
            Private Concierge Desk
          </span>
          <h1 className="font-editorial mt-2 text-4xl font-semibold text-slate-900 sm:text-5xl">
            Commission Your Bespoke Journey
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Share your dates, party size, and aspirations. Every inquiry is
            recorded with a unique concierge dossier code so you can track its
            status anytime.
          </p>
        </div>
      </section>

      <div className="mx-auto mt-8 max-w-7xl px-4 sm:px-6 lg:px-8">
        <InquiryForm
          key={`${params.package ?? ""}|${params.destination ?? ""}`}
          destinations={destResult.items}
          packages={pkgResult.items}
          initialPackageSlug={params.package ?? ""}
          initialDestinationSlug={params.destination ?? ""}
        />
      </div>
    </div>
  );
}
