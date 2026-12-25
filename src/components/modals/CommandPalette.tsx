"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  LayoutDashboard,
  ArrowLeftRight,
  Landmark,
  PieChart,
  Target,
  CreditCard,
  TrendingUp,
  BarChart3,
  Bot,
  Bell,
  Settings,
  Plus,
  Sparkles,
  Sun,
  Moon,
} from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { formatCurrency } from "@/lib/format";
import type { NavTab } from "@/types/finance";

const NAV_COMMANDS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "transactions", label: "Transactions", icon: ArrowLeftRight },
  { id: "accounts", label: "Accounts & Balances", icon: Landmark },
  { id: "budgets", label: "Monthly Budgets", icon: PieChart },
  { id: "goals", label: "Savings Goals", icon: Target },
  { id: "loans", label: "EMI & Loans", icon: CreditCard },
  { id: "investments", label: "Investments", icon: TrendingUp },
  { id: "analytics", label: "Reports & Analytics", icon: BarChart3 },
  { id: "ai", label: "AI Assistant", icon: Bot },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "settings", label: "Settings & Integrations", icon: Settings },
];

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setActiveTab,
    setAddTxModalOpen,
    state,
    updateSettings,
    ingestRawNotification,
  } = useFinance();
  const [query, setQuery] = useState("");

  const filteredNav = useMemo(
    () => NAV_COMMANDS.filter((n) => n.label.toLowerCase().includes(query.toLowerCase())),
    [query]
  );

  const matchedTx = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return state.transactions
      .filter(
        (t) =>
          t.merchant.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [query, state.transactions]);

  const close = () => {
    setCommandPaletteOpen(false);
    setQuery("");
  };

  return (
    <AnimatePresence>
      {commandPaletteOpen && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
            className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-pop)]"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
              <Search className="h-4 w-4 text-[var(--text-muted)]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to page, search transactions, or run an action..."
                className="flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
                autoFocus
              />
              <kbd className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                ESC
              </kbd>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
              {/* Quick Actions */}
              <div>
                <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Quick Actions
                </p>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    setAddTxModalOpen(true);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] cursor-pointer"
                >
                  <Plus className="h-4 w-4 text-emerald-500" /> Add New Transaction
                </button>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    ingestRawNotification("Paid ₹450 to Swiggy using Google Pay. UPI Ref: " + Date.now().toString().slice(-10), {
                      sourceApp: "Google Pay",
                      platform: "android",
                    });
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-indigo-400" /> Simulate GPay ₹450 Detection Alert
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ theme: state.settings.theme === "dark" ? "light" : "dark" });
                    close();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] cursor-pointer"
                >
                  {state.settings.theme === "dark" ? (
                    <Sun className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Moon className="h-4 w-4 text-indigo-400" />
                  )}
                  Toggle Light / Dark Theme
                </button>
              </div>

              {/* Navigation */}
              {filteredNav.length > 0 && (
                <div>
                  <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Navigate
                  </p>
                  {filteredNav.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        close();
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] cursor-pointer"
                    >
                      <item.icon className="h-4 w-4 text-[var(--text-muted)]" />
                      {item.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Matched transactions */}
              {matchedTx.length > 0 && (
                <div>
                  <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Transactions
                  </p>
                  {matchedTx.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        setActiveTab("transactions");
                        close();
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-[var(--bg-muted)] cursor-pointer"
                    >
                      <div className="text-left">
                        <p className="font-medium text-[var(--text-primary)]">{tx.merchant}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{tx.category} • {tx.paymentMethod}</p>
                      </div>
                      <span className={`font-bold tabular-nums text-xs ${tx.type === "income" ? "text-emerald-500" : "text-rose-500"}`}>
                        {tx.type === "income" ? "+" : "-"}
                        {formatCurrency(tx.amount, state.settings.currency)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
