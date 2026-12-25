"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Landmark,
  Banknote,
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  TrendingUp,
  CreditCard,
  ReceiptIndianRupee,
  Wallet,
  CalendarClock,
  BellRing,
  Sparkles,
  Plus,
  SlidersHorizontal,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
} from "@/lib/analytics";
import {
  CATEGORY_EMOJI,
  currentMonthKey,
  formatCurrency,
  formatShortDate,
  getCategoryColor,
} from "@/lib/format";
import { AnimatedMoney, Badge, ProgressRing, Modal } from "@/components/ui/Primitives";
import type { DashboardWidgetId } from "@/types/finance";

const WIDGET_LABELS: Record<DashboardWidgetId, string> = {
  pending_detected: "Detected Transactions Alert",
  kpis: "Financial KPI Cards",
  health_score: "Monthly Health Score",
  cashflow_chart: "Income vs Expense Trend",
  category_chart: "Spending Breakdown",
  budgets_preview: "Budget Tracker Preview",
  upcoming_emis: "Upcoming EMIs",
  goals_preview: "Savings Goals Preview",
  recent_transactions: "Recent Activity",
};

export function DashboardView() {
  const {
    state,
    setActiveTab,
    setAddTxModalOpen,
    openCategorizeModal,
    loadSampleData,
    updateSettings,
    ingestRawNotification,
  } = useFinance();
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const mk = currentMonthKey();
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

  const monthlyTrend = useMemo(() => buildMonthlyTrend(state.transactions, 6), [state.transactions]);

  const categoryData = useMemo(() => {
    const map = computeMonthlyCategorySpend(state.transactions, mk);
    return Object.entries(map)
      .map(([name, value]) => ({ name, value: Math.round(value), color: getCategoryColor(name) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 7);
  }, [state.transactions, mk]);

  const pendingTx = useMemo(
    () => state.transactions.filter((t) => t.status === "pending_categorization"),
    [state.transactions]
  );

  const recentTx = useMemo(
    () =>
      [...state.transactions]
        .filter((t) => t.status !== "duplicate")
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 6),
    [state.transactions]
  );

  const monthBudgets = useMemo(() => {
    const catSpend = computeMonthlyCategorySpend(state.transactions, mk);
    return state.budgets
      .filter((b) => b.month === mk)
      .map((b) => {
        const spent = catSpend[b.category] || 0;
        return { ...b, spent, pct: Math.min(140, (spent / b.monthlyLimit) * 100) };
      })
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 4);
  }, [state.budgets, state.transactions, mk]);

  const upcomingLoans = useMemo(
    () => state.loans.filter((l) => l.outstandingPrincipal > 0).sort((a, b) => a.dueDay - b.dueDay).slice(0, 4),
    [state.loans]
  );

  const toggleWidget = (id: DashboardWidgetId) => {
    const next = widgets.includes(id)
      ? widgets.filter((w) => w !== id)
      : DEFAULT_DASHBOARD_WIDGETS.filter((w) => w === id || widgets.includes(w));
    updateSettings({ dashboardWidgets: next });
  };

  const hasData =
    state.accounts.length > 0 ||
    state.transactions.length > 0 ||
    state.loans.length > 0 ||
    state.investments.length > 0;

  const healthColor =
    metrics.healthScore.score >= 80
      ? "#10B981"
      : metrics.healthScore.score >= 65
      ? "#6366F1"
      : metrics.healthScore.score >= 45
      ? "#F59E0B"
      : "#F43F5E";

  const kpiCards = [
    { label: "Total Bank Balance", value: metrics.totalBankBalance, icon: Landmark, accent: "from-indigo-500 to-blue-500", tab: "accounts" as const },
    { label: "Cash Balance", value: metrics.totalCashBalance, icon: Banknote, accent: "from-amber-500 to-orange-500", tab: "accounts" as const },
    { label: "Income (This Month)", value: metrics.monthlyIncome, icon: ArrowDownLeft, accent: "from-emerald-500 to-teal-500", tab: "transactions" as const },
    { label: "Expenses (This Month)", value: metrics.monthlyExpenses, icon: ArrowUpRight, accent: "from-rose-500 to-pink-500", tab: "transactions" as const },
    { label: "Total Savings", value: metrics.totalSavingsBalance, icon: PiggyBank, accent: "from-teal-500 to-emerald-500", tab: "goals" as const },
    { label: "Total Investments", value: metrics.totalInvestmentsValue, icon: TrendingUp, accent: "from-violet-500 to-purple-500", tab: "investments" as const },
    { label: "Outstanding Loans", value: metrics.totalOutstandingLoans, icon: ReceiptIndianRupee, accent: "from-slate-500 to-slate-700", tab: "loans" as const },
    { label: "Monthly EMI Payments", value: metrics.totalMonthlyEmi, icon: CalendarClock, accent: "from-orange-500 to-rose-500", tab: "loans" as const },
    { label: "Credit Card Outstanding", value: metrics.totalCreditCardOutstanding, icon: CreditCard, accent: "from-pink-500 to-rose-600", tab: "accounts" as const },
    { label: "Budget Remaining", value: metrics.monthlyBudgetRemaining, icon: Wallet, accent: metrics.monthlyBudgetRemaining >= 0 ? "from-sky-500 to-indigo-500" : "from-rose-600 to-red-600", tab: "budgets" as const },
  ];

  const simulateGPay = () => {
    ingestRawNotification(
      `Paid ₹450 to Swiggy using Google Pay. UPI Ref: ${Date.now().toString().slice(-10)}`,
      { sourceApp: "Google Pay", platform: "android" }
    );
  };

  return (
    <div className="space-y-6">
      {/* Greeting Header & Net Worth Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-gradient-to-br from-indigo-600 via-violet-600 to-slate-900 p-6 sm:p-7 text-white shadow-xl">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-200">
              {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight">
              Hello, {state.profile?.name?.split(" ")[0] || "there"} 👋
            </h1>
            <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <div>
                <p className="text-xs text-indigo-100/80">Estimated Net Worth</p>
                <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                  <AnimatedMoney value={metrics.netWorth} currency={cur} />
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-md px-3 py-1 text-xs font-semibold">
                <span>Savings Rate:</span>
                <span className={metrics.savingsRate >= 20 ? "text-emerald-300" : "text-amber-300"}>
                  {metrics.savingsRate.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setAddTxModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-indigo-700 shadow-lg hover:bg-indigo-50 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Add Transaction
            </button>
            <button
              type="button"
              onClick={simulateGPay}
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/25 transition cursor-pointer"
            >
              <BellRing className="h-4 w-4" /> Test Detection
            </button>
            <button
              type="button"
              onClick={() => setCustomizeOpen(true)}
              aria-label="Customize dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/20 p-2.5 text-white hover:bg-white/20 transition cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Onboarding clean-start prompt when empty */}
      {!hasData && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="hk-card p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-[var(--accent)]/30 bg-[var(--accent-soft)]/30"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[var(--accent)]" />
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Your production workspace starts clean
              </h2>
            </div>
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
              Zero fake numbers are shown by default. Add your first bank account and transaction — or optionally load clearly labeled <strong>sample data</strong> to explore every chart, AI insight, and EMI calculator.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button type="button" onClick={() => setActiveTab("accounts")} className="hk-btn-primary">
              <Plus className="h-4 w-4" /> Add Bank Account
            </button>
            <button type="button" onClick={loadSampleData} className="hk-btn-secondary">
              <Sparkles className="h-4 w-4 text-amber-400" /> Explore Sample Data
            </button>
          </div>
        </motion.div>
      )}

      {/* Pending Detected Transactions Strip */}
      {isVisible("pending_detected") && pendingTx.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/12 via-orange-500/8 to-transparent p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-500 animate-pulse">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--text-primary)]">
                {pendingTx.length} new transaction{pendingTx.length > 1 ? "s" : ""} awaiting categorization
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Latest: {formatCurrency(pendingTx[0].amount, cur)} at {pendingTx[0].merchant} via {pendingTx[0].paymentMethod}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openCategorizeModal(pendingTx[0])}
            className="hk-btn-primary shrink-0 bg-gradient-to-r from-amber-500 to-orange-500 shadow-amber-500/20"
          >
            Categorize Now <ArrowRight className="h-4 w-4" />
          </button>
        </motion.div>
      )}

      {/* 10 Financial KPI Cards */}
      {isVisible("kpis") && (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
          {kpiCards.map((card, idx) => (
            <motion.button
              key={card.label}
              type="button"
              onClick={() => setActiveTab(card.tab)}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
              className="hk-card hk-card-hover p-4 text-left flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--text-muted)] leading-tight">
                  {card.label}
                </span>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${card.accent} text-white shadow-sm`}>
                  <card.icon className="h-4 w-4" />
                </span>
              </div>
              <p className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                <AnimatedMoney value={card.value} currency={cur} compact={Math.abs(card.value) >= 1_00_000} />
              </p>
            </motion.button>
          ))}
        </div>
      )}

      {/* Charts & Financial Health Score */}
      <div className="grid lg:grid-cols-12 gap-5">
        {isVisible("cashflow_chart") && (
          <div className={`hk-card p-5 ${isVisible("health_score") ? "lg:col-span-8" : "lg:col-span-12"}`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">Income vs Expense Trend</h2>
                <p className="text-xs text-[var(--text-muted)]">Last 6 months cashflow overview</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("analytics")}
                className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                Full Report →
              </button>
            </div>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyTrend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="hk-inc" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="hk-exp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#8b9bb5" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#8b9bb5" }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCurrency(v, cur, { compact: true })} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--bg-surface-elevated)",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "14px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number) => formatCurrency(val, cur)}
                  />
                  <Area type="monotone" dataKey="income" name="Income" stroke="#10B981" strokeWidth={2.5} fill="url(#hk-inc)" />
                  <Area type="monotone" dataKey="expense" name="Expenses" stroke="#F43F5E" strokeWidth={2.5} fill="url(#hk-exp)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {isVisible("health_score") && (
          <div className="hk-card p-5 lg:col-span-4 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">Financial Health</h2>
                <p className="text-xs text-[var(--text-muted)]">Monthly composite score</p>
              </div>
              <Badge
                tone={
                  metrics.healthScore.score >= 80
                    ? "success"
                    : metrics.healthScore.score >= 65
                    ? "accent"
                    : metrics.healthScore.score >= 45
                    ? "warning"
                    : "danger"
                }
              >
                {metrics.healthScore.grade}
              </Badge>
            </div>

            <div className="flex justify-center py-1">
              <ProgressRing percent={metrics.healthScore.score} size={138} stroke={12} color={healthColor}>
                <span className="text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
                  {metrics.healthScore.score}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  out of 100
                </span>
              </ProgressRing>
            </div>

            <div className="space-y-2">
              {metrics.healthScore.factors.map((f) => (
                <div key={f.label}>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-semibold text-[var(--text-secondary)]">{f.label}</span>
                    <span className="tabular-nums text-[var(--text-muted)]">{f.score}/{f.max}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${(f.score / f.max) * 100}%`, backgroundColor: healthColor }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Category Breakdown + Budgets + EMIs */}
      <div className="grid lg:grid-cols-12 gap-5">
        {isVisible("category_chart") && (
          <div className="hk-card p-5 lg:col-span-5">
            <h2 className="text-base font-bold text-[var(--text-primary)]">This Month by Category</h2>
            <p className="text-xs text-[var(--text-muted)] mb-3">Interactive spending distribution</p>
            {categoryData.length === 0 ? (
              <div className="h-[220px] flex items-center justify-center text-xs text-[var(--text-muted)]">
                No expenses recorded this month yet.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3 items-center">
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={categoryData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3}>
                        {categoryData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} stroke="none" />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: number) => formatCurrency(val, cur)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2">
                  {categoryData.map((c) => (
                    <div key={c.name} className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: c.color }} />
                        <span className="truncate text-[var(--text-secondary)]">{c.name}</span>
                      </div>
                      <span className="font-semibold tabular-nums text-[var(--text-primary)] shrink-0">
                        {formatCurrency(c.value, cur, { compact: true })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {isVisible("budgets_preview") && (
          <div className="hk-card p-5 lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">Budgets</h2>
                <p className="text-xs text-[var(--text-muted)]">Monthly category guardrails</p>
              </div>
              <button type="button" onClick={() => setActiveTab("budgets")} className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer">
                Manage →
              </button>
            </div>
            {monthBudgets.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                No budgets set for this month. Set category limits to get 50/75/90/100% alerts.
              </p>
            ) : (
              <div className="space-y-3.5">
                {monthBudgets.map((b) => {
                  const tone = b.pct >= 100 ? "#F43F5E" : b.pct >= 75 ? "#F59E0B" : "#10B981";
                  return (
                    <div key={b.id}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {CATEGORY_EMOJI[b.category]} {b.category}
                        </span>
                        <span className="tabular-nums text-[var(--text-muted)]">
                          {formatCurrency(b.spent, cur, { decimals: 0 })} / {formatCurrency(b.monthlyLimit, cur, { decimals: 0 })}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, b.pct)}%` }}
                          transition={{ duration: 0.7 }}
                          className="h-full rounded-full"
                          style={{ backgroundColor: tone }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {isVisible("upcoming_emis") && (
          <div className="hk-card p-5 lg:col-span-3 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--text-primary)]">Upcoming EMIs</h2>
              <button type="button" onClick={() => setActiveTab("loans")} className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer">
                All →
              </button>
            </div>
            {upcomingLoans.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--text-muted)]">No active EMIs.</p>
            ) : (
              <div className="space-y-2.5">
                {upcomingLoans.map((l) => {
                  const paid = l.lastPaidMonth === mk;
                  return (
                    <div key={l.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate text-[var(--text-primary)]">{l.name}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">Due day {l.dueDay}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold tabular-nums">{formatCurrency(l.emiAmount, cur)}</p>
                        {paid ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-500">
                            <CheckCircle2 className="h-3 w-3" /> Paid
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-amber-500">Pending</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Goals & Recent Transactions */}
      <div className="grid lg:grid-cols-12 gap-5">
        {isVisible("goals_preview") && (
          <div className="hk-card p-5 lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--text-primary)]">Savings Goals</h2>
              <button type="button" onClick={() => setActiveTab("goals")} className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer">
                View All →
              </button>
            </div>
            {state.goals.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--text-muted)]">Create your first goal to track progress rings.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {state.goals.slice(0, 3).map((g) => {
                  const pct = Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100));
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setActiveTab("goals")}
                      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/40 p-3 flex flex-col items-center gap-2 hover:border-[var(--border-strong)] transition cursor-pointer"
                    >
                      <ProgressRing percent={pct} size={68} stroke={6} color={g.color}>
                        <span className="text-xs font-extrabold tabular-nums">{pct}%</span>
                      </ProgressRing>
                      <p className="text-xs font-bold text-[var(--text-primary)] line-clamp-1">{g.name}</p>
                      <p className="text-[10px] text-[var(--text-muted)] tabular-nums">
                        {formatCurrency(g.currentAmount, cur, { compact: true })} / {formatCurrency(g.targetAmount, cur, { compact: true })}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {isVisible("recent_transactions") && (
          <div className={`hk-card p-5 space-y-3 ${isVisible("goals_preview") ? "lg:col-span-7" : "lg:col-span-12"}`}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--text-primary)]">Recent Transactions</h2>
              <button type="button" onClick={() => setActiveTab("transactions")} className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer">
                See All →
              </button>
            </div>
            {recentTx.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--text-muted)]">No transactions recorded yet.</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {recentTx.map((tx) => (
                  <div
                    key={tx.id}
                    onClick={() =>
                      tx.status === "pending_categorization"
                        ? openCategorizeModal(tx)
                        : setActiveTab("transactions")
                    }
                    className="flex items-center justify-between gap-3 py-2.5 cursor-pointer hover:bg-[var(--bg-muted)]/40 -mx-2 px-2 rounded-xl transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base"
                        style={{ backgroundColor: `${getCategoryColor(tx.category)}20` }}
                      >
                        {CATEGORY_EMOJI[tx.category] || "📌"}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate text-[var(--text-primary)]">
                          {tx.merchant}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {tx.status === "pending_categorization" ? "Pending categorization • " : `${tx.category} • `}
                          {tx.paymentMethod} • {formatShortDate(tx.date)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-sm font-bold tabular-nums shrink-0 ${
                        tx.type === "income" ? "text-emerald-500" : "text-[var(--text-primary)]"
                      }`}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {formatCurrency(tx.amount, cur)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Customize Dashboard Modal */}
      <Modal
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        title="Customize Dashboard"
        subtitle="Show or hide cards to tailor your financial overview."
      >
        <div className="space-y-2.5">
          {DEFAULT_DASHBOARD_WIDGETS.map((id) => (
            <label
              key={id}
              className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 px-4 py-3 cursor-pointer"
            >
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {WIDGET_LABELS[id]}
              </span>
              <input
                type="checkbox"
                checked={isVisible(id)}
                onChange={() => toggleWidget(id)}
                className="h-4 w-4 accent-indigo-500"
              />
            </label>
          ))}
        </div>
      </Modal>
    </div>
  );
}
