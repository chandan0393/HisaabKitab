"use client";

import React, { useState } from "react";
import { Target, Plus, Trash2, Calendar, Trophy, Sparkles } from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { Badge, EmptyState, Modal, ProgressRing } from "@/components/ui/Primitives";
import { formatCurrency, formatShortDate } from "@/lib/format";
import type { SavingsGoal } from "@/types/finance";

const GOAL_PRESETS = [
  "Emergency Fund",
  "New Car",
  "New Bike",
  "International Trip",
  "House Purchase",
  "Shopping",
  "Personal Goal",
];

const COLORS = ["#10B981", "#6366F1", "#F59E0B", "#EC4899", "#0EA5E9", "#8B5CF6"];

export function GoalsView() {
  const { state, addGoal, deleteGoal, contributeToGoal } = useFinance();
  const cur = state.settings.currency;

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Emergency Fund");
  const [targetAmount, setTargetAmount] = useState("100000");
  const [currentAmount, setCurrentAmount] = useState("0");
  const [targetDate, setTargetDate] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [color, setColor] = useState(COLORS[0]);
  const [reminderEnabled, setReminderEnabled] = useState(true);

  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [contribAmount, setContribAmount] = useState("");
  const [contribNote, setContribNote] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    addGoal({
      name: name.trim() || category,
      category,
      targetAmount: parseFloat(targetAmount) || 10000,
      currentAmount: parseFloat(currentAmount) || 0,
      targetDate,
      color,
      icon: "Target",
      reminderEnabled,
    });
    setCreateOpen(false);
    setName("");
  };

  const handleContribute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    contributeToGoal(contribGoal.id, parseFloat(contribAmount) || 0, contribNote.trim() || undefined);
    setContribGoal(null);
    setContribAmount("");
    setContribNote("");
  };

  const totalTarget = state.goals.reduce((s, g) => s + g.targetAmount, 0);
  const totalSaved = state.goals.reduce((s, g) => s + g.currentAmount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Savings Goals
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Animated progress rings, required monthly savings calculator & milestone celebrations at 25%, 50%, 75%, and 100%.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="hk-btn-primary">
          <Plus className="h-4 w-4" /> New Savings Goal
        </button>
      </div>

      {state.goals.length > 0 && (
        <div className="grid sm:grid-cols-3 gap-3.5">
          <div className="hk-card p-4">
            <p className="text-xs text-[var(--text-muted)] font-semibold">Total Saved Across Goals</p>
            <p className="text-2xl font-extrabold tabular-nums text-emerald-500 mt-1">{formatCurrency(totalSaved, cur)}</p>
          </div>
          <div className="hk-card p-4">
            <p className="text-xs text-[var(--text-muted)] font-semibold">Combined Target</p>
            <p className="text-2xl font-extrabold tabular-nums text-[var(--text-primary)] mt-1">{formatCurrency(totalTarget, cur)}</p>
          </div>
          <div className="hk-card p-4">
            <p className="text-xs text-[var(--text-muted)] font-semibold">Overall Completion</p>
            <p className="text-2xl font-extrabold tabular-nums text-[var(--accent)] mt-1">
              {totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0}%
            </p>
          </div>
        </div>
      )}

      {state.goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No savings goals yet"
          description="Set targets for your Emergency Fund, International Trip, New Bike, Car, or Home Downpayment and track required monthly savings automatically."
          action={<button type="button" onClick={() => setCreateOpen(true)} className="hk-btn-primary"><Plus className="h-4 w-4" /> Create First Goal</button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {state.goals.map((g) => {
            const pct = Math.min(100, (g.currentAmount / g.targetAmount) * 100);
            const remaining = Math.max(0, g.targetAmount - g.currentAmount);
            const now = new Date();
            const td = new Date(g.targetDate);
            const monthsLeft = Math.max(
              1,
              (td.getFullYear() - now.getFullYear()) * 12 + (td.getMonth() - now.getMonth())
            );
            const requiredPerMonth = remaining > 0 ? remaining / monthsLeft : 0;
            const completed = pct >= 100;

            return (
              <div key={g.id} className="hk-card hk-card-hover p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-[var(--text-primary)]">{g.name}</h3>
                      {g.isSample && <Badge tone="sample">Sample</Badge>}
                    </div>
                    <p className="text-xs text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
                      <Calendar className="h-3 w-3" /> Target {formatShortDate(g.targetDate)}
                    </p>
                  </div>
                  <button type="button" onClick={() => deleteGoal(g.id)} className="rounded-lg p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer" aria-label="Delete goal">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center gap-5">
                  <ProgressRing percent={pct} size={96} stroke={9} color={completed ? "#10B981" : g.color}>
                    {completed ? (
                      <Trophy className="h-6 w-6 text-emerald-500" />
                    ) : (
                      <span className="text-lg font-extrabold tabular-nums">{Math.round(pct)}%</span>
                    )}
                  </ProgressRing>
                  <div className="space-y-1.5 text-xs flex-1">
                    <div>
                      <p className="text-[var(--text-muted)]">Saved</p>
                      <p className="text-base font-extrabold tabular-nums text-[var(--text-primary)]">
                        {formatCurrency(g.currentAmount, cur)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-muted)]">Target</p>
                      <p className="font-bold tabular-nums text-[var(--text-secondary)]">
                        {formatCurrency(g.targetAmount, cur)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-[var(--bg-muted)]/60 p-3 text-xs space-y-1">
                  {completed ? (
                    <p className="font-bold text-emerald-500 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" /> Goal Achieved! Celebrate your win!
                    </p>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Remaining</span>
                        <span className="font-bold tabular-nums">{formatCurrency(remaining, cur)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Required / month ({monthsLeft} mo)</span>
                        <span className="font-bold tabular-nums text-[var(--accent)]">
                          {formatCurrency(Math.ceil(requiredPerMonth), cur)}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => { setContribGoal(g); setContribAmount(""); setContribNote(""); }}
                  className="hk-btn-primary w-full"
                >
                  <Plus className="h-4 w-4" /> Add Money to Goal
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Goal Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Savings Goal">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Goal Category</label>
              <select className="hk-input" value={category} onChange={(e) => { setCategory(e.target.value); if (!name) setName(e.target.value); }}>
                {GOAL_PRESETS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Goal Name *</label>
              <input className="hk-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Japan Vacation" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Target Amount ({cur})</label>
              <input type="number" min="1" required className="hk-input tabular-nums" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Already Saved</label>
              <input type="number" min="0" className="hk-input tabular-nums" value={currentAmount} onChange={(e) => setCurrentAmount(e.target.value)} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Target Date</label>
              <input type="date" required className="hk-input" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Ring Color</label>
              <div className="flex gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-7 w-7 rounded-full cursor-pointer ${color === c ? "ring-2 ring-white ring-offset-2 ring-offset-slate-900" : ""}`}
                    style={{ background: c }}
                  />
                ))}
              </div>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input type="checkbox" checked={reminderEnabled} onChange={(e) => setReminderEnabled(e.target.checked)} className="h-4 w-4 accent-indigo-500" />
            Enable monthly goal reminders
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button type="button" onClick={() => setCreateOpen(false)} className="hk-btn-secondary">Cancel</button>
            <button type="submit" className="hk-btn-primary">Create Goal</button>
          </div>
        </form>
      </Modal>

      {/* Contribute Modal */}
      <Modal
        open={Boolean(contribGoal)}
        onClose={() => setContribGoal(null)}
        title={`Add Money — ${contribGoal?.name || ""}`}
        subtitle="Milestones trigger confetti celebrations automatically!"
      >
        <form onSubmit={handleContribute} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Amount ({cur})</label>
            <input type="number" min="1" step="0.01" required autoFocus className="hk-input text-lg font-bold tabular-nums" value={contribAmount} onChange={(e) => setContribAmount(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Note (optional)</label>
            <input className="hk-input" value={contribNote} onChange={(e) => setContribNote(e.target.value)} placeholder="e.g. Monthly bonus contribution" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setContribGoal(null)} className="hk-btn-secondary">Cancel</button>
            <button type="submit" className="hk-btn-primary">Add Contribution</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
