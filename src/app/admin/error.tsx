"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Admin dashboard error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-[#F8FAFC] px-4 py-16">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <span className="inline-block rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-semibold tracking-wider text-rose-700 uppercase">
          Admin Dashboard Error
        </span>
        <h2 className="font-editorial mt-3 text-2xl font-semibold text-slate-900">
          Unable to Load Admin Workspace
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          A temporary server or database issue prevented loading the admin
          dashboard{error.digest ? ` (Ref: ${error.digest})` : ""}.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-full bg-[#1E3250] px-5 py-2.5 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#15243B]"
          >
            Try Again
          </button>
          <Link
            href="/admin/login"
            className="rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold tracking-wider text-slate-700 uppercase hover:border-slate-400"
          >
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
