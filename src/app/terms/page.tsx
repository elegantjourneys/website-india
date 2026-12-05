export default function TermsPage() {
  return (
    <div className="bg-[#F8FAFC] pb-24">
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50 to-white py-14 text-slate-900 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <span className="text-[11px] font-semibold tracking-[0.22em] text-blue-600 uppercase">
            Company Policy
          </span>
          <h1 className="font-editorial mt-2 text-4xl font-semibold text-slate-900 sm:text-5xl">
            Terms &amp; Conditions
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            Clear booking terms, cancellation guarantee coverage, and traveler
            protections for Elegant Journeys departures.
          </p>
        </div>
      </section>

      <div className="mx-auto mt-10 max-w-4xl space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-sm leading-relaxed text-slate-600 space-y-5">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-slate-900">
              1. Guaranteed Pricing &amp; Inventory
            </h2>
            <p className="mt-2">
              All published departure prices reflect confirmed airline and hotel
              allocations at the time of booking. Once a reservation is
              confirmed with deposit, there are no last-minute price hikes.
            </p>
          </div>
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-slate-900">
              2. ₹25,000 Cancellation Guarantee
            </h2>
            <p className="mt-2">
              If an operator-side cancellation or major schedule disruption
              occurs on a confirmed departure, eligible guests receive full
              rebooking options or compensation up to ₹25,000 under our
              guarantee policy.
            </p>
          </div>
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-slate-900">
              3. Passports, Visas &amp; Documentation
            </h2>
            <p className="mt-2">
              Travelers must hold a valid passport with at least 6 months
              validity beyond the return date. Our concierge desk assists with
              visa checklists and travel insurance documentation upon inquiry.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
