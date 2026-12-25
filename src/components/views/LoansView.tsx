"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CreditCard,
  Plus,
  Trash2,
  CheckCircle2,
  Calculator,
  CalendarClock,
  Table2,
} from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { Badge, EmptyState, Modal } from "@/components/ui/Primitives";
import { currentMonthKey, formatCurrency } from "@/lib/format";
import { buildAmortizationSchedule, calculateEmi } from "@/lib/analytics";
import type { Loan, LoanType } from "@/types/finance";

const LOAN_TYPES: { id: LoanType; label: string }[] = [
  { id: "personal", label: "Personal Loan" },
  { id: "home", label: "Home Loan" },
  { id: "car", label: "Car Loan" },
  { id: "bike", label: "Bike Loan" },
  { id: "education", label: "Education Loan" },
  { id: "credit_card_emi", label: "Credit Card EMI" },
  { id: "other", label: "Other Loan" },
];

export function LoansView() {
  const { state, addLoan, deleteLoan, recordLoanPayment } = useFinance();
  const cur = state.settings.currency;
  const mk = currentMonthKey();

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
  const [modalMode, setModalMode] = useState<"amortization" | "prepay">("prepay");
  const [extraMonthly, setExtraMonthly] = useState("2000");
  const [lumpSum, setLumpSum] = useState("0");

  // Form fields
  const [name, setName] = useState("");
  const [type, setType] = useState<LoanType>("car");
  const [lender, setLender] = useState("");
  const [principalAmount, setPrincipalAmount] = useState("500000");
  const [outstandingPrincipal, setOutstandingPrincipal] = useState("500000");
  const [interestRate, setInterestRate] = useState("9");
  const [totalTenure, setTotalTenure] = useState("60");
  const [emiAmount, setEmiAmount] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDay, setDueDay] = useState("5");
  const [paidEmis, setPaidEmis] = useState("0");
  const [accountId, setAccountId] = useState("");

  const computedEmi = useMemo(
    () =>
      Math.round(
        calculateEmi(
          parseFloat(principalAmount) || 0,
          parseFloat(interestRate) || 0,
          parseInt(totalTenure, 10) || 1
        )
      ),
    [principalAmount, interestRate, totalTenure]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const tenure = parseInt(totalTenure, 10) || 12;
    const start = new Date(startDate);
    const end = new Date(start.getFullYear(), start.getMonth() + tenure, parseInt(dueDay, 10) || 5);
    const principal = parseFloat(principalAmount) || 0;
    const outstanding = parseFloat(outstandingPrincipal) || principal;
    addLoan({
      name: name.trim(),
      type,
      lender: lender.trim(),
      principalAmount: principal,
      outstandingPrincipal: outstanding,
      interestRate: parseFloat(interestRate) || 0,
      emiAmount: parseFloat(emiAmount) || computedEmi,
      startDate,
      endDate: end.toISOString().slice(0, 10),
      dueDay: Math.max(1, Math.min(31, parseInt(dueDay, 10) || 5)),
      totalTenureMonths: tenure,
      paidEmis: parseInt(paidEmis, 10) || 0,
      interestPaid: 0,
      principalPaid: Math.max(0, principal - outstanding),
      accountId: accountId || state.accounts[0]?.id || null,
      reminderEnabled: true,
    });
    setCreateOpen(false);
    setName("");
  };

  const baseAmort = useMemo(
    () => (selectedLoan ? buildAmortizationSchedule(selectedLoan, 0, 0) : null),
    [selectedLoan]
  );
  const prepayAmort = useMemo(
    () =>
      selectedLoan
        ? buildAmortizationSchedule(selectedLoan, parseFloat(extraMonthly) || 0, parseFloat(lumpSum) || 0)
        : null,
    [selectedLoan, extraMonthly, lumpSum]
  );

  const totalOutstanding = state.loans.reduce((s, l) => s + l.outstandingPrincipal, 0);
  const totalEmi = state.loans.filter((l) => l.outstandingPrincipal > 0).reduce((s, l) => s + l.emiAmount, 0);
  const totalInterestPaid = state.loans.reduce((s, l) => s + l.interestPaid, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            EMI & Loan Management
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Track repayment progress, reminders, prepayment savings calculator & full amortization schedule.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="hk-btn-primary">
          <Plus className="h-4 w-4" /> Add Loan / EMI
        </button>
      </div>

      {state.loans.length > 0 && (
        <div className="grid sm:grid-cols-3 gap-3.5">
          <div className="hk-card p-4">
            <p className="text-xs text-[var(--text-muted)] font-semibold">Total Outstanding Principal</p>
            <p className="text-2xl font-extrabold tabular-nums text-[var(--text-primary)] mt-1">{formatCurrency(totalOutstanding, cur)}</p>
          </div>
          <div className="hk-card p-4">
            <p className="text-xs text-[var(--text-muted)] font-semibold">Monthly EMI Commitments</p>
            <p className="text-2xl font-extrabold tabular-nums text-rose-500 mt-1">{formatCurrency(totalEmi, cur)}</p>
          </div>
          <div className="hk-card p-4">
            <p className="text-xs text-[var(--text-muted)] font-semibold">Total Interest Paid</p>
            <p className="text-2xl font-extrabold tabular-nums text-amber-500 mt-1">{formatCurrency(totalInterestPaid, cur)}</p>
          </div>
        </div>
      )}

      {state.loans.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No active loans or EMIs"
          description="Add Personal, Home, Car, Bike, Education, or Credit Card EMIs to track balances, due dates, prepayment savings & amortization schedules."
          action={<button type="button" onClick={() => setCreateOpen(true)} className="hk-btn-primary"><Plus className="h-4 w-4" /> Add Your First Loan</button>}
        />
      ) : (
        <div className="grid lg:grid-cols-2 gap-5">
          {state.loans.map((loan) => {
            const repaidPct = loan.principalAmount > 0 ? Math.min(100, ((loan.principalAmount - loan.outstandingPrincipal) / loan.principalAmount) * 100) : 0;
            const remainingTenure = Math.max(0, loan.totalTenureMonths - loan.paidEmis);
            const paidThisMonth = loan.lastPaidMonth === mk;
            const est = buildAmortizationSchedule(loan);
            const closed = loan.outstandingPrincipal <= 0;

            return (
              <div key={loan.id} className="hk-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-[var(--text-primary)]">{loan.name}</h3>
                      <Badge tone="accent">{loan.type.replace("_", " ")}</Badge>
                      {loan.isSample && <Badge tone="sample">Sample</Badge>}
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {loan.lender || "Lender"} • {loan.interestRate}% p.a. • Due day {loan.dueDay}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {closed ? (
                      <Badge tone="success"><CheckCircle2 className="h-3 w-3" /> Closed</Badge>
                    ) : paidThisMonth ? (
                      <Badge tone="success">Paid This Mo</Badge>
                    ) : (
                      <Badge tone="warning"><CalendarClock className="h-3 w-3" /> Pending</Badge>
                    )}
                    <button type="button" onClick={() => deleteLoan(loan.id)} className="rounded-lg p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer" aria-label="Delete loan">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Progress bar */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-semibold text-[var(--text-secondary)]">Repayment Progress</span>
                    <span className="font-bold tabular-nums text-emerald-500">{repaidPct.toFixed(1)}% repaid</span>
                  </div>
                  <div className="h-3 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${repaidPct}%` }}
                      transition={{ duration: 0.7 }}
                      className="h-full rounded-full bg-[var(--accent)]"
                    />
                  </div>
                </div>

                {/* Key metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="rounded-xl bg-[var(--bg-muted)]/60 p-2.5">
                    <p className="text-[var(--text-muted)]">EMI</p>
                    <p className="font-bold tabular-nums mt-0.5">{formatCurrency(loan.emiAmount, cur)}</p>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-muted)]/60 p-2.5">
                    <p className="text-[var(--text-muted)]">Outstanding</p>
                    <p className="font-bold tabular-nums text-rose-500 mt-0.5">{formatCurrency(loan.outstandingPrincipal, cur, { compact: true })}</p>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-muted)]/60 p-2.5">
                    <p className="text-[var(--text-muted)]">Remaining</p>
                    <p className="font-bold tabular-nums mt-0.5">{remainingTenure} / {loan.totalTenureMonths} mo</p>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-muted)]/60 p-2.5">
                    <p className="text-[var(--text-muted)]">Est. Closure</p>
                    <p className="font-bold mt-0.5">{closed ? "Done" : est.closureDate.toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</p>
                  </div>
                </div>

                <div className="flex flex-wrap justify-between text-[11px] text-[var(--text-muted)]">
                  <span>Principal Paid: <strong className="text-[var(--text-primary)]">{formatCurrency(loan.principalPaid, cur)}</strong></span>
                  <span>Interest Paid: <strong className="text-[var(--text-primary)]">{formatCurrency(loan.interestPaid, cur)}</strong></span>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  {!closed && (
                    <button type="button" onClick={() => recordLoanPayment(loan.id)} className="hk-btn-primary text-xs py-2">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Record EMI Paid
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { setSelectedLoan(loan); setModalMode("prepay"); }}
                    className="hk-btn-secondary text-xs py-2"
                  >
                    <Calculator className="h-3.5 w-3.5" /> Prepayment Calc
                  </button>
                  <button
                    type="button"
                    onClick={() => { setSelectedLoan(loan); setModalMode("amortization"); }}
                    className="hk-btn-secondary text-xs py-2"
                  >
                    <Table2 className="h-3.5 w-3.5" /> Schedule
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Loan Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Loan / EMI" maxWidth="max-w-xl">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Loan Name *</label>
              <input className="hk-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Home Loan" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Loan Type</label>
              <select className="hk-input" value={type} onChange={(e) => setType(e.target.value as LoanType)}>
                {LOAN_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Lender Name</label>
              <input className="hk-input" value={lender} onChange={(e) => setLender(e.target.value)} placeholder="e.g. HDFC Bank, SBI" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Linked Account</label>
              <select className="hk-input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                <option value="">None</option>
                {state.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Loan Amount</label>
              <input type="number" required className="hk-input tabular-nums" value={principalAmount} onChange={(e) => setPrincipalAmount(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Outstanding Principal</label>
              <input type="number" required className="hk-input tabular-nums" value={outstandingPrincipal} onChange={(e) => setOutstandingPrincipal(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Interest Rate (% p.a.)</label>
              <input type="number" step="0.05" required className="hk-input tabular-nums" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} />
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Total Tenure (months)</label>
              <input type="number" min="1" required className="hk-input tabular-nums" value={totalTenure} onChange={(e) => setTotalTenure(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">EMIs Paid So Far</label>
              <input type="number" min="0" className="hk-input tabular-nums" value={paidEmis} onChange={(e) => setPaidEmis(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">EMI Amount (auto: {computedEmi})</label>
              <input type="number" className="hk-input tabular-nums" value={emiAmount} onChange={(e) => setEmiAmount(e.target.value)} placeholder={String(computedEmi)} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Start Date</label>
              <input type="date" required className="hk-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Monthly Due Day (1–31)</label>
              <input type="number" min="1" max="31" required className="hk-input tabular-nums" value={dueDay} onChange={(e) => setDueDay(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button type="button" onClick={() => setCreateOpen(false)} className="hk-btn-secondary">Cancel</button>
            <button type="submit" className="hk-btn-primary">Save Loan</button>
          </div>
        </form>
      </Modal>

      {/* Prepayment Calculator & Amortization Schedule Modal */}
      <Modal
        open={Boolean(selectedLoan)}
        onClose={() => setSelectedLoan(null)}
        title={selectedLoan?.name || "Loan Calculator"}
        subtitle="Explore how prepayments cut interest & tenure, or inspect the month-by-month schedule."
        maxWidth="max-w-2xl"
      >
        {selectedLoan && baseAmort && prepayAmort && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalMode("prepay")}
                className={`rounded-xl px-4 py-1.5 text-xs font-bold cursor-pointer ${
                  modalMode === "prepay" ? "bg-[var(--accent)] text-white" : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                }`}
              >
                Prepayment Calculator
              </button>
              <button
                type="button"
                onClick={() => setModalMode("amortization")}
                className={`rounded-xl px-4 py-1.5 text-xs font-bold cursor-pointer ${
                  modalMode === "amortization" ? "bg-[var(--accent)] text-white" : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                }`}
              >
                Amortization Schedule ({baseAmort.schedule.length} mo)
              </button>
            </div>

            {modalMode === "prepay" ? (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Extra Monthly Prepayment ({cur})</label>
                    <input type="number" min="0" className="hk-input tabular-nums" value={extraMonthly} onChange={(e) => setExtraMonthly(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">One-time Lump Sum ({cur})</label>
                    <input type="number" min="0" className="hk-input tabular-nums" value={lumpSum} onChange={(e) => setLumpSum(e.target.value)} />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">Total Interest Saved</p>
                    <p className="text-2xl font-extrabold tabular-nums text-emerald-500 mt-1">
                      {formatCurrency(Math.max(0, baseAmort.totalInterest - prepayAmort.totalInterest), cur)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                    <p className="text-xs font-semibold text-[var(--text-secondary)]">Tenure Reduced By</p>
                    <p className="text-2xl font-extrabold tabular-nums text-[var(--text-primary)] mt-1">
                      {Math.max(0, baseAmort.monthsToClose - prepayAmort.monthsToClose)} months
                    </p>
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-muted)]/60 p-3.5 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Original Closure</span>
                    <strong>{baseAmort.closureDate.toLocaleDateString("en-IN", { month: "short", year: "numeric" })} ({baseAmort.monthsToClose} mo)</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">New Closure with Prepayment</span>
                    <strong className="text-emerald-500">{prepayAmort.closureDate.toLocaleDateString("en-IN", { month: "short", year: "numeric" })} ({prepayAmort.monthsToClose} mo)</strong>
                  </div>
                </div>
              </div>
            ) : (
              <div className="max-h-[55vh] overflow-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full text-xs text-left">
                  <thead className="sticky top-0 bg-[var(--bg-muted)] text-[var(--text-muted)] uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Month</th>
                      <th className="px-3 py-2 text-right">EMI</th>
                      <th className="px-3 py-2 text-right">Principal</th>
                      <th className="px-3 py-2 text-right">Interest</th>
                      <th className="px-3 py-2 text-right">Closing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                    {baseAmort.schedule.slice(0, 60).map((row) => (
                      <tr key={row.month}>
                        <td className="px-3 py-2 text-[var(--text-muted)]">{row.month}</td>
                        <td className="px-3 py-2 font-medium">{row.dateLabel}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(row.emi, cur)}</td>
                        <td className="px-3 py-2 text-right text-emerald-500">{formatCurrency(row.principal, cur)}</td>
                        <td className="px-3 py-2 text-right text-amber-500">{formatCurrency(row.interest, cur)}</td>
                        <td className="px-3 py-2 text-right font-semibold">{formatCurrency(row.closingBalance, cur)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
