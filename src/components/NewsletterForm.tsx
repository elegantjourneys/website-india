"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">(
    "idle"
  );
  const [message, setMessage] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("loading");
    setMessage("");

    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus("error");
        setMessage(data.error ?? "Unable to subscribe right now.");
        return;
      }
      setStatus("success");
      setMessage("Subscribed to seasonal alerts.");
      setEmail("");
    } catch {
      setStatus("error");
      setMessage("Network error. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      <div className="flex overflow-hidden rounded-full border border-[#DED8CD] bg-white p-1 focus-within:border-[#B86B00]">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email address"
          aria-label="Email address for newsletter"
          className="w-full bg-transparent px-4 py-2 text-sm text-[#171411] placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#B86B00] px-4 py-2 text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-[#965400] disabled:opacity-60"
        >
          {status === "loading" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <>
              Join <ArrowRight className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      {status === "success" && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-blue-700">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          {message}
        </p>
      )}
      {status === "error" && (
        <p className="text-xs text-rose-600">{message}</p>
      )}
    </form>
  );
}
