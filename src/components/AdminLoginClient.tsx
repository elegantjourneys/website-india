"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export function AdminLoginClient({
  defaultEmailHint,
}: {
  defaultEmailHint: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function fillDemoCredentials() {
    setEmail(defaultEmailHint);
    setPassword("Admin@123");
    setErrorMsg(null);
  }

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
      router.push("/admin");
      router.refresh();
    } catch {
      setErrorMsg("Network error while verifying credentials.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left Dark Executive Brand Panel */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-[#0B1120] p-8 text-slate-100 sm:p-12 lg:col-span-5 xl:col-span-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-blue-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-indigo-500/15 blur-3xl"
        />

        <div className="relative z-10">
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center rounded-2xl bg-white px-4 py-2.5 shadow-lg transition hover:opacity-95"
            >
              <Image
                src="/images/logo-ej.webp"
                alt="Elegant Journeys"
                width={175}
                height={38}
                priority
                className="h-9 w-auto object-contain"
              />
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-1 text-[11px] font-semibold tracking-wider text-blue-300 uppercase">
              <Sparkles className="h-3 w-3 text-blue-400" />
              Admin Portal
            </span>
          </div>

          <div className="mt-14 max-w-md">
            <span className="text-[11px] font-semibold tracking-[0.22em] text-blue-400 uppercase">
              Concierge &amp; Inventory Suite
            </span>
            <h1 className="font-editorial mt-3 text-4xl leading-tight font-semibold text-white sm:text-5xl">
              Command center for bespoke escapes.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Manage confirmed fixed-departure packages, multi-plan pricing
              tiers, 48-hour seat holds, connecting city transfers, and live
              sync runs from one dark-and-light workspace.
            </p>
          </div>

          <div className="mt-10 space-y-4">
            {[
              {
                icon: CalendarCheck,
                title: "Seat Holds & Lead Pipeline",
                desc: "Track ₹1,000/seat 48h holds, UPI refs & guest status.",
              },
              {
                icon: RefreshCw,
                title: "Full & Per-Package Detail Sync",
                desc: "Sync plans, flights, hotels & cab cities with full logs.",
              },
              {
                icon: Globe2,
                title: "Live Destination Coverage",
                desc: "Thailand, Japan, Bali, Kerala, Singapore & Sri Lanka.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4 backdrop-blur-sm"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 mt-12 flex items-center justify-between border-t border-slate-800 pt-6 text-xs text-slate-400">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            HMAC HTTP-Only Session Security
          </span>
          <span>PostgreSQL Backed</span>
        </div>
      </aside>

      {/* Right Light Form Panel */}
      <section className="flex flex-col justify-center bg-[#F4F6FA] px-4 py-12 sm:px-8 lg:col-span-7 xl:col-span-7">
        <div className="mx-auto w-full max-w-md">
          <Link
            href="/"
            className="mb-6 inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-500 uppercase transition hover:text-blue-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Public Website
          </Link>

          <div className="rounded-3xl border border-slate-200/90 bg-white p-7 shadow-xl shadow-slate-200/60 sm:p-9">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-editorial text-3xl font-semibold text-slate-900">
                  Admin Sign In
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Authenticate to access your dashboard controls.
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <Lock className="h-5 w-5" />
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              <div>
                <label
                  htmlFor="admin-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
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
                    placeholder="admin@elegantjourneys.travel"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pr-4 pl-10 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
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
                    placeholder="Enter your admin password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pr-11 pl-10 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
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
                <label className="flex cursor-pointer items-center gap-2 text-slate-600">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="rounded border-slate-300 accent-blue-600"
                  />
                  Keep me signed in (7 days)
                </label>
                <button
                  type="button"
                  onClick={fillDemoCredentials}
                  className="font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                >
                  Fill Demo Login
                </button>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B1120] px-6 py-3.5 text-xs font-semibold tracking-[0.16em] text-white uppercase shadow-md transition hover:bg-blue-700 disabled:opacity-60"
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

            <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-[11px] text-slate-500">
              <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Local Admin Credentials
              </div>
              <p className="mt-1 font-mono text-[11px] text-slate-600">
                {defaultEmailHint} · Admin@123
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">
                Customize anytime via ADMIN_EMAIL &amp; ADMIN_PASSWORD in .env
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
