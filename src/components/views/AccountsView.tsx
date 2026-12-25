"use client";

import React, { useMemo, useState } from "react";
import {
  Landmark,
  Plus,
  CreditCard,
  Banknote,
  Edit3,
  Trash2,
  Scale,
  History,
} from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { Badge, EmptyState, Modal } from "@/components/ui/Primitives";
import { formatCurrency, formatShortDate } from "@/lib/format";
import type { Account, AccountType, BalanceSource } from "@/types/finance";

const ACCOUNT_TYPES: { id: AccountType; label: string }[] = [
  { id: "savings", label: "Savings Account" },
  { id: "salary", label: "Salary Account" },
  { id: "current", label: "Current Account" },
  { id: "cash", label: "Cash Wallet" },
  { id: "credit_card", label: "Credit Card" },
  { id: "other", label: "Other Account" },
];

const COLORS = ["#6366F1", "#10B981", "#F59E0B", "#F43F5E", "#0EA5E9", "#8B5CF6", "#14B8A6"];

export function AccountsView() {
  const { state, addAccount, updateAccount, deleteAccount, reconcileAccount } = useFinance();
  const cur = state.settings.currency;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [reconcileTarget, setReconcileTarget] = useState<Account | null>(null);
  const [stmtBalance, setStmtBalance] = useState("");
  const [createAdj, setCreateAdj] = useState(true);
  const [historyAcc, setHistoryAcc] = useState<Account | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("savings");
  const [institution, setInstitution] = useState("");
  const [last4, setLast4] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [currentBalance, setCurrentBalance] = useState("0");
  const [creditLimit, setCreditLimit] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [source, setSource] = useState<BalanceSource>("manual");
  const [color, setColor] = useState(COLORS[0]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setType("savings");
    setInstitution("");
    setLast4("");
    setOpeningBalance("0");
    setCurrentBalance("0");
    setCreditLimit("");
    setDueDay("");
    setSource("manual");
    setColor(COLORS[state.accounts.length % COLORS.length]);
    setModalOpen(true);
  };

  const openEdit = (acc: Account) => {
    setEditing(acc);
    setName(acc.name);
    setType(acc.type);
    setInstitution(acc.institution);
    setLast4(acc.accountLast4 || "");
    setOpeningBalance(String(acc.openingBalance));
    setCurrentBalance(String(acc.currentBalance));
    setCreditLimit(acc.creditLimit ? String(acc.creditLimit) : "");
    setDueDay(acc.billingDueDay ? String(acc.billingDueDay) : "");
    setSource(acc.source);
    setColor(acc.color);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: name.trim(),
      type,
      institution: institution.trim(),
      accountLast4: last4.trim().slice(-4) || undefined,
      openingBalance: parseFloat(openingBalance) || 0,
      currentBalance: parseFloat(currentBalance) || 0,
      creditLimit: type === "credit_card" && creditLimit ? parseFloat(creditLimit) : undefined,
      billingDueDay: type === "credit_card" && dueDay ? parseInt(dueDay, 10) : undefined,
      source,
      color,
    };
    if (editing) updateAccount(editing.id, payload);
    else addAccount(payload);
    setModalOpen(false);
  };

  const accountStats = useMemo(() => {
    const map: Record<string, { credits: number; debits: number; count: number }> = {};
    for (const tx of state.transactions) {
      if (!tx.accountId || tx.status === "duplicate") continue;
      if (!map[tx.accountId]) map[tx.accountId] = { credits: 0, debits: 0, count: 0 };
      map[tx.accountId].count++;
      if (tx.type === "income") map[tx.accountId].credits += tx.amount;
      if (tx.type === "expense") map[tx.accountId].debits += tx.amount;
    }
    return map;
  }, [state.transactions]);

  const sourceLabel = (src: BalanceSource) => {
    if (src === "connected") return { label: "Connected Bank", tone: "success" as const };
    if (src === "imported") return { label: "Imported Statement", tone: "accent" as const };
    return { label: "Manual Balance", tone: "neutral" as const };
  };

  const historyTx = useMemo(
    () =>
      historyAcc
        ? state.transactions
            .filter((t) => t.accountId === historyAcc.id)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        : [],
    [historyAcc, state.transactions]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Bank Accounts & Balances
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Manage savings, salary, cash wallets, credit cards & reconcile against statements. Balances clearly indicate manual, imported, or connected origin.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="hk-btn-primary">
          <Plus className="h-4 w-4" /> Add Account
        </button>
      </div>

      {state.accounts.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="No accounts added yet"
          description="Add your Savings, Salary, Current, Cash Wallet, or Credit Card accounts to track balances and reconcile bank statements."
          action={<button type="button" onClick={openCreate} className="hk-btn-primary"><Plus className="h-4 w-4" /> Add Your First Account</button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {state.accounts.map((acc) => {
            const st = accountStats[acc.id] || { credits: 0, debits: 0, count: 0 };
            const srcBadge = sourceLabel(acc.source);
            const isCard = acc.type === "credit_card";
            const utilization = isCard && acc.creditLimit ? Math.min(100, (acc.currentBalance / acc.creditLimit) * 100) : 0;
            const Icon = isCard ? CreditCard : acc.type === "cash" ? Banknote : Landmark;

            return (
              <div key={acc.id} className="hk-card hk-card-hover overflow-hidden flex flex-col">
                <div className="p-5 text-white relative" style={{ background: `linear-gradient(135deg, ${acc.color}, #0f172a)` }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-bold leading-tight">{acc.name}</p>
                        <p className="text-[11px] text-white/75">
                          {acc.institution || acc.type.replace("_", " ")}
                          {acc.accountLast4 ? ` •••• ${acc.accountLast4}` : ""}
                        </p>
                      </div>
                    </div>
                    {acc.isSample && <Badge tone="sample">Sample</Badge>}
                  </div>
                  <div className="mt-5">
                    <p className="text-[11px] text-white/70">
                      {isCard ? "Current Outstanding" : "Available Balance"}
                    </p>
                    <p className="text-2xl font-extrabold tabular-nums">
                      {formatCurrency(acc.currentBalance, cur)}
                    </p>
                  </div>
                  {isCard && acc.creditLimit && (
                    <div className="mt-3">
                      <div className="flex justify-between text-[10px] text-white/80 mb-1">
                        <span>Utilization {utilization.toFixed(0)}%</span>
                        <span>Limit {formatCurrency(acc.creditLimit, cur, { compact: true })}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/20 overflow-hidden">
                        <div className="h-full rounded-full bg-white" style={{ width: `${utilization}%` }} />
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={srcBadge.tone}>{srcBadge.label}</Badge>
                    {acc.lastReconciledAt && (
                      <span className="text-[10px] text-[var(--text-muted)]">
                        Reconciled {formatShortDate(acc.lastReconciledAt)}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center rounded-xl bg-[var(--bg-muted)]/60 p-2.5 text-[11px]">
                    <div>
                      <p className="text-[var(--text-muted)]">Opening</p>
                      <p className="font-bold tabular-nums">{formatCurrency(acc.openingBalance, cur, { compact: true })}</p>
                    </div>
                    <div>
                      <p className="text-[var(--text-muted)]">Credits</p>
                      <p className="font-bold tabular-nums text-emerald-500">+{formatCurrency(st.credits, cur, { compact: true })}</p>
                    </div>
                    <div>
                      <p className="text-[var(--text-muted)]">Debits</p>
                      <p className="font-bold tabular-nums text-rose-500">-{formatCurrency(st.debits, cur, { compact: true })}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => { setReconcileTarget(acc); setStmtBalance(String(acc.currentBalance)); }}
                        className="hk-btn-secondary py-1.5 px-2.5 text-xs"
                      >
                        <Scale className="h-3.5 w-3.5" /> Reconcile
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistoryAcc(acc)}
                        className="hk-btn-secondary py-1.5 px-2.5 text-xs"
                      >
                        <History className="h-3.5 w-3.5" /> History ({st.count})
                      </button>
                    </div>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => openEdit(acc)} className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer" aria-label="Edit account">
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => deleteAccount(acc.id)} className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer" aria-label="Delete account">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Account Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Account" : "Add Bank Account / Wallet"}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Account Name *</label>
              <input className="hk-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. HDFC Salary" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Account Type</label>
              <select className="hk-input" value={type} onChange={(e) => setType(e.target.value as AccountType)}>
                {ACCOUNT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Bank / Institution</label>
              <input className="hk-input" value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="e.g. HDFC Bank, SBI" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Last 4 Digits (for SMS match)</label>
              <input className="hk-input" maxLength={4} value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, ""))} placeholder="e.g. 4821" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Opening Balance</label>
              <input type="number" step="0.01" className="hk-input tabular-nums" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                {type === "credit_card" ? "Current Outstanding" : "Current Balance"}
              </label>
              <input type="number" step="0.01" className="hk-input tabular-nums" value={currentBalance} onChange={(e) => setCurrentBalance(e.target.value)} />
            </div>
          </div>

          {type === "credit_card" && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Credit Limit</label>
                <input type="number" className="hk-input tabular-nums" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} placeholder="e.g. 150000" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Billing Due Day (1–31)</label>
                <input type="number" min={1} max={31} className="hk-input tabular-nums" value={dueDay} onChange={(e) => setDueDay(e.target.value)} placeholder="e.g. 18" />
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Balance Source</label>
              <select className="hk-input" value={source} onChange={(e) => setSource(e.target.value as BalanceSource)}>
                <option value="manual">Manual Entry</option>
                <option value="imported">Imported Statement</option>
                <option value="connected">Connected Bank API</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Card Accent</label>
              <div className="flex gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-7 w-7 rounded-full cursor-pointer transition ${color === c ? "ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-110" : ""}`}
                    style={{ background: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button type="button" onClick={() => setModalOpen(false)} className="hk-btn-secondary">Cancel</button>
            <button type="submit" className="hk-btn-primary">{editing ? "Save Changes" : "Add Account"}</button>
          </div>
        </form>
      </Modal>

      {/* Reconcile Modal */}
      <Modal
        open={Boolean(reconcileTarget)}
        onClose={() => setReconcileTarget(null)}
        title={`Reconcile ${reconcileTarget?.name || ""}`}
        subtitle="Compare your tracked balance against your official bank statement."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reconcileTarget) return;
            reconcileAccount(reconcileTarget.id, parseFloat(stmtBalance) || 0, createAdj);
            setReconcileTarget(null);
          }}
          className="space-y-4"
        >
          <div className="rounded-xl bg-[var(--bg-muted)] p-3 text-xs flex justify-between">
            <span>Current Tracked Balance</span>
            <strong className="tabular-nums">{formatCurrency(reconcileTarget?.currentBalance || 0, cur)}</strong>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Official Statement Balance</label>
            <input type="number" step="0.01" required className="hk-input tabular-nums text-lg font-bold" value={stmtBalance} onChange={(e) => setStmtBalance(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input type="checkbox" checked={createAdj} onChange={(e) => setCreateAdj(e.target.checked)} className="h-4 w-4 accent-indigo-500" />
            Record an adjustment transaction for any difference
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReconcileTarget(null)} className="hk-btn-secondary">Cancel</button>
            <button type="submit" className="hk-btn-primary">Reconcile Balance</button>
          </div>
        </form>
      </Modal>

      {/* Account History Modal */}
      <Modal
        open={Boolean(historyAcc)}
        onClose={() => setHistoryAcc(null)}
        title={`${historyAcc?.name || ""} — History`}
        subtitle={`${historyTx.length} linked transaction(s)`}
        maxWidth="max-w-xl"
      >
        {historyTx.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)]">No transactions linked to this account yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] max-h-[55vh] overflow-y-auto">
            {historyTx.map((t) => (
              <div key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">{t.merchant}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{t.category} • {formatShortDate(t.date)}</p>
                </div>
                <span className={`font-bold tabular-nums ${t.type === "income" ? "text-emerald-500" : "text-[var(--text-primary)]"}`}>
                  {t.type === "income" ? "+" : "-"}{formatCurrency(t.amount, cur)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
