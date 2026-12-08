export default function PrivacyPage() {
  return (
    <div className="bg-[#F8FAFC] pb-24">
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50 to-white py-14 text-slate-900 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <span className="text-[11px] font-semibold tracking-[0.22em] text-blue-600 uppercase">
            Company Policy
          </span>
          <h1 className="font-editorial mt-2 text-4xl font-semibold text-slate-900 sm:text-5xl">
            Privacy &amp; Advertising Settings
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            How we safeguard your inquiry details, concierge dossier records,
            and communication preferences.
          </p>
        </div>
      </section>

      <div className="mx-auto mt-10 max-w-4xl space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-sm leading-relaxed text-slate-600 space-y-5">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-slate-900">
              1. Inquiry &amp; Concierge Data
            </h2>
            <p className="mt-2">
              Details submitted through our trip inquiry form (name, contact
              information, travel window, and preferences) are stored securely
              solely to prepare your personalized travel proposal and track
              your reference code.
            </p>
          </div>
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-slate-900">
              2. Newsletter &amp; Communication Controls
            </h2>
            <p className="mt-2">
              Email addresses added to Seasonal Alerts are used only for monthly
              departure updates and pricing alerts. We never sell or share guest
              data with third-party advertisers.
            </p>
          </div>
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-slate-900">
              3. Contact for Data Requests
            </h2>
            <p className="mt-2">
              To update or remove your inquiry or subscription record, contact
              our privacy desk at{" "}
              <a
                href="mailto:sales@elegantjourneys.in"
                className="font-medium text-blue-700 hover:underline"
              >
                sales@elegantjourneys.in
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
