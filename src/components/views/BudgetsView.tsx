"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { PieChart as PieIcon, Plus, Trash2, AlertTriangle, Lightbulb } from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { Badge, EmptyState, Modal } from "@/components/ui/Primitives";
import { currentMonthKey, formatCurrency } from "@/lib/format";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { computeMonthlyCategorySpend, getPreviousMonthKey } from "@/lib/analytics";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/types/finance";

export function BudgetsView() {
  const { state, upsertBudget, deleteBudget } = useFinance();
  const cur = state.settings.currency;
  const mk = currentMonthKey();
  const prevMk = getPreviousMonthKey(mk);
  const [modalOpen, setModalOpen] = useState(false);
  const [category, setCategory] = useState<ExpenseCategory>("Food & Dining");
  const [limit, setLimit] = useState("5000");

  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const remainingDays = Math.max(1, daysInMonth - now.getDate() + 1);

  const catSpend = useMemo(() => computeMonthlyCategorySpend(state.transactions, mk), [state.transactions, mk]);
  const prevCatSpend = useMemo(() => computeMonthlyCategorySpend(state.transactions, prevMk), [state.transactions, prevMk]);

  const monthBudgets = useMemo(
    () =>
      state.budgets
        .filter((b) => b.month === mk)
        .map((b) => {
          const spent = catSpend[b.category] || 0;
          const prev = prevCatSpend[b.category] || 0;
          const remaining = b.monthlyLimit - spent;
          const pct = (spent / b.monthlyLimit) * 100;
          const dailyLimit = Math.max(0, remaining) / remainingDays;
          const suggested = prev > 0 ? Math.ceil((prev * 1.05) / 100) * 100 : null;
          return { ...b, spent, prev, remaining, pct, dailyLimit, suggested };
        })
        .sort((a, b) => b.pct - a.pct),
    [state.budgets, mk, catSpend, prevCatSpend, remainingDays]
  );

  const totalLimit = monthBudgets.reduce((s, b) => s + b.monthlyLimit, 0);
  const totalSpent = monthBudgets.reduce((s, b) => s + b.spent, 0);
  const overallPct = totalLimit > 0 ? (totalSpent / totalLimit) * 100 : 0;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(limit);
    if (num > 0) upsertBudget(category, num, mk);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Monthly Budget Planner
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Automatic notifications trigger at <strong>50%, 75%, 90%, and 100%</strong> of every category budget ({remainingDays} days left this month).
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="hk-btn-primary">
          <Plus className="h-4 w-4" /> Set Category Budget
        </button>
      </div>

      {/* Overall Summary */}
      {monthBudgets.length > 0 && (
        <div className="hk-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)]">Overall Monthly Budget ({mk})</p>
              <p className="text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
                {formatCurrency(totalSpent, cur)} <span className="text-sm font-medium text-[var(--text-muted)]">of {formatCurrency(totalLimit, cur)}</span>
              </p>
            </div>
            <Badge tone={overallPct >= 100 ? "danger" : overallPct >= 75 ? "warning" : "success"}>
              {overallPct.toFixed(0)}% consumed
            </Badge>
          </div>
          <div className="h-3 rounded-full bg-[var(--bg-muted)] overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, overallPct)}%` }}
              transition={{ duration: 0.7 }}
              className="h-full rounded-full"
              style={{ background: overallPct >= 100 ? "var(--danger)" : overallPct >= 75 ? "var(--warning)" : "var(--accent)" }}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span>Remaining: <strong className={totalLimit - totalSpent >= 0 ? "text-emerald-500" : "text-rose-500"}>{formatCurrency(totalLimit - totalSpent, cur)}</strong></span>
            <span>Daily Safe Spend: <strong>{formatCurrency(Math.max(0, totalLimit - totalSpent) / remainingDays, cur)}/day</strong></span>
          </div>
        </div>
      )}

      {monthBudgets.length === 0 ? (
        <EmptyState
          icon={PieIcon}
          title="No monthly budgets configured"
          description="Set category budgets like Food ₹5,000, Shopping ₹3,000, Groceries ₹4,000 to get daily spending limits and proactive over-budget alerts."
          action={<button type="button" onClick={() => setModalOpen(true)} className="hk-btn-primary"><Plus className="h-4 w-4" /> Create First Budget</button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {monthBudgets.map((b) => {
            const barColor = b.pct >= 100 ? "var(--danger)" : b.pct >= 90 ? "var(--danger)" : b.pct >= 75 ? "var(--warning)" : "var(--accent)";
            return (
              <div key={b.id} className="hk-card hk-card-hover p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <CategoryIcon category={b.category} size="md" />
                    <div>
                      <h3 className="text-sm font-bold text-[var(--text-primary)]">{b.category}</h3>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {formatCurrency(b.dailyLimit, cur, { decimals: 0 })}/day remaining
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteBudget(b.id)}
                    className="rounded-lg p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                    aria-label="Delete budget"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <div className="flex justify-between items-baseline text-xs mb-1.5">
                    <span className="font-bold tabular-nums text-[var(--text-primary)]">
                      {formatCurrency(b.spent, cur)} spent
                    </span>
                    <span className="text-[var(--text-muted)] tabular-nums">
                      Limit {formatCurrency(b.monthlyLimit, cur)}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, b.pct)}%` }}
                      transition={{ duration: 0.7 }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: barColor }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px]">
                    <span className={b.remaining >= 0 ? "text-emerald-500 font-semibold" : "text-rose-500 font-semibold"}>
                      {b.remaining >= 0 ? `${formatCurrency(b.remaining, cur)} left` : `Over by ${formatCurrency(Math.abs(b.remaining), cur)}`}
                    </span>
                    <span className="font-bold tabular-nums text-[var(--text-muted)]">{b.pct.toFixed(0)}%</span>
                  </div>
                </div>

                {/* Threshold pills */}
                <div className="flex items-center gap-1.5">
                  {[50, 75, 90, 100].map((t) => (
                    <span
                      key={t}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        b.pct >= t
                          ? t >= 90
                            ? "bg-rose-500/20 text-rose-500"
                            : "bg-amber-500/20 text-amber-500"
                          : "bg-[var(--bg-muted)] text-[var(--text-muted)]"
                      }`}
                    >
                      {t}%
                    </span>
                  ))}
                  {b.pct >= 100 && <AlertTriangle className="h-3.5 w-3.5 text-rose-500 ml-auto" />}
                </div>

                {b.suggested && Math.abs(b.suggested - b.monthlyLimit) >= 300 && (
                  <button
                    type="button"
                    onClick={() => upsertBudget(b.category, b.suggested!, mk)}
                    className="w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)]/50 px-3 py-2 text-[11px] text-[var(--accent-text)] hover:bg-[var(--accent-soft)] transition cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Lightbulb className="h-3.5 w-3.5" /> Last mo: {formatCurrency(b.prev, cur)}
                    </span>
                    <span className="font-bold">Set {formatCurrency(b.suggested, cur)}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Set Monthly Category Budget">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Category</label>
            <select className="hk-input" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Monthly Limit ({cur})</label>
            <input type="number" min="1" step="100" required className="hk-input text-lg font-bold tabular-nums" value={limit} onChange={(e) => setLimit(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button type="button" onClick={() => setModalOpen(false)} className="hk-btn-secondary">Cancel</button>
            <button type="submit" className="hk-btn-primary">Save Budget</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
