"use client";

import React, { useMemo, useState } from "react";
import { Download, FileSpreadsheet, FileText, BarChart3 } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  Legend,
} from "recharts";
import { useFinance } from "@/components/providers/FinanceProvider";
import { EmptyState } from "@/components/ui/Primitives";
import {
  buildMonthlyTrend,
  computeDashboardMetrics,
  computeMonthlyCategorySpend,
  getPreviousMonthKey,
} from "@/lib/analytics";
import {
  currentMonthKey,
  formatCurrency,
  getCategoryColor,
  PAYMENT_METHOD_COLORS,
} from "@/lib/format";
import {
  exportFinancialPDF,
  exportTransactionsCSV,
  exportTransactionsExcel,
} from "@/lib/export-utils";
import { detectRecurringPatterns } from "@/lib/transaction-parser";
import type { PaymentMethod } from "@/types/finance";

export function AnalyticsView() {
  const { state } = useFinance();
  const cur = state.settings.currency;
  const mk = currentMonthKey();
  const prevMk = getPreviousMonthKey(mk);
  const [range, setRange] = useState<"daily" | "weekly" | "monthly" | "annual">("monthly");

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

  const monthlyTrend = useMemo(() => buildMonthlyTrend(state.transactions, range === "annual" ? 12 : 6), [state.transactions, range]);

  const catComparison = useMemo(() => {
    const curr = computeMonthlyCategorySpend(state.transactions, mk);
    const prev = computeMonthlyCategorySpend(state.transactions, prevMk);
    const keys = Array.from(new Set([...Object.keys(curr), ...Object.keys(prev)]));
    return keys
      .map((k) => ({
        category: k.replace(" & Transportation", "").replace(" & Healthcare", ""),
        thisMonth: Math.round(curr[k] || 0),
        lastMonth: Math.round(prev[k] || 0),
        color: getCategoryColor(k),
      }))
      .sort((a, b) => b.thisMonth - a.thisMonth)
      .slice(0, 7);
  }, [state.transactions, mk, prevMk]);

  const methodBreakdown = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {};
    for (const tx of state.transactions.filter((t) => t.type === "expense" && t.status !== "duplicate")) {
      if (!map[tx.paymentMethod]) map[tx.paymentMethod] = { count: 0, total: 0 };
      map[tx.paymentMethod].count++;
      map[tx.paymentMethod].total += tx.amount;
    }
    return Object.entries(map)
      .map(([method, v]) => ({
        method,
        ...v,
        color: PAYMENT_METHOD_COLORS[method as PaymentMethod] || "#6366F1",
      }))
      .sort((a, b) => b.count - a.count);
  }, [state.transactions]);

  const highestDays = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of state.transactions.filter((t) => t.type === "expense" && t.status !== "duplicate")) {
      const d = tx.date.slice(0, 10);
      map[d] = (map[d] || 0) + tx.amount;
    }
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [state.transactions]);

  const recurring = useMemo(() => detectRecurringPatterns(state.transactions), [state.transactions]);
  const momDelta =
    metrics.lastMonthExpenses > 0
      ? ((metrics.monthlyExpenses - metrics.lastMonthExpenses) / metrics.lastMonthExpenses) * 100
      : 0;

  const summaryRows = [
    { Metric: "Net Worth", Value: formatCurrency(metrics.netWorth, cur) },
    { Metric: "Monthly Income", Value: formatCurrency(metrics.monthlyIncome, cur) },
    { Metric: "Monthly Expenses", Value: formatCurrency(metrics.monthlyExpenses, cur) },
    { Metric: "Savings Rate", Value: `${metrics.savingsRate.toFixed(1)}%` },
    { Metric: "EMI-to-Income Ratio", Value: `${metrics.emiToIncomeRatio.toFixed(1)}%` },
    { Metric: "Financial Health Score", Value: `${metrics.healthScore.score}/100` },
  ];

  if (state.transactions.length === 0) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-extrabold tracking-tight">Financial Reports & Analytics</h1>
        <EmptyState
          icon={BarChart3}
          title="No analytics data yet"
          description="Record transactions or import a bank statement CSV/Excel to generate MoM comparisons, savings rate trends, payment-method stats & PDF/Excel reports."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Reports & Analytics
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Deep spending intelligence, MoM comparisons, payment methods, EMI ratio & downloadable exports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => exportTransactionsCSV(state.transactions)} className="hk-btn-secondary text-xs">
            <FileText className="h-3.5 w-3.5" /> CSV
          </button>
          <button type="button" onClick={() => exportTransactionsExcel(state.transactions, summaryRows)} className="hk-btn-secondary text-xs">
            <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
          </button>
          <button
            type="button"
            onClick={() =>
              exportFinancialPDF({
                title: "Comprehensive Financial Report",
                currency: cur,
                summary: summaryRows.map((r) => ({ label: r.Metric, value: r.Value.replace("₹", "Rs. ") })),
                transactions: state.transactions,
              })
            }
            className="hk-btn-primary text-xs"
          >
            <Download className="h-3.5 w-3.5" /> Export PDF
          </button>
        </div>
      </div>

      {/* Period toggle */}
      <div className="flex gap-2">
        {(["daily", "weekly", "monthly", "annual"] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRange(r)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold capitalize cursor-pointer ${
              range === r ? "bg-[var(--accent)] text-white" : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      {/* Core Ratios */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="hk-card p-4">
          <p className="text-xs text-[var(--text-muted)] font-semibold">Savings Rate</p>
          <p className="text-2xl font-extrabold tabular-nums text-emerald-500 mt-1">{metrics.savingsRate.toFixed(1)}%</p>
        </div>
        <div className="hk-card p-4">
          <p className="text-xs text-[var(--text-muted)] font-semibold">MoM Spending Delta</p>
          <p className={`text-2xl font-extrabold tabular-nums mt-1 ${momDelta > 0 ? "text-rose-500" : "text-emerald-500"}`}>
            {momDelta >= 0 ? "+" : ""}{momDelta.toFixed(1)}%
          </p>
        </div>
        <div className="hk-card p-4">
          <p className="text-xs text-[var(--text-muted)] font-semibold">EMI-to-Income Ratio</p>
          <p className={`text-2xl font-extrabold tabular-nums mt-1 ${metrics.emiToIncomeRatio > 35 ? "text-rose-500" : "text-[var(--accent)]"}`}>
            {metrics.emiToIncomeRatio.toFixed(1)}%
          </p>
        </div>
        <div className="hk-card p-4">
          <p className="text-xs text-[var(--text-muted)] font-semibold">Net Worth</p>
          <p className="text-2xl font-extrabold tabular-nums mt-1">{formatCurrency(metrics.netWorth, cur, { compact: true })}</p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="hk-card p-5 lg:col-span-7">
          <h2 className="text-base font-bold mb-1">Income vs Expense vs Savings</h2>
          <p className="text-xs text-[var(--text-muted)] mb-4">{range === "annual" ? "12-month trajectory" : "6-month comparison"}</p>
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#8b9bb5" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#8b9bb5" }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCurrency(v, cur, { compact: true })} />
                <Tooltip formatter={(val: number) => formatCurrency(val, cur)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="income" name="Income" fill="#10B981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#F43F5E" radius={[6, 6, 0, 0]} />
                <Bar dataKey="savings" name="Net Savings" fill="#6366F1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="hk-card p-5 lg:col-span-5">
          <h2 className="text-base font-bold mb-1">Category MoM Comparison</h2>
          <p className="text-xs text-[var(--text-muted)] mb-4">This month vs last month</p>
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={catComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 10, fill: "#8b9bb5" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#8b9bb5" }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCurrency(v, cur, { compact: true })} />
                <Tooltip formatter={(val: number) => formatCurrency(val, cur)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="thisMonth" name="This Month" stroke="#6366F1" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="lastMonth" name="Last Month" stroke="#94A3B8" strokeWidth={2} strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom insights row */}
      <div className="grid md:grid-cols-3 gap-5">
        <div className="hk-card p-5 space-y-3">
          <h3 className="text-sm font-bold">Most Used Payment Methods</h3>
          <div className="space-y-2.5">
            {methodBreakdown.slice(0, 6).map((m) => (
              <div key={m.method} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[var(--text-secondary)]">{m.method} ({m.count}×)</span>
                  <span className="tabular-nums font-bold">{formatCurrency(m.total, cur, { compact: true })}</span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(m.count / Math.max(methodBreakdown[0]?.count || 1, 1)) * 100}%`,
                      background: m.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="hk-card p-5 space-y-3">
          <h3 className="text-sm font-bold">Highest Spending Days</h3>
          <div className="space-y-2">
            {highestDays.map(([date, amt], i) => (
              <div key={date} className="flex items-center justify-between rounded-xl bg-[var(--bg-muted)]/60 px-3 py-2 text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">#{i + 1} • {date}</span>
                <span className="font-bold tabular-nums text-rose-500">{formatCurrency(amt, cur)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="hk-card p-5 space-y-3">
          <h3 className="text-sm font-bold">Recurring Expenses</h3>
          {recurring.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">No recurring patterns detected yet.</p>
          ) : (
            <div className="space-y-2">
              {recurring.slice(0, 5).map((r) => (
                <div key={r.merchant} className="flex items-center justify-between rounded-xl bg-[var(--bg-muted)]/60 px-3 py-2 text-xs">
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">{r.merchant}</p>
                    <p className="text-[10px] text-[var(--text-muted)] capitalize">{r.interval} • {r.occurrences}× seen</p>
                  </div>
                  <span className="font-bold tabular-nums">{formatCurrency(r.averageAmount, cur)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
