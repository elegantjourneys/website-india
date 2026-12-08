"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";

const PORTAL_CAPABILITIES = [
  {
    icon: CalendarCheck,
    title: "24-Hour Seat Holds & Inquiries",
    desc: "Review guest reservations, UPI deposit references, and lead status.",
  },
  {
    icon: RefreshCw,
    title: "Live Catalog & Plan Sync",
    desc: "Keep fares, flights, hotels, and departure dates aligned in real time.",
  },
  {
    icon: SlidersHorizontal,
    title: "Pricing & Margin Controls",
    desc: "Manage commission calibration and bespoke multi-tier departures.",
  },
];

export function AdminLoginClient({
  nextPath = "/admin",
}: {
  nextPath?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, remember }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Unable to sign in.");
        return;
      }
      router.push(
        nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/admin"
      );
      router.refresh();
    } catch {
      setErrorMsg("Network error while verifying credentials.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-[#FAF9F6] lg:grid-cols-12">
      {/* Left Heritage Navy Brand Panel */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#1E3250] via-[#192B45] to-[#111E31] p-8 text-slate-100 sm:p-12 lg:col-span-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -left-24 h-80 w-80 rounded-full bg-[#B4833E]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-[#D1A35D]/10 blur-3xl"
        />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center rounded-xl border border-white/15 bg-white px-4 py-2 shadow-lg transition hover:opacity-95"
            >
              <Image
                src="/images/logo-ej.webp"
                alt="Elegant Journeys"
                width={175}
                height={38}
                priority
                className="h-8 w-auto object-contain"
              />
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D1A35D]/40 bg-[#B4833E]/15 px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-[#F3D9AD] uppercase">
              <ShieldCheck className="h-3.5 w-3.5 text-[#D1A35D]" />
              Operations Suite
            </span>
          </div>

          <div className="mt-12 max-w-md lg:mt-16">
            <span className="text-[11px] font-semibold tracking-[0.22em] text-[#D1A35D] uppercase">
              Elegant Journeys · Executive Portal
            </span>
            <h1 className="font-editorial mt-3 text-3xl leading-[1.15] font-semibold text-white sm:text-4xl lg:text-[42px]">
              Steward every curated departure.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-300/90">
              Centralized workspace for confirmed group departures, multi-tier
              pricing calibration, seat hold verification, and guest requests.
            </p>
          </div>

          <div className="mt-10 space-y-3.5">
            {PORTAL_CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm transition hover:border-[#D1A35D]/35 hover:bg-white/[0.06]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D1A35D]/25 bg-[#B4833E]/15 text-[#E3BE7E]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300/80">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-5 text-xs text-slate-300/80">
          <span className="inline-flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-[#D1A35D]" />
            Signed HTTP-Only Session
          </span>
          <span className="tracking-wide text-slate-400">
            Elegant Journeys India
          </span>
        </div>
      </aside>

      {/* Right Sign-In Form Workspace */}
      <section className="relative flex flex-col justify-center bg-[#FAF9F6] px-4 py-12 sm:px-8 lg:col-span-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 h-72 w-72 rounded-full bg-[#E7DEC9]/45 blur-3xl"
        />

        <div className="relative z-10 mx-auto w-full max-w-[440px]">
          <Link
            href="/"
            className="mb-6 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-slate-500 uppercase transition hover:text-[#1E3250]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Website
          </Link>

          <div className="overflow-hidden rounded-3xl border border-[#E7DEC9] bg-white shadow-[0_24px_60px_-24px_rgba(30,50,80,0.14)]">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#1E3250] via-[#B4833E] to-[#1E3250]" />

            <div className="p-7 sm:p-9">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold tracking-[0.18em] text-[#8F6327] uppercase">
                    Authorized Access
                  </span>
                  <h2 className="font-editorial mt-1 text-3xl font-semibold text-[#1E3250]">
                    Admin Sign In
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                    Enter your administrator credentials to manage departures and
                    reservations.
                  </p>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#E7DEC9] bg-[#FAF7F2] text-[#8F6327]">
                  <Lock className="h-5 w-5" />
                </div>
              </div>

              <form onSubmit={handleSubmit} className="mt-7 space-y-5">
                <div>
                  <label
                    htmlFor="admin-email"
                    className="mb-1.5 block text-xs font-semibold tracking-wide text-[#1E3250]"
                  >
                    Administrator Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="admin-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@elegantjourneys.in"
                      className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] py-3 pr-4 pl-10 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-[#B4833E] focus:bg-white focus:ring-2 focus:ring-[#B4833E]/20 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="mb-1.5 block text-xs font-semibold tracking-wide text-[#1E3250]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="admin-password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] py-3 pr-11 pl-10 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-[#B4833E] focus:bg-white focus:ring-2 focus:ring-[#B4833E]/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-[#FAF7F2] hover:text-[#1E3250]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <label className="flex cursor-pointer items-center gap-2 text-slate-600 select-none">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 accent-[#1E3250]"
                    />
                    Keep me signed in for 7 days
                  </label>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E3250] px-6 py-3.5 text-xs font-semibold tracking-[0.16em] text-white uppercase shadow-md transition hover:bg-[#15243B] focus-visible:ring-2 focus-visible:ring-[#B4833E] focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Verifying Session...
                    </>
                  ) : (
                    <>
                      <span>Sign In to Dashboard</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          <p className="mt-5 text-center text-[11px] text-slate-400">
            Restricted workspace · Authorized Elegant Journeys personnel only.
          </p>
        </div>
      </section>
    </div>
  );
}
