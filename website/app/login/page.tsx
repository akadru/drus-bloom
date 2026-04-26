"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  async function sendMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${siteUrl}/auth/callback` },
    });
    if (error) {
      setError(error.message);
      setStatus("error");
    } else {
      setStatus("sent");
    }
  }

  async function signInWithGoogle() {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${siteUrl}/auth/callback` },
    });
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6 border border-[var(--border)] rounded-lg p-6">
        <div>
          <h1 className="text-2xl font-semibold">Dru&apos;s Bloom</h1>
          <p className="text-sm text-[var(--muted)] mt-1">Sign in to your team OS</p>
        </div>

        <button
          onClick={signInWithGoogle}
          className="w-full border border-[var(--border)] rounded-md py-2 text-sm hover:bg-white/5"
        >
          Continue with Google
        </button>

        <div className="flex items-center gap-3 text-xs text-[var(--muted)]">
          <div className="h-px flex-1 bg-[var(--border)]" />
          or
          <div className="h-px flex-1 bg-[var(--border)]" />
        </div>

        <form onSubmit={sendMagicLink} className="space-y-3">
          <input
            type="email"
            required
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-transparent border border-[var(--border)] rounded-md px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={status === "sending"}
            className="w-full bg-[var(--accent)] text-black font-medium rounded-md py-2 text-sm disabled:opacity-50"
          >
            {status === "sending" ? "Sending…" : "Email me a magic link"}
          </button>
        </form>

        {status === "sent" && (
          <p className="text-sm text-[var(--accent)]">Check your inbox.</p>
        )}
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>
    </main>
  );
}
