"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Sparkles,
  BellRing,
  TrendingUp,
  Lock,
  ArrowRight,
  Database,
  HardDrive,
} from "lucide-react";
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

  const features = [
    { icon: BellRing, title: "Smart Transaction Detection", desc: "Auto-parses GPay, PhonePe, Paytm, BHIM & bank alerts via Android companion or iOS Shortcuts." },
    { icon: TrendingUp, title: "Complete Wealth & EMI Radar", desc: "Accounts, credit cards, budgets, savings goals, loan amortization, and investments in one view." },
    { icon: Sparkles, title: "Real-Data AI Assistant", desc: "Instant answers calculated exclusively from your actual spending — zero fabricated numbers." },
    { icon: ShieldCheck, title: "Privacy First", desc: "Never stores UPI PINs, OTPs, or banking passwords. Never initiates payments automatically." },
  ];

  return (
    <div className="min-h-dvh hk-mesh-bg flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl grid lg:grid-cols-12 gap-8 items-center">
        {/* Left Hero */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="lg:col-span-7 space-y-6"
        >
          <div className="inline-flex items-center gap-3">
            <LogoMark size={44} />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                Finora
              </h1>
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Smart Personal Finance Assistant
              </p>
            </div>
          </div>

          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] text-[var(--text-primary)]">
            Every rupee tracked.{" "}
            <span className="bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 bg-clip-text text-transparent">
              Effortlessly intelligent.
            </span>
          </h2>

          <p className="text-base text-[var(--text-secondary)] max-w-xl leading-relaxed">
            Your modern command center for UPI expenses, bank balances, EMIs, monthly budgets,
            savings goals, investments, and real-data AI insights.
          </p>

          <div className="grid sm:grid-cols-2 gap-3.5 pt-2">
            {features.map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 backdrop-blur-md p-4"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <f.icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{f.title}</h3>
                </div>
                <p className="mt-2 text-xs text-[var(--text-muted)] leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="lg:col-span-5"
        >
          <div className="hk-card p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex rounded-xl bg-[var(--bg-muted)] p-1">
                <button
                  type="button"
                  onClick={() => { setMode("signup"); setError(""); }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    mode === "signup"
                      ? "bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] shadow-sm"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => { setMode("signin"); setError(""); }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    mode === "signin"
                      ? "bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] shadow-sm"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  Sign In
                </button>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2.5 py-1 text-[10px] font-semibold text-[var(--text-muted)]">
                {supabaseEnabled ? (
                  <>
                    <Database className="h-3 w-3 text-emerald-500" /> Cloud Auth
                  </>
                ) : (
                  <>
                    <HardDrive className="h-3 w-3 text-indigo-400" /> Local Vault
                  </>
                )}
              </span>
            </div>

            <div>
              <h3 className="text-xl font-bold text-[var(--text-primary)]">
                {mode === "signup" ? "Start your clean ledger" : "Welcome back"}
              </h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {supabaseEnabled
                  ? "Secured by Supabase Auth & PostgreSQL Row Level Security."
                  : "Private device-isolated vault active. Connect Supabase anytime in .env.local for cloud sync."}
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
                    placeholder="e.g. Chandan Sharma"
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
                    className="h-4 w-4 rounded accent-indigo-500"
                  />
                  Keep me signed in on this device
                </label>
              )}

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-500 dark:text-rose-300">
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="hk-btn-primary w-full py-3 mt-1">
                {loading ? "Authenticating..." : mode === "signup" ? "Create Secure Account" : "Sign In"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/60 p-3 text-[11px] text-[var(--text-muted)]">
              <Lock className="h-4 w-4 shrink-0 text-emerald-500" />
              <span>
                Your workspace starts completely clean — no fake balances. You can optionally load clearly labeled sample data inside the app to explore features.
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
