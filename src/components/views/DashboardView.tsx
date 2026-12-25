"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  BellRing,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowDownLeft,
  TrendingUp,
  TrendingDown,
  Wallet,
  CreditCard,
  Banknote,
  CalendarClock,
  CheckCircle2,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useFinance, DEFAULT_DASHBOARD_WIDGETS } from "@/components/providers/FinanceProvider";
import {
  buildMonthlyTrend,
  computeDashboardMetrics,
  computeMonthlyCategorySpend,
  getCategorySpendEntries,
  getPreviousMonthKey,
} from "@/lib/analytics";
import { currentMonthKey, formatCurrency, getCategoryColor, monthKeyFromIso } from "@/lib/format";
import { AnimatedMoney, Badge, Modal, ProgressRing } from "@/components/ui/Primitives";
import { WalletCardCarousel } from "@/components/ui/WalletCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { TransactionTimeline } from "@/components/ui/TransactionTimeline";
import type { DashboardWidgetId } from "@/types/finance";

type RangeKey = "week" | "month" | "last_month" | "year";

const RANGE_OPTIONS: { id: RangeKey; label: string }[] = [
  { id: "week", label: "This Week" },
  { id: "month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
  { id: "year", label: "This Year" },
];

const WIDGET_LABELS: Record<DashboardWidgetId, string> = {
  pending_detected: "Detected Transactions Prompt",
  kpis: "Financial Overview Metrics",
  health_score: "Financial Health Score",
  cashflow_chart: "Income vs Expense Chart",
  category_chart: "Category Spending Donut",
  budgets_preview: "Monthly Budgets",
  upcoming_emis: "Upcoming EMIs",
  goals_preview: "Savings Goals",
  recent_transactions: "Recent Transactions Timeline",
};

export function DashboardView() {
  const {
    state,
    setActiveTab,
    setAddTxModalOpen,
    openCategorizeModal,
    categorizeTransaction,
    updateTransaction,
    deleteTransaction,
    loadSampleData,
    updateSettings,
    ingestRawNotification,
  } = useFinance();

  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [range, setRange] = useState<RangeKey>("month");

  const mk = currentMonthKey();
  const prevMk = getPreviousMonthKey(mk);
  const cur = state.settings.currency;
  const widgets = state.settings.dashboardWidgets;
  const isVisible = (id: DashboardWidgetId) => widgets.includes(id);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        accounts: state.accounts,
        transactions: state.transactions,
        budgets: state.budgets,
        goals: state.goals,
        loans: state.loans,
        investments: state.investments,
        monthKey: mk,
      }),
    [state, mk]
  );

  // Range-filtered category spend & total for the Expense Visualization section
  const rangeData = useMemo(() => {
    const now = new Date();
    const weekAgo = now.getTime() - 7 * 86400_000;
    const yearStr = String(now.getFullYear());
    const catTotals: Record<string, number> = {};
    let totalSpent = 0;
    let totalIncome = 0;

    for (const tx of state.transactions) {
      if (tx.status === "duplicate") continue;
      const tMs = new Date(tx.date).getTime();
      const tmk = monthKeyFromIso(tx.date);
      const inRange =
        (range === "week" && tMs >= weekAgo) ||
        (range === "month" && tmk === mk) ||
        (range === "last_month" && tmk === prevMk) ||
        (range === "year" && tx.date.startsWith(yearStr));
      if (!inRange) continue;

      if (tx.type === "income") totalIncome += tx.amount;
      if (tx.type === "expense") {
        totalSpent += tx.amount;
        for (const e of getCategorySpendEntries(tx)) {
          catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
        }
      }
    }

    const categories = Object.entries(catTotals)
      .map(([name, value]) => ({ name, value: Math.round(value), color: getCategoryColor(name) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    return { totalSpent, totalIncome, categories };
  }, [state.transactions, range, mk, prevMk]);

  const monthlyTrend = useMemo(
    () => buildMonthlyTrend(state.transactions, range === "year" ? 12 : 6),
    [state.transactions, range]
  );

  const pendingTx = useMemo(
    () => state.transactions.filter((t) => t.status === "pending_categorization"),
    [state.transactions]
  );

  const recentTx = useMemo(
    () =>
      [...state.transactions]
        .filter((t) => t.status !== "duplicate")
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 7),
    [state.transactions]
  );

  const monthBudgets = useMemo(() => {
    const catSpend = computeMonthlyCategorySpend(state.transactions, mk);
    return state.budgets
      .filter((b) => b.month === mk)
      .map((b) => {
        const spent = catSpend[b.category] || 0;
        return { ...b, spent, pct: (spent / b.monthlyLimit) * 100 };
      })
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 4);
  }, [state.budgets, state.transactions, mk]);

  const upcomingLoans = useMemo(
    () => state.loans.filter((l) => l.outstandingPrincipal > 0).sort((a, b) => a.dueDay - b.dueDay).slice(0, 3),
    [state.loans]
  );

  const totalBalance = metrics.totalBankBalance + metrics.totalCashBalance;
  const expenseDeltaPct =
    metrics.lastMonthExpenses > 0
      ? Math.round(((metrics.monthlyExpenses - metrics.lastMonthExpenses) / metrics.lastMonthExpenses) * 100)
      : null;
  const incomeDeltaPct =
    metrics.lastMonthIncome > 0
      ? Math.round(((metrics.monthlyIncome - metrics.lastMonthIncome) / metrics.lastMonthIncome) * 100)
      : null;
  const expenseRatio =
    metrics.monthlyIncome > 0
      ? Math.min(200, Math.round((metrics.monthlyExpenses / metrics.monthlyIncome) * 100))
      : 0;

  const hasData =
    state.accounts.length > 0 ||
    state.transactions.length > 0 ||
    state.loans.length > 0 ||
    state.investments.length > 0;

  const toggleWidget = (id: DashboardWidgetId) => {
    const next = widgets.includes(id)
      ? widgets.filter((w) => w !== id)
      : DEFAULT_DASHBOARD_WIDGETS.filter((w) => w === id || widgets.includes(w));
    updateSettings({ dashboardWidgets: next });
  };

  const simulateDetection = () => {
    ingestRawNotification(
      `Paid ₹450.00 to Swiggy using Google Pay. UPI Ref: ${Date.now().toString().slice(-10)}`,
      { sourceApp: "Google Pay", platform: "android" }
    );
  };

  const accountNameById = (id: string | null) =>
    state.accounts.find((a) => a.id === id)?.name || "Unlinked";

  const healthColor =
    metrics.healthScore.score >= 75
      ? "var(--accent)"
      : metrics.healthScore.score >= 50
      ? "var(--warning)"
      : "var(--danger)";

  return (
    <div className="space-y-6">
      {/* Compact Greeting & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="mt-0.5 text-2xl sm:text-[26px] font-extrabold tracking-[-0.025em] text-[var(--text-primary)]">
            Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, {state.profile?.name?.split(" ")[0] || "there"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={simulateDetection} className="hk-btn-secondary text-xs py-2">
            <BellRing className="h-3.5 w-3.5 text-[var(--accent)]" />
            Test Detection
          </button>
          <button
            type="button"
            onClick={() => setCustomizeOpen(true)}
            aria-label="Customize dashboard layout"
            className="hk-btn-secondary px-2.5 py-2"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => setAddTxModalOpen(true)} className="hk-btn-primary text-xs py-2">
            <Plus className="h-3.5 w-3.5" />
            Log Transaction
          </button>
        </div>
      </div>

      {/* HERO SPLIT: Interactive 3D Digital Wallet Card + Financial Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-5 flex flex-col justify-center"
        >
          <WalletCardCarousel
            accounts={state.accounts}
            cardholderName={state.profile?.name || "Account Holder"}
            currency={cur}
            onAddAccount={() => setActiveTab("accounts")}
            onManageAccounts={() => setActiveTab("accounts")}
          />
        </motion.div>

        {isVisible("kpis") && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="hk-card lg:col-span-7 p-6 flex flex-col justify-between gap-6"
          >
            {/* Primary Total Balance headline */}
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  Total Liquid Balance
                </p>
                <div className="mt-1.5 flex items-baseline gap-3 flex-wrap">
                  <AnimatedMoney
                    value={totalBalance}
                    currency={cur}
                    className="text-3xl sm:text-[38px] font-extrabold tracking-[-0.03em] text-[var(--text-primary)] leading-none"
                  />
                  <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                    Net Worth <strong className="text-[var(--text-secondary)]">{formatCurrency(metrics.netWorth, cur, { compact: true })}</strong>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-text)]">
                <span>Savings Rate</span>
                <span className="tabular-nums">{Math.max(0, metrics.savingsRate).toFixed(0)}%</span>
              </div>
            </div>

            {/* Distinct hairline-divided 4-metric overview (NOT repetitive boxes) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-4 border-t border-[var(--border-subtle)] pt-5">
              <div>
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  <ArrowDownLeft className="h-3.5 w-3.5 text-[var(--accent)]" /> Monthly Income
                </p>
                <p className="mt-1 text-lg sm:text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                  <AnimatedMoney value={metrics.monthlyIncome} currency={cur} compact={metrics.monthlyIncome >= 1_00_000} />
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--accent-text)] font-medium">
                  {incomeDeltaPct !== null
                    ? `${incomeDeltaPct >= 0 ? "+" : ""}${incomeDeltaPct}% vs last mo`
                    : metrics.monthlyIncome > 0 ? "Received this month" : "No credits yet"}
                </p>
              </div>

              <div className="sm:border-l sm:border-[var(--border-subtle)] sm:pl-5">
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-secondary)]" /> Monthly Expenses
                </p>
                <p className="mt-1 text-lg sm:text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                  <AnimatedMoney value={metrics.monthlyExpenses} currency={cur} compact={metrics.monthlyExpenses >= 1_00_000} />
                </p>
                <p
                  className={`mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-medium ${
                    expenseDeltaPct !== null && expenseDeltaPct > 0
                      ? "text-[var(--warning)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {expenseDeltaPct !== null ? (
                    <>
                      {expenseDeltaPct > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3 text-[var(--accent)]" />}
                      {expenseDeltaPct > 0 ? `Up ${expenseDeltaPct}%` : `Down ${Math.abs(expenseDeltaPct)}%`} vs last mo
                    </>
                  ) : (
                    "This month"
                  )}
                </p>
              </div>

              <div className="sm:border-l sm:border-[var(--border-subtle)] sm:pl-5">
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  <Wallet className="h-3.5 w-3.5 text-[var(--accent)]" /> Total Savings
                </p>
                <p className="mt-1 text-lg sm:text-xl font-extrabold tracking-tight text-[var(--accent)]">
                  <AnimatedMoney value={metrics.totalSavingsBalance} currency={cur} compact={metrics.totalSavingsBalance >= 1_00_000} />
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)] font-medium">
                  {state.goals.length > 0 ? `Across ${state.goals.length} goal(s)` : "Monthly net"}
                </p>
              </div>

              <div className="sm:border-l sm:border-[var(--border-subtle)] sm:pl-5">
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  <CalendarClock className="h-3.5 w-3.5 text-[var(--text-muted)]" /> Outstanding EMI
                </p>
                <p className="mt-1 text-lg sm:text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                  <AnimatedMoney value={metrics.totalMonthlyEmi} currency={cur} compact={metrics.totalMonthlyEmi >= 1_00_000} />
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)] font-medium">
                  {metrics.totalOutstandingLoans > 0
                    ? `${formatCurrency(metrics.totalOutstandingLoans, cur, { compact: true })} left`
                    : "No active EMIs"}
                </p>
              </div>
            </div>

            {/* Subtle secondary balance strip */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--border-subtle)] pt-3.5 text-[11.5px] text-[var(--text-secondary)]">
              <button type="button" onClick={() => setActiveTab("accounts")} className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] cursor-pointer">
                <Banknote className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                Cash <strong className="tabular-nums text-[var(--text-primary)]">{formatCurrency(metrics.totalCashBalance, cur)}</strong>
              </button>
              <button type="button" onClick={() => setActiveTab("investments")} className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] cursor-pointer">
                <TrendingUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                Investments <strong className="tabular-nums text-[var(--text-primary)]">{formatCurrency(metrics.totalInvestmentsValue, cur, { compact: true })}</strong>
              </button>
              <button type="button" onClick={() => setActiveTab("accounts")} className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] cursor-pointer">
                <CreditCard className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                Card Due <strong className="tabular-nums text-[var(--text-primary)]">{formatCurrency(metrics.totalCreditCardOutstanding, cur)}</strong>
              </button>
              <button type="button" onClick={() => setActiveTab("budgets")} className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] cursor-pointer">
                Budget Left{" "}
                <strong className={`tabular-nums ${metrics.monthlyBudgetRemaining < 0 ? "text-[var(--danger)]" : "text-[var(--accent-text)]"}`}>
                  {formatCurrency(metrics.monthlyBudgetRemaining, cur)}
                </strong>
              </button>
            </div>
          </motion.div>
        )}
      </section>

      {/* Clean-start onboarding strip (zero fake data policy) */}
      {!hasData && (
        <div className="hk-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-l-4 border-l-[var(--accent)]">
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" />
              Your workspace starts completely clean
            </h2>
            <p className="text-xs text-[var(--text-muted)] max-w-xl">
              Add your real accounts and transactions — or optionally load clearly labeled sample data to preview every chart, card, goal, and insight.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button type="button" onClick={() => setActiveTab("accounts")} className="hk-btn-primary text-xs">
              Add First Account
            </button>
            <button type="button" onClick={loadSampleData} className="hk-btn-secondary text-xs">
              Preview Sample Data
            </button>
          </div>
        </div>
      )}

      {/* Pending Detected Transactions Strip */}
      {isVisible("pending_detected") && pendingTx.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="hk-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-[var(--warning)]/30 bg-[var(--warning-soft)]/50 px-5 py-3.5"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--warning)] border border-[var(--warning)]/25">
              <BellRing className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--text-primary)]">
                {pendingTx.length} newly detected transaction{pendingTx.length > 1 ? "s" : ""} waiting for a category
              </p>
              <p className="text-[11.5px] text-[var(--text-secondary)] truncate">
                {formatCurrency(pendingTx[0].amount, cur)} · {pendingTx[0].merchant} · {pendingTx[0].paymentMethod}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openCategorizeModal(pendingTx[0])}
            className="hk-btn-primary text-xs shrink-0 py-2"
          >
            Categorize Now <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      )}

      {/* EXPENSE VISUALIZATION: Range switcher + Donut + Monthly Comparison */}
      {(isVisible("category_chart") || isVisible("cashflow_chart")) && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold tracking-tight text-[var(--text-primary)]">
                Spending Overview
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Interactive breakdown across categories and cashflow
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`relative rounded-lg px-3 py-1.5 text-[11.5px] font-semibold transition cursor-pointer ${
                    range === opt.id
                      ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-5">
            {isVisible("category_chart") && (
              <div className={`hk-card p-6 ${isVisible("cashflow_chart") ? "lg:col-span-5" : "lg:col-span-12"}`}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">By Category</h3>
                  <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                    {formatCurrency(rangeData.totalSpent, cur)}
                  </span>
                </div>

                {rangeData.categories.length === 0 ? (
                  <div className="h-[220px] flex items-center justify-center text-xs text-[var(--text-muted)]">
                    No expenses logged in this timeframe.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="relative h-[196px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={rangeData.categories}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={62}
                            outerRadius={86}
                            paddingAngle={2.5}
                            stroke="none"
                          >
                            {rangeData.categories.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              background: "var(--bg-surface-elevated)",
                              border: "1px solid var(--border-strong)",
                              borderRadius: "12px",
                              fontSize: "12px",
                              color: "var(--text-primary)",
                              boxShadow: "var(--shadow-pop)",
                            }}
                            formatter={(val: number) => formatCurrency(val, cur)}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Spent
                        </span>
                        <span className="text-lg font-extrabold tabular-nums text-[var(--text-primary)]">
                          {formatCurrency(rangeData.totalSpent, cur, { compact: true })}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {rangeData.categories.map((cat) => {
                        const pct = rangeData.totalSpent > 0 ? Math.round((cat.value / rangeData.totalSpent) * 100) : 0;
                        return (
                          <div key={cat.name} className="flex items-center justify-between gap-3 text-xs">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <CategoryIcon category={cat.name} size="sm" />
                              <span className="truncate font-medium text-[var(--text-primary)]">{cat.name}</span>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">{pct}%</span>
                              <span className="font-bold tabular-nums text-[var(--text-primary)] min-w-[58px] text-right">
                                {formatCurrency(cat.value, cur, { compact: true })}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {isVisible("cashflow_chart") && (
              <div className={`hk-card p-6 ${isVisible("category_chart") ? "lg:col-span-7" : "lg:col-span-12"}`}>
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">Income vs Expenses</h3>
                    <p className="text-[11.5px] text-[var(--text-muted)]">
                      {range === "year" ? "12-month cashflow rhythm" : "Last 6 months comparison"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("analytics")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                  >
                    Full Analytics <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyTrend} barGap={6} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => formatCurrency(v, cur, { compact: true })}
                      />
                      <Tooltip
                        cursor={{ fill: "var(--bg-muted)", opacity: 0.45 }}
                        contentStyle={{
                          background: "var(--bg-surface-elevated)",
                          border: "1px solid var(--border-strong)",
                          borderRadius: "12px",
                          fontSize: "12px",
                          boxShadow: "var(--shadow-pop)",
                        }}
                        formatter={(val: number) => formatCurrency(val, cur)}
                      />
                      <Bar dataKey="income" name="Income" fill="#16A36A" radius={[6, 6, 0, 0]} maxBarSize={26} />
                      <Bar dataKey="expense" name="Expenses" fill="#3B4249" radius={[6, 6, 0, 0]} maxBarSize={26} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-4 flex items-center gap-5 text-[11.5px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#16A36A]" /> Income
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#3B4249]" /> Expenses
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TIMELINE + FINANCIAL HEALTH */}
      <section className="grid lg:grid-cols-12 gap-5">
        {isVisible("recent_transactions") && (
          <div className={`hk-card p-6 ${isVisible("health_score") ? "lg:col-span-7" : "lg:col-span-12"}`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold tracking-tight text-[var(--text-primary)]">
                  Recent Transactions
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Click any entry for details · swipe left on mobile for quick actions
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("transactions")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
              >
                View All <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <TransactionTimeline
              transactions={recentTx}
              currency={cur}
              accountNameById={accountNameById}
              onQuickCategorize={(id, category) => categorizeTransaction(id, { category })}
              onDelete={deleteTransaction}
              onToggleReimbursed={(tx) => updateTransaction(tx.id, { reimbursed: !tx.reimbursed })}
              emptyMessage="No transactions recorded yet. Click 'Log Transaction' or 'Test Detection' to begin."
            />
          </div>
        )}

        {isVisible("health_score") && (
          <div className={`hk-card p-6 flex flex-col justify-between gap-5 ${isVisible("recent_transactions") ? "lg:col-span-5" : "lg:col-span-12"}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold tracking-tight text-[var(--text-primary)]">
                  Financial Health
                </h2>
                <p className="text-xs text-[var(--text-muted)]">Live monthly discipline score</p>
              </div>
              <Badge
                tone={
                  metrics.healthScore.score >= 75
                    ? "success"
                    : metrics.healthScore.score >= 50
                    ? "warning"
                    : "danger"
                }
              >
                {metrics.healthScore.grade}
              </Badge>
            </div>

            <div className="flex items-center gap-6">
              <ProgressRing percent={metrics.healthScore.score} size={118} stroke={10} color={healthColor}>
                <span className="text-3xl font-extrabold tracking-tight tabular-nums text-[var(--text-primary)] leading-none">
                  {metrics.healthScore.score}
                </span>
                <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  / 100
                </span>
              </ProgressRing>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {metrics.healthScore.summary}
              </p>
            </div>

            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              {metrics.healthScore.factors.map((f) => (
                <div key={f.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-[var(--text-primary)]">{f.label}</span>
                    <span className="tabular-nums text-[var(--text-muted)]">{f.score} / {f.max}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(f.score / f.max) * 100}%` }}
                      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: healthColor }}
                    />
                  </div>
                </div>
              ))}
              <div className="flex justify-between pt-2 text-[11px] text-[var(--text-muted)]">
                <span>Expense Ratio: <strong className="text-[var(--text-primary)] tabular-nums">{expenseRatio}%</strong></span>
                <span>EMI Burden: <strong className="text-[var(--text-primary)] tabular-nums">{metrics.emiToIncomeRatio.toFixed(0)}%</strong></span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* BOTTOM BENTO: Budgets · Savings Goals · Upcoming EMIs */}
      <section className="grid md:grid-cols-3 gap-5">
        {isVisible("budgets_preview") && (
          <div className="hk-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Monthly Budgets</h3>
              <button type="button" onClick={() => setActiveTab("budgets")} className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer">
                Manage
              </button>
            </div>
            {monthBudgets.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">No budgets set yet.</p>
            ) : (
              <div className="space-y-3.5">
                {monthBudgets.map((b) => {
                  const color = b.pct >= 100 ? "var(--danger)" : b.pct >= 75 ? "var(--warning)" : "var(--accent)";
                  return (
                    <div key={b.id}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-[var(--text-primary)]">{b.category}</span>
                        <span className="tabular-nums text-[var(--text-muted)]">
                          {formatCurrency(b.spent, cur, { decimals: 0 })} / {formatCurrency(b.monthlyLimit, cur, { decimals: 0 })}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, b.pct)}%` }}
                          transition={{ duration: 0.6 }}
                          className="h-full rounded-full"
                          style={{ backgroundColor: color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {isVisible("goals_preview") && (
          <div className="hk-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Savings Goals</h3>
              <button type="button" onClick={() => setActiveTab("goals")} className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer">
                View All
              </button>
            </div>
            {state.goals.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">Create your first savings goal.</p>
            ) : (
              <div className="space-y-3">
                {state.goals.slice(0, 3).map((g) => {
                  const pct = Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100));
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setActiveTab("goals")}
                      className="flex w-full items-center gap-3 rounded-xl p-1.5 hover:bg-[var(--bg-muted)]/60 transition text-left cursor-pointer"
                    >
                      <ProgressRing percent={pct} size={46} stroke={4.5} color="var(--accent)">
                        <span className="text-[10px] font-bold tabular-nums">{pct}%</span>
                      </ProgressRing>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-[var(--text-primary)]">{g.name}</p>
                        <p className="text-[11px] tabular-nums text-[var(--text-muted)]">
                          {formatCurrency(g.currentAmount, cur, { compact: true })} of {formatCurrency(g.targetAmount, cur, { compact: true })}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {isVisible("upcoming_emis") && (
          <div className="hk-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Upcoming EMIs</h3>
              <button type="button" onClick={() => setActiveTab("loans")} className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer">
                Tracker
              </button>
            </div>
            {upcomingLoans.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">Zero active EMIs.</p>
            ) : (
              <div className="space-y-2.5">
                {upcomingLoans.map((l) => {
                  const paid = l.lastPaidMonth === mk;
                  const daysLeft = l.dueDay - new Date().getDate();
                  return (
                    <div
                      key={l.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[var(--text-primary)]">{l.name}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {paid
                            ? "Paid this month"
                            : daysLeft > 0
                            ? `Due in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`
                            : `Due day ${l.dueDay}`}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-extrabold tabular-nums text-[var(--text-primary)]">
                          {formatCurrency(l.emiAmount, cur)}
                        </p>
                        {paid && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--accent)]">
                            <CheckCircle2 className="h-3 w-3" /> Paid
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Customize Dashboard Modal */}
      <Modal
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        title="Customize Dashboard"
        subtitle="Toggle which sections appear on your home view."
      >
        <div className="space-y-2">
          {DEFAULT_DASHBOARD_WIDGETS.map((id) => (
            <label
              key={id}
              className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-4 py-3 cursor-pointer hover:border-[var(--border-strong)] transition"
            >
              <span className="text-xs font-semibold text-[var(--text-primary)]">{WIDGET_LABELS[id]}</span>
              <input
                type="checkbox"
                checked={isVisible(id)}
                onChange={() => toggleWidget(id)}
                className="h-4 w-4 accent-[#16a36a]"
              />
            </label>
          ))}
        </div>
      </Modal>
    </div>
  );
}
