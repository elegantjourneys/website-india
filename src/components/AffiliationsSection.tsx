import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

interface AffiliationItem {
  id: string;
  title: string;
  authority: string;
  credentialNote: string;
  logo: string;
  alt: string;
}

const AFFILIATIONS: AffiliationItem[] = [
  {
    id: "ministry-of-tourism",
    title: "Ministry of Tourism",
    authority: "Government of India",
    credentialNote: "Approved Inbound Tour Operator",
    logo: "/images/affiliations/ministry-of-tourism.png",
    alt: "Approved by Ministry of Tourism, Government of India",
  },
  {
    id: "inbound-tour-operator",
    title: "Inbound Operator",
    authority: "Ministry Recognized",
    credentialNote: "Certified Service Standards",
    logo: "/images/affiliations/inbound-tour-operator.png",
    alt: "Experience Tour Operator recognized by Ministry of Tourism India",
  },
  {
    id: "iato-member",
    title: "IATO",
    authority: "Indian Association of Tour Operators",
    credentialNote: "Active National Member",
    logo: "/images/affiliations/iato-member.png",
    alt: "Active Member of IATO - Indian Association of Tour Operators",
  },
  {
    id: "faith",
    title: "FAITH",
    authority: "Federation of Indian Tourism",
    credentialNote: "Accredited Hospitality Guild",
    logo: "/images/affiliations/faith.png",
    alt: "FAITH - Federation of Associations in Indian Tourism and Hospitality",
  },
  {
    id: "toftigers",
    title: "TOFTigers",
    authority: "Sustainable Wildlife Destinations",
    credentialNote: "Eco-Responsible Partner",
    logo: "/images/affiliations/toftigers.png",
    alt: "TOFTigers Sustainable Destinations Member",
  },
];

export function AffiliationsSection() {
  return (
    <section
      id="affiliations"
      aria-label="Official Affiliations and Accreditations"
      className="border-t border-slate-200/90 bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Clean Editorial Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-10 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2.5 text-[11px] font-semibold tracking-[0.22em] text-[#8F6327] uppercase">
              <span className="h-px w-6 bg-[#B4833E]" />
              Official Accreditations
            </span>
            <h2 className="font-editorial mt-3 text-3xl font-semibold leading-tight text-[#1E3250] sm:text-4xl">
              Recognized by India&rsquo;s Leading Tourism Authorities
            </h2>
          </div>

          <div className="max-w-md">
            <p className="text-sm leading-relaxed text-slate-600">
              Audited annually for service reliability, ethical pricing, and
              sustainable regional stewardship across every departure.
            </p>
            <Link
              href="/about"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.16em] text-[#1E3250] uppercase transition hover:text-[#8F6327]"
            >
              View Governance &amp; Standards
              <ArrowRight className="h-3.5 w-3.5 text-[#B4833E]" />
            </Link>
          </div>
        </div>

        {/* Seamless 5-Column Crest Showcase on Pure White */}
        <div className="grid grid-cols-1 divide-y divide-slate-200/80 border-b border-slate-200 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
          {AFFILIATIONS.map((item) => (
            <div
              key={item.id}
              className="flex flex-col items-center justify-between px-6 py-9 text-center transition-colors hover:bg-[#FAF9F6]/70"
            >
              <div className="flex h-20 w-full items-center justify-center bg-transparent">
                <Image
                  src={item.logo}
                  alt={item.alt}
                  width={160}
                  height={80}
                  className="max-h-18 w-auto object-contain"
                />
              </div>

              <div className="mt-6">
                <h3 className="font-editorial text-lg font-semibold text-[#1E3250]">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {item.authority}
                </p>
              </div>

              <p className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#8F6327]">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                <span>{item.credentialNote}</span>
              </p>
            </div>
          ))}
        </div>

        {/* Subtle Institutional Assurance Line */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            Every booking is backed by licensed inbound operations, bonded
            financial safeguards, and 24/7 on-ground concierge support.
          </p>
          <Link
            href="/inquire"
            className="font-semibold text-[#1E3250] underline decoration-[#B4833E]/60 underline-offset-4 transition hover:text-[#8F6327]"
          >
            Consult a Travel Specialist
          </Link>
        </div>
      </div>
    </section>
  );
}
