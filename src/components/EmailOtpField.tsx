"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

interface EmailOtpFieldProps {
  id?: string;
  email: string;
  onEmailChange: (nextEmail: string) => void;
  fullName?: string;
  purpose: "hold-seats" | "inquire";
  verifiedToken: string | null;
  onVerifiedChange: (token: string | null) => void;
  variant?: "gold" | "concierge";
  helperText?: string;
}

export function EmailOtpField({
  id = "email-otp-input",
  email,
  onEmailChange,
  fullName,
  purpose,
  verifiedToken,
  onVerifiedChange,
  variant = "gold",
  helperText,
}: EmailOtpFieldProps) {
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setTimeout(() => setCooldownSec((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldownSec]);

  const isVerified = Boolean(verifiedToken);
  const isGold = variant === "gold";

  function handleInputChange(nextVal: string) {
    onEmailChange(nextVal);
    if (verifiedToken) onVerifiedChange(null);
    if (challengeToken) setChallengeToken(null);
    setOtpCode("");
    setStatusMsg(null);
    setErrorMsg(null);
  }

  async function handleSendOtp() {
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorMsg("Please enter a valid email address first.");
      return;
    }

    setSending(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmed,
          purpose,
          fullName: fullName?.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.challengeToken) {
        setErrorMsg(data.error ?? "Unable to send OTP right now.");
        return;
      }
      setChallengeToken(data.challengeToken);
      setOtpCode("");
      setCooldownSec(30);
      setStatusMsg(
        `A 6-digit verification code has been sent to ${trimmed}.`
      );
    } catch {
      setErrorMsg("Network error sending verification OTP.");
    } finally {
      setSending(false);
    }
  }

  async function handleVerifyOtp() {
    if (!challengeToken) {
      setErrorMsg("Please click Send OTP first.");
      return;
    }
    const cleanOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMsg("Please enter the 6-digit OTP code from your email.");
      return;
    }

    setVerifying(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          purpose,
          otp: cleanOtp,
          challengeToken,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.verifiedToken) {
        setErrorMsg(data.error ?? "Invalid OTP code.");
        return;
      }
      onVerifiedChange(data.verifiedToken);
      setStatusMsg("Email verified successfully.");
      setChallengeToken(null);
    } catch {
      setErrorMsg("Network error verifying OTP.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="block text-xs font-semibold tracking-wider text-slate-700 uppercase"
        >
          Email Address <span className="text-rose-500">*</span>
        </label>
        {isVerified ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            OTP Verified
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-800">
            <ShieldCheck className="h-3 w-3" />
            OTP Verification Required
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={id}
          type="email"
          required
          value={email}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder="aarav.sharma@example.in"
          className={`w-full flex-1 rounded-xl border px-4 py-3 text-sm transition focus:outline-none ${
            isVerified
              ? "border-emerald-300 bg-emerald-50/40 text-[#1E3250]"
              : isGold
              ? "border-slate-200 bg-[#FAF9F6] text-[#1E3250] focus:border-[#B4833E] focus:bg-white"
              : "border-slate-300 bg-white text-[#0B1B34] focus:border-[#C5A059]"
          }`}
        />

        {!isVerified ? (
          <button
            type="button"
            onClick={handleSendOtp}
            disabled={sending || cooldownSec > 0}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-xs font-semibold tracking-wider uppercase transition disabled:opacity-60 ${
              isGold
                ? "bg-[#1E3250] text-white hover:bg-[#15243B]"
                : "bg-blue-600 text-white hover:bg-blue-700"
            }`}
          >
            {sending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Sending...
              </>
            ) : cooldownSec > 0 ? (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                Resend ({cooldownSec}s)
              </>
            ) : challengeToken ? (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                Resend OTP
              </>
            ) : (
              <>
                <Mail className="h-3.5 w-3.5" />
                Send OTP
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onVerifiedChange(null);
              setChallengeToken(null);
              setOtpCode("");
              setStatusMsg(null);
              setErrorMsg(null);
            }}
            className="shrink-0 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
          >
            Change Email
          </button>
        )}
      </div>

      {/* Inline OTP Input Card */}
      {challengeToken && !isVerified && (
        <div
          className={`mt-3 rounded-2xl border p-4 ${
            isGold
              ? "border-[#E5DEC9] bg-[#FAF8F4]"
              : "border-blue-200 bg-blue-50/50"
          }`}
        >
          <p className="text-xs font-semibold text-[#1E3250]">
            Enter 6-Digit Email Verification OTP
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">
            Check your inbox (and spam/promotions folder) for the OTP sent from{" "}
            <strong>ELEGANT JOURNEYS</strong>.
          </p>

          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otpCode}
              onChange={(e) =>
                setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleVerifyOtp();
                }
              }}
              placeholder="Enter 6-digit OTP"
              className="w-full flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-sm font-bold tracking-[0.25em] text-[#1E3250] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal focus:border-[#B4833E] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleVerifyOtp}
              disabled={verifying || otpCode.length !== 6}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold tracking-wider text-white uppercase shadow-2xs transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {verifying ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verify OTP
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {statusMsg && !errorMsg && (
        <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
          {statusMsg}
        </p>
      )}
      {errorMsg && (
        <p className="mt-1.5 text-[11px] font-semibold text-rose-600">
          {errorMsg}
        </p>
      )}
      {helperText && !statusMsg && !errorMsg && (
        <p className="mt-1.5 text-[11px] text-slate-500">{helperText}</p>
      )}
    </div>
  );
}
