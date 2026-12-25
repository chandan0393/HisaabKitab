"use client";

import React, { useMemo, useState } from "react";
import { TrendingUp, Plus, Trash2, Edit3 } from "lucide-react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { useFinance } from "@/components/providers/FinanceProvider";
import { Badge, EmptyState, Modal } from "@/components/ui/Primitives";
import { formatCurrency } from "@/lib/format";
import type { Investment, InvestmentType } from "@/types/finance";

const INV_TYPES: { id: InvestmentType; label: string; color: string }[] = [
  { id: "mutual_fund", label: "Mutual Fund / SIP", color: "#6366F1" },
  { id: "stock", label: "Stocks / Equity", color: "#10B981" },
  { id: "fd", label: "Fixed Deposit (FD)", color: "#0EA5E9" },
  { id: "ppf_epf", label: "PPF / EPF", color: "#14B8A6" },
  { id: "gold", label: "Gold / SGB", color: "#F59E0B" },
  { id: "bond", label: "Bonds / Debt", color: "#8B5CF6" },
  { id: "crypto", label: "Crypto", color: "#EC4899" },
  { id: "other", label: "Other", color: "#64748B" },
];

export function InvestmentsView() {
  const { state, addInvestment, updateInvestment, deleteInvestment } = useFinance();
  const cur = state.settings.currency;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Investment | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<InvestmentType>("mutual_fund");
  const [invested, setInvested] = useState("");
  const [currentVal, setCurrentVal] = useState("");
  const [monthlySip, setMonthlySip] = useState("");
  const [platform, setPlatform] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));

  const openNew = () => {
    setEditing(null);
    setName("");
    setType("mutual_fund");
    setInvested("");
    setCurrentVal("");
    setMonthlySip("");
    setPlatform("");
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setModalOpen(true);
  };

  const openEdit = (inv: Investment) => {
    setEditing(inv);
    setName(inv.name);
    setType(inv.type);
    setInvested(String(inv.investedAmount));
    setCurrentVal(String(inv.currentValue));
    setMonthlySip(inv.monthlySip ? String(inv.monthlySip) : "");
    setPlatform(inv.platform);
    setPurchaseDate(inv.purchaseDate);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: name.trim(),
      type,
      investedAmount: parseFloat(invested) || 0,
      currentValue: parseFloat(currentVal) || parseFloat(invested) || 0,
      monthlySip: monthlySip ? parseFloat(monthlySip) : undefined,
      platform: platform.trim(),
      purchaseDate,
    };
    if (editing) updateInvestment(editing.id, payload);
    else addInvestment(payload);
    setModalOpen(false);
  };

  const totals = useMemo(() => {
    const cost = state.investments.reduce((s, i) => s + i.investedAmount, 0);
    const value = state.investments.reduce((s, i) => s + i.currentValue, 0);
    const gain = value - cost;
    const pct = cost > 0 ? (gain / cost) * 100 : 0;
    const sip = state.investments.reduce((s, i) => s + (i.monthlySip || 0), 0);
    return { cost, value, gain, pct, sip };
  }, [state.investments]);

  const allocation = useMemo(() => {
    const map: Record<string, number> = {};
    for (const i of state.investments) map[i.type] = (map[i.type] || 0) + i.currentValue;
    return Object.entries(map).map(([k, value]) => {
      const meta = INV_TYPES.find((t) => t.id === k);
      return { name: meta?.label || k, value: Math.round(value), color: meta?.color || "#6366F1" };
    });
  }, [state.investments]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Investments Portfolio
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Monitor mutual funds, SIPs, stocks, FDs, PPF/EPF, gold & returns across platforms.
          </p>
        </div>
        <button type="button" onClick={openNew} className="hk-btn-primary">
          <Plus className="h-4 w-4" /> Add Investment
        </button>
      </div>

      {state.investments.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title="Start tracking your wealth portfolio"
          description="Add mutual funds, SIPs, equity stocks, fixed deposits, PPF, or gold holdings to see live allocation and returns."
          action={<button type="button" onClick={openNew} className="hk-btn-primary"><Plus className="h-4 w-4" /> Add First Holding</button>}
        />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="hk-card p-4">
              <p className="text-xs text-[var(--text-muted)] font-semibold">Current Value</p>
              <p className="text-2xl font-extrabold tabular-nums mt-1">{formatCurrency(totals.value, cur)}</p>
            </div>
            <div className="hk-card p-4">
              <p className="text-xs text-[var(--text-muted)] font-semibold">Total Invested</p>
              <p className="text-2xl font-extrabold tabular-nums mt-1">{formatCurrency(totals.cost, cur)}</p>
            </div>
            <div className="hk-card p-4">
              <p className="text-xs text-[var(--text-muted)] font-semibold">Total Gain / Loss</p>
              <p className={`text-2xl font-extrabold tabular-nums mt-1 ${totals.gain >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                {formatCurrency(totals.gain, cur, { sign: true })} ({totals.pct.toFixed(1)}%)
              </p>
            </div>
            <div className="hk-card p-4">
              <p className="text-xs text-[var(--text-muted)] font-semibold">Active Monthly SIP</p>
              <p className="text-2xl font-extrabold tabular-nums text-[var(--accent)] mt-1">{formatCurrency(totals.sip, cur)}</p>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-5">
            <div className="hk-card p-5 lg:col-span-4">
              <h2 className="text-base font-bold mb-2">Asset Allocation</h2>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={allocation} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3}>
                      {allocation.map((a) => <Cell key={a.name} fill={a.color} stroke="none" />)}
                    </Pie>
                    <Tooltip formatter={(val: number) => formatCurrency(val, cur)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 mt-2">
                {allocation.map((a) => (
                  <div key={a.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: a.color }} />
                      {a.name}
                    </span>
                    <span className="font-bold tabular-nums">{Math.round((a.value / Math.max(totals.value, 1)) * 100)}%</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="hk-card overflow-hidden lg:col-span-8">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3">Holding</th>
                      <th className="px-4 py-3 text-right">Invested</th>
                      <th className="px-4 py-3 text-right">Current</th>
                      <th className="px-4 py-3 text-right">Return</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                    {state.investments.map((inv) => {
                      const gain = inv.currentValue - inv.investedAmount;
                      const pct = inv.investedAmount > 0 ? (gain / inv.investedAmount) * 100 : 0;
                      const meta = INV_TYPES.find((t) => t.id === inv.type);
                      return (
                        <tr key={inv.id} className="hover:bg-[var(--bg-muted)]/35">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-[var(--text-primary)]">{inv.name}</span>
                              {inv.isSample && <Badge tone="sample">Sample</Badge>}
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {meta?.label}{inv.platform ? ` • ${inv.platform}` : ""}{inv.monthlySip ? ` • SIP ${formatCurrency(inv.monthlySip, cur)}/mo` : ""}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right">{formatCurrency(inv.investedAmount, cur)}</td>
                          <td className="px-4 py-3 text-right font-bold">{formatCurrency(inv.currentValue, cur)}</td>
                          <td className={`px-4 py-3 text-right font-bold ${gain >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                            {gain >= 0 ? "+" : ""}{pct.toFixed(1)}%
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex gap-1">
                              <button type="button" onClick={() => openEdit(inv)} className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"><Edit3 className="h-4 w-4" /></button>
                              <button type="button" onClick={() => deleteInvestment(inv.id)} className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Update Holding" : "Add Investment"}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Holding Name *</label>
              <input className="hk-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Nifty 50 Index Fund" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Asset Type</label>
              <select className="hk-input" value={type} onChange={(e) => setType(e.target.value as InvestmentType)}>
                {INV_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Invested Amount</label>
              <input type="number" step="0.01" required className="hk-input tabular-nums" value={invested} onChange={(e) => setInvested(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Current Value</label>
              <input type="number" step="0.01" required className="hk-input tabular-nums" value={currentVal} onChange={(e) => setCurrentVal(e.target.value)} />
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Monthly SIP (opt.)</label>
              <input type="number" className="hk-input tabular-nums" value={monthlySip} onChange={(e) => setMonthlySip(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Platform</label>
              <input className="hk-input" value={platform} onChange={(e) => setPlatform(e.target.value)} placeholder="Groww, Zerodha" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Start Date</label>
              <input type="date" className="hk-input" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button type="button" onClick={() => setModalOpen(false)} className="hk-btn-secondary">Cancel</button>
            <button type="submit" className="hk-btn-primary">{editing ? "Save Changes" : "Add Investment"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
