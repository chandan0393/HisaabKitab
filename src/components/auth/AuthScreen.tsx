"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { ShieldCheck, ArrowRight, Database, HardDrive, Wifi } from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { LogoMark } from "@/components/ui/Primitives";

export function AuthScreen() {
  const {
    supabaseEnabled,
    hasSavedLocalAccounts,
    rememberedEmail,
    signInLocal,
    signUpLocal,
    signInSupabase,
    signUpSupabase,
  } = useFinance();

  const [mode, setMode] = useState<"signin" | "signup">(
    hasSavedLocalAccounts ? "signin" : "signup"
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState(rememberedEmail || "");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  React.useEffect(() => {
    if (hasSavedLocalAccounts) setMode("signin");
    if (rememberedEmail && !email) setEmail(rememberedEmail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSavedLocalAccounts, rememberedEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = supabaseEnabled
        ? mode === "signin"
          ? await signInSupabase(email, password)
          : await signUpSupabase(name, email, password)
        : mode === "signin"
        ? await signInLocal(email, password, rememberMe)
        : await signUpLocal(name, email, password);

      if (!res.ok) setError(res.error || "Authentication failed.");
      else if (res.error) setError(res.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh hk-mesh-bg flex items-center justify-center p-5 sm:p-10">
      <div className="w-full max-w-[1040px] grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left Editorial Brand & Hardware-Inspired Card Preview */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 space-y-7"
        >
          <div className="inline-flex items-center gap-2.5">
            <LogoMark size={38} />
            <span className="text-xl font-extrabold tracking-[-0.025em] text-[var(--text-primary)]">
              Finora
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-[42px] font-extrabold tracking-[-0.03em] leading-[1.1] text-[var(--text-primary)]">
              Personal finance, thoughtfully calm.
            </h1>
            <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] max-w-md leading-relaxed">
              Accounts, budgets, EMIs, investments, and smart transaction detection — unified in one clear, private workspace.
            </p>
          </div>

          {/* Tasteful matte forest-green card showcase (zero fake financial data) */}
          <div
            style={{
              background: "linear-gradient(140deg, #0f3325 0%, #0a2018 55%, #071510 100%)",
              boxShadow: "var(--shadow-wallet)",
            }}
            className="finora-card-grain hidden sm:flex aspect-[1.72/1] max-w-[380px] flex-col justify-between rounded-[22px] border border-white/[0.12] p-6 text-[#f4f5f3]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#22b87a]" />
                <span className="text-[11px] font-bold tracking-[0.08em]">FINORA</span>
              </div>
              <Wifi className="h-4 w-4 rotate-90 text-white/45" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-white/45">Private Vault</p>
              <p className="mt-1 font-mono text-sm tracking-[0.2em] text-white/80">
                ••••  ••••  ••••  ••••
              </p>
            </div>
            <div className="flex items-center justify-between border-t border-white/[0.08] pt-3 text-[11px] text-white/60">
              <span>Zero fake balances</span>
              <span className="text-[#4ee0a2] font-semibold">Protected</span>
            </div>
          </div>
        </motion.div>

        {/* Right Clean Auth Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6"
        >
          <div className="hk-card p-6 sm:p-8 max-w-[430px] mx-auto lg:ml-auto space-y-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex rounded-xl bg-[var(--bg-muted)] p-1">
                <button
                  type="button"
                  onClick={() => { setMode("signin"); setError(""); }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    mode === "signin"
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setMode("signup"); setError(""); }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    mode === "signup"
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  Create Account
                </button>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
                {supabaseEnabled ? (
                  <>
                    <Database className="h-3.5 w-3.5 text-[var(--accent)]" /> Cloud
                  </>
                ) : (
                  <>
                    <HardDrive className="h-3.5 w-3.5" /> Local Vault
                  </>
                )}
              </span>
            </div>

            <div>
              <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                {mode === "signup" ? "Create your Finora account" : "Welcome back"}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {supabaseEnabled
                  ? "Synced securely with Supabase Auth & PostgreSQL RLS."
                  : "Stored privately on this device. Connect Supabase anytime for cloud sync."}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "signup" && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Full Name
                  </label>
                  <input
                    className="hk-input"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Chandan Sharma"
                    autoComplete="name"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                  Email Address
                </label>
                <input
                  className="hk-input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                  Password
                </label>
                <input
                  className="hk-input"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                />
              </div>

              {mode === "signin" && (
                <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#16a36a]"
                  />
                  Keep me signed in on this device
                </label>
              )}

              {error && (
                <div className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]">
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="hk-btn-primary w-full py-2.5 mt-1">
                {loading ? "Authenticating..." : mode === "signup" ? "Create Account" : "Sign In"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <p className="flex items-center gap-2 pt-3 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent)]" />
              Never stores UPI PINs, OTPs, or banking passwords.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
