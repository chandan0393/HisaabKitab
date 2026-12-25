"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Search,
  Plus,
  Upload,
  Download,
  BellRing,
  Edit3,
  Trash2,
  CheckCircle2,
  Repeat,
  AlertTriangle,
  Sparkles,
  FileSpreadsheet,
  FileText,
  Split,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useFinance } from "@/components/providers/FinanceProvider";
import { Badge, EmptyState, Modal } from "@/components/ui/Primitives";
import {
  currentMonthKey,
  formatCurrency,
  formatShortDate,
  monthKeyFromIso,
} from "@/lib/format";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { TransactionTimeline } from "@/components/ui/TransactionTimeline";
import {
  exportFinancialPDF,
  exportTransactionsCSV,
  exportTransactionsExcel,
  parseStatementFile,
} from "@/lib/export-utils";
import { detectRecurringPatterns, parseMultipleTransactionMessages } from "@/lib/transaction-parser";
import { AddTransactionModal } from "@/components/modals/AddTransactionModal";
import {
  EXPENSE_CATEGORIES,
  INCOME_SOURCES,
  PAYMENT_METHODS,
  type Transaction,
} from "@/types/finance";

type PeriodFilter = "daily" | "weekly" | "monthly" | "yearly" | "all";
type SubView = "ledger" | "income" | "recurring" | "detect";

const SAMPLE_SMS_PRESETS = [
  { label: "GPay ₹450 Swiggy", app: "Google Pay", text: "Paid ₹450.00 to Swiggy using Google Pay. UPI Ref: 436912345678" },
  { label: "PhonePe ₹1,299 Blinkit", app: "PhonePe", text: "Sent Rs. 1,299 to Blinkit on PhonePe from HDFC A/c XX4821. UTR 998123456712" },
  { label: "Paytm ₹650 BESCOM", app: "Paytm", text: "Rs.650 debited via Paytm for BESCOM Electricity bill. Ref: 771234567890" },
  { label: "Credit Card ₹2,499 Amazon", app: "Credit Card", text: "INR 2,499.00 spent on HDFC Credit Card XX7749 at Amazon India on 26-Dec." },
  { label: "Salary ₹95,000 Credit", app: "Internet Banking", text: "Your A/c XX4821 is credited with INR 95,000.00 by TechNova Salary on 01-Dec. Ref: SAL90871234" },
  { label: "OTP Test (Must Ignore!)", app: "SMS", text: "Your OTP for login is 482913. Do not share this OTP with anyone." },
];

export function TransactionsView() {
  const {
    state,
    deleteTransaction,
    updateTransaction,
    categorizeTransaction,
    importTransactions,
    openCategorizeModal,
    ingestRawNotification,
    pushToast,
  } = useFinance();

  const cur = state.settings.currency;
  const [subView, setSubView] = useState<SubView>("ledger");
  const [ledgerDisplay, setLedgerDisplay] = useState<"timeline" | "table">("timeline");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "expense" | "income" | "pending" | "reimbursable" | "duplicate">("all");
  const [catFilter, setCatFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [period, setPeriod] = useState<PeriodFilter>("all");
  const [editTx, setEditTx] = useState<Transaction | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [smsInput, setSmsInput] = useState("");
  const [smsApp, setSmsApp] = useState("Google Pay");
  const [exportOpen, setExportOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const weekAgo = now.getTime() - 7 * 86400_000;
    const mk = currentMonthKey(now);
    const yearStr = String(now.getFullYear());

    return [...state.transactions]
      .filter((t) => {
        if (typeFilter === "expense" && t.type !== "expense") return false;
        if (typeFilter === "income" && t.type !== "income") return false;
        if (typeFilter === "pending" && t.status !== "pending_categorization") return false;
        if (typeFilter === "reimbursable" && !t.isReimbursable) return false;
        if (typeFilter === "duplicate" && t.status !== "duplicate") return false;
        if (catFilter !== "all" && t.category !== catFilter) return false;
        if (methodFilter !== "all" && t.paymentMethod !== methodFilter) return false;
        if (accountFilter !== "all" && t.accountId !== accountFilter) return false;

        if (period === "daily" && t.date.slice(0, 10) !== todayStr) return false;
        if (period === "weekly" && new Date(t.date).getTime() < weekAgo) return false;
        if (period === "monthly" && monthKeyFromIso(t.date) !== mk) return false;
        if (period === "yearly" && !t.date.startsWith(yearStr)) return false;

        if (search.trim()) {
          const q = search.toLowerCase();
          const hit =
            t.merchant.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q) ||
            t.paymentMethod.toLowerCase().includes(q) ||
            (t.notes || "").toLowerCase().includes(q) ||
            t.tags.some((tag) => tag.toLowerCase().includes(q));
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [state.transactions, search, typeFilter, catFilter, methodFilter, accountFilter, period]);

  const stats = useMemo(() => {
    const valid = filtered.filter((t) => t.status !== "duplicate");
    const expense = valid.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
    const income = valid.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const catMap: Record<string, number> = {};
    for (const tx of valid.filter((t) => t.type === "expense")) {
      catMap[tx.category] = (catMap[tx.category] || 0) + tx.amount;
    }
    const topCategories = Object.entries(catMap).sort((a, b) => b[1] - a[1]).slice(0, 4);
    return { expense, income, net: income - expense, topCategories };
  }, [filtered]);

  const recurring = useMemo(() => detectRecurringPatterns(state.transactions), [state.transactions]);

  const incomeBySource = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of state.transactions.filter((x) => x.type === "income" && x.status !== "duplicate")) {
      map[t.category] = (map[t.category] || 0) + t.amount;
    }
    return Object.entries(map).map(([source, amount]) => ({ source, amount: Math.round(amount) }));
  }, [state.transactions]);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseStatementFile(file, state.transactions, state.accounts[0]?.id || null);
      if (parsed.length === 0) {
        pushToast("No rows detected", "Check that your CSV/Excel has Date, Description, and Debit/Credit/Amount columns.", "warning");
        return;
      }
      importTransactions(parsed);
    } catch (err) {
      pushToast("Import failed", err instanceof Error ? err.message : "Could not parse statement.", "danger");
    } finally {
      e.target.value = "";
    }
  };

  const handleParseSms = (e: React.FormEvent) => {
    e.preventDefault();
    if (!smsInput.trim()) return;
    const { drafts, skippedOtp } = parseMultipleTransactionMessages(smsInput, state.transactions);
    if (drafts.length === 0) {
      if (skippedOtp > 0) {
        pushToast("Privacy filter active", `Ignored ${skippedOtp} OTP/security message(s).`, "info");
      } else {
        const single = ingestRawNotification(smsInput, { sourceApp: smsApp, platform: "web" });
        if (single.skipped) pushToast("Privacy filter triggered", single.message, "info");
        else if (!single.ok) pushToast("Could not parse", single.message, "warning");
        else setSmsInput("");
      }
      return;
    }

    let detected = 0;
    let duplicates = 0;
    for (const draft of drafts) {
      const res = ingestRawNotification(draft.rawPreview, { sourceApp: draft.paymentMethod || smsApp, platform: "web" });
      if (res.duplicate) duplicates++;
      else if (res.ok && !res.skipped) detected++;
    }
    setSmsInput("");
    if (drafts.length > 1 || skippedOtp > 0 || duplicates > 0) {
      pushToast(
        `Scanned ${drafts.length} message(s)`,
        `${detected} new added for categorization${duplicates ? `, ${duplicates} duplicate(s) skipped` : ""}${skippedOtp ? `, ${skippedOtp} OTP(s) ignored` : ""}.`,
        detected > 0 ? "success" : "info"
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Transactions & Auto-Detection
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Track expenses, income, splits, reimbursements, CSV/Excel imports & UPI notification alerts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleImportFile} />
          <button type="button" onClick={() => fileRef.current?.click()} className="hk-btn-secondary">
            <Upload className="h-4 w-4" /> Import CSV/Excel
          </button>
          <button type="button" onClick={() => setExportOpen(true)} className="hk-btn-secondary">
            <Download className="h-4 w-4" /> Export
          </button>
          <button type="button" onClick={() => { setEditTx(null); setAddOpen(true); }} className="hk-btn-primary">
            <Plus className="h-4 w-4" /> Add Transaction
          </button>
        </div>
      </div>

      {/* Sub-navigation pills */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        {[
          { id: "ledger", label: "All Transactions" },
          { id: "detect", label: "Auto-Detect Lab (SMS / UPI)" },
          { id: "income", label: "Income Sources" },
          { id: "recurring", label: `Recurring (${recurring.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubView(tab.id as SubView)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              subView === tab.id
                ? "bg-[var(--accent)] text-white shadow-sm"
                : "bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* AUTO-DETECT LAB */}
      {subView === "detect" && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="hk-card p-5 lg:col-span-7 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <BellRing className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">Smart SMS / Notification Parser</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Paste any GPay, PhonePe, Paytm, BHIM, Card, or Bank SMS — OTPs & PINs are automatically scrubbed and ignored.
                </p>
              </div>
            </div>

            <form onSubmit={handleParseSms} className="space-y-3">
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Source App</label>
                  <select className="hk-input" value={smsApp} onChange={(e) => setSmsApp(e.target.value)}>
                    {PAYMENT_METHODS.map((pm) => <option key={pm} value={pm}>{pm}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Paste 1 or Multiple Bank SMS / UPI Messages (separate with a blank line)
                  </label>
                  <textarea
                    rows={4}
                    className="hk-input resize-y"
                    value={smsInput}
                    onChange={(e) => setSmsInput(e.target.value)}
                    placeholder={"Paid ₹450 to Swiggy using Google Pay. UPI Ref: 4369123456\n\nYour A/c XX4821 is credited with Rs. 25,000 by Client."}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="hk-btn-primary">
                  <Sparkles className="h-4 w-4" /> Detect & Categorize
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const text = await navigator.clipboard.readText();
                      if (!text.trim()) {
                        pushToast("Clipboard empty", "Copy a payment SMS or UPI alert first.", "warning");
                        return;
                      }
                      const res = ingestRawNotification(text, { sourceApp: smsApp, platform: "ios" });
                      if (res.skipped) pushToast("Privacy filter triggered", res.message, "info");
                      else if (!res.ok) pushToast("No amount detected", res.message, "warning");
                    } catch {
                      pushToast("Paste manually", "Tap the input box above and choose Paste.", "info");
                    }
                  }}
                  className="hk-btn-secondary"
                >
                  Paste from Clipboard (iPhone)
                </button>
              </div>
            </form>

            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <p className="text-xs font-semibold text-[var(--text-muted)] mb-2">One-click test alerts:</p>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_SMS_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      const res = ingestRawNotification(preset.text, { sourceApp: preset.app, platform: "android" });
                      if (res.skipped) pushToast("Privacy filter active", res.message, "info");
                    }}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/70 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="hk-card p-5 lg:col-span-5 space-y-3 text-xs text-[var(--text-secondary)]">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Real-World Platform Support</h3>
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3 space-y-1">
              <p className="font-bold text-emerald-600 dark:text-emerald-300">Android (Full Automatic Detection)</p>
              <p>Included Kotlin companion app in <code>/android-companion</code> uses <code>NotificationListenerService</code> & optional bank SMS alerts to catch GPay, PhonePe, Paytm, BHIM, and bank debits in real time and securely POST to <code>/api/transactions/ingest</code>.</p>
            </div>
            <div className="rounded-xl border border-sky-500/25 bg-sky-500/8 p-3 space-y-1">
              <p className="font-bold text-sky-600 dark:text-sky-300">iOS (Apple-Supported Alternatives)</p>
              <p>iOS blocks third-party background notification reading. Use our ready-to-configure <strong>Apple Shortcuts Automation</strong> (triggered by Wallet/Apple Pay or bank SMS/email), Share Sheet paste here, or CSV/Excel statement import.</p>
            </div>
            <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/8 p-3 space-y-1">
              <p className="font-bold text-indigo-600 dark:text-indigo-300">Normal Web Browser Limit</p>
              <p>A standalone web page cannot directly read OS notifications from other apps. Configure the Android companion app or iOS Shortcut in <strong>Settings → Integrations</strong> for automatic capture.</p>
            </div>
          </div>
        </div>
      )}

      {/* INCOME SOURCES VIEW */}
      {subView === "income" && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="hk-card p-5 lg:col-span-7">
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-1">Income by Source</h2>
            <p className="text-xs text-[var(--text-muted)] mb-4">All recorded credits across salary, freelancing, interest, cashback & bonuses.</p>
            {incomeBySource.length === 0 ? (
              <p className="py-12 text-center text-xs text-[var(--text-muted)]">No income transactions recorded yet.</p>
            ) : (
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={incomeBySource}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                    <XAxis dataKey="source" tick={{ fontSize: 11, fill: "#8b9bb5" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#8b9bb5" }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCurrency(v, cur, { compact: true })} />
                    <Tooltip formatter={(val: number) => formatCurrency(val, cur)} />
                    <Bar dataKey="amount" fill="#10B981" radius={[10, 10, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
          <div className="hk-card p-5 lg:col-span-5 space-y-2.5">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Income History Summary</h3>
            {INCOME_SOURCES.map((src) => {
              const total = incomeBySource.find((x) => x.source === src)?.amount || 0;
              return (
                <div key={src} className="flex items-center justify-between rounded-xl bg-[var(--bg-muted)]/60 px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-2.5 font-semibold text-[var(--text-secondary)]">
                    <CategoryIcon category={src} size="sm" tone="income" /> {src}
                  </span>
                  <span className="font-bold tabular-nums text-emerald-500">{formatCurrency(total, cur)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* RECURRING TRANSACTIONS */}
      {subView === "recurring" && (
        <div className="space-y-4">
          {recurring.length === 0 ? (
            <EmptyState
              icon={Repeat}
              title="No recurring payments detected yet"
              description="As you log monthly bills, rent, EMIs, or SIPs (or mark a transaction as Recurring), Finora automatically surfaces patterns and expected due dates here."
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {recurring.map((r) => (
                <div key={`${r.merchant}-${r.interval}`} className="hk-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">{r.merchant}</p>
                      <p className="text-xs text-[var(--text-muted)]">{r.category} • {r.paymentMethod}</p>
                    </div>
                    <Badge tone="accent">{r.interval}</Badge>
                  </div>
                  <p className="text-xl font-extrabold tabular-nums text-[var(--text-primary)]">
                    {formatCurrency(r.averageAmount, cur)}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Seen {r.occurrences}× • Next expected around {formatShortDate(r.nextExpectedDate)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FULL LEDGER */}
      {subView === "ledger" && (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="hk-card p-3.5">
              <p className="text-[11px] text-[var(--text-muted)] font-semibold">Filtered Income</p>
              <p className="text-lg font-extrabold tabular-nums text-emerald-500">{formatCurrency(stats.income, cur)}</p>
            </div>
            <div className="hk-card p-3.5">
              <p className="text-[11px] text-[var(--text-muted)] font-semibold">Filtered Expenses</p>
              <p className="text-lg font-extrabold tabular-nums text-rose-500">{formatCurrency(stats.expense, cur)}</p>
            </div>
            <div className="hk-card p-3.5">
              <p className="text-[11px] text-[var(--text-muted)] font-semibold">Net Cashflow</p>
              <p className={`text-lg font-extrabold tabular-nums ${stats.net >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                {formatCurrency(stats.net, cur, { sign: true })}
              </p>
            </div>
            <div className="hk-card p-3.5">
              <p className="text-[11px] text-[var(--text-muted)] font-semibold">Highest Category</p>
              <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                {stats.topCategories[0]
                  ? `${stats.topCategories[0][0]} (${formatCurrency(stats.topCategories[0][1], cur, { compact: true })})`
                  : "—"}
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="hk-card p-3.5 space-y-3">
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div className="relative lg:col-span-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  className="hk-input pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search merchant, notes, tags..."
                />
              </div>
              <select className="hk-input" value={period} onChange={(e) => setPeriod(e.target.value as PeriodFilter)}>
                <option value="all">All Time</option>
                <option value="daily">Today</option>
                <option value="weekly">Last 7 Days</option>
                <option value="monthly">This Month</option>
                <option value="yearly">This Year</option>
              </select>
              <select className="hk-input" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
                <option value="all">All Categories</option>
                {[...EXPENSE_CATEGORIES, ...INCOME_SOURCES, "Uncategorized"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select className="hk-input" value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)}>
                <option value="all">All Methods</option>
                {PAYMENT_METHODS.map((pm) => <option key={pm} value={pm}>{pm}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "all", label: "All" },
                  { id: "expense", label: "Expenses" },
                  { id: "income", label: "Income" },
                  { id: "pending", label: "Pending" },
                  { id: "reimbursable", label: "Reimbursable" },
                  { id: "duplicate", label: "Duplicates" },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setTypeFilter(chip.id as typeof typeFilter)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition cursor-pointer ${
                      typeFilter === chip.id
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setLedgerDisplay("timeline")}
                    className={`rounded-md px-2.5 py-1 cursor-pointer transition ${ledgerDisplay === "timeline" ? "bg-[var(--text-primary)] text-[var(--bg-surface)]" : "text-[var(--text-muted)]"}`}
                  >
                    Timeline
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerDisplay("table")}
                    className={`rounded-md px-2.5 py-1 cursor-pointer transition ${ledgerDisplay === "table" ? "bg-[var(--text-primary)] text-[var(--bg-surface)]" : "text-[var(--text-muted)]"}`}
                  >
                    Table
                  </button>
                </div>
                <select
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2.5 py-1 text-xs"
                  value={accountFilter}
                  onChange={(e) => setAccountFilter(e.target.value)}
                >
                  <option value="all">All Accounts</option>
                  {state.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* Transaction List / Table */}
          {filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No matching transactions"
              description="Try clearing a filter, importing a bank statement CSV/Excel, or adding a new transaction."
              action={
                <button type="button" onClick={() => { setEditTx(null); setAddOpen(true); }} className="hk-btn-primary">
                  <Plus className="h-4 w-4" /> Add Transaction
                </button>
              }
            />
          ) : ledgerDisplay === "timeline" ? (
            <div className="hk-card p-5">
              <TransactionTimeline
                transactions={filtered}
                currency={cur}
                accountNameById={(id) => state.accounts.find((a) => a.id === id)?.name || "Unlinked"}
                onQuickCategorize={(id, category) => categorizeTransaction(id, { category })}
                onEdit={(tx) => { setEditTx(tx); setAddOpen(true); }}
                onDelete={deleteTransaction}
                onToggleReimbursed={(tx) => updateTransaction(tx.id, { reimbursed: !tx.reimbursed })}
              />
            </div>
          ) : (
            <div className="hk-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/60 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Transaction</th>
                      <th className="px-4 py-3 font-semibold">Category</th>
                      <th className="px-4 py-3 font-semibold hidden md:table-cell">Method</th>
                      <th className="px-4 py-3 font-semibold hidden sm:table-cell">Date</th>
                      <th className="px-4 py-3 font-semibold text-right">Amount</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filtered.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[var(--bg-muted)]/35 transition">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3 min-w-[180px]">
                            <CategoryIcon
                              category={tx.category}
                              size="sm"
                              tone={tx.type === "income" ? "income" : tx.status === "pending_categorization" ? "warning" : "neutral"}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-[var(--text-primary)] truncate">
                                  {tx.merchant}
                                </span>
                                {tx.isSample && <Badge tone="sample">Sample</Badge>}
                                {tx.splits && tx.splits.length > 0 && (
                                  <Badge tone="accent"><Split className="h-3 w-3" /> Split</Badge>
                                )}
                                {tx.isRecurring && <Badge tone="neutral"><Repeat className="h-3 w-3" /></Badge>}
                                {tx.status === "duplicate" && (
                                  <Badge tone="warning"><AlertTriangle className="h-3 w-3" /> Dup</Badge>
                                )}
                              </div>
                              <p className="text-[11px] text-[var(--text-muted)] truncate max-w-[260px]">
                                {tx.description}
                                {tx.tags.length > 0 ? ` • #${tx.tags.join(" #")}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {tx.status === "pending_categorization" ? (
                            <button
                              type="button"
                              onClick={() => openCategorizeModal(tx)}
                              className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/35 px-2.5 py-1 text-[11px] font-bold text-amber-500 hover:bg-amber-500/25 cursor-pointer"
                            >
                              <BellRing className="h-3 w-3" /> Categorize
                            </button>
                          ) : (
                            <div className="flex flex-col gap-1 items-start">
                              <Badge tone="neutral">{tx.category}</Badge>
                              {tx.isReimbursable && (
                                <button
                                  type="button"
                                  onClick={() => updateTransaction(tx.id, { reimbursed: !tx.reimbursed })}
                                  className={`text-[10px] font-semibold cursor-pointer ${
                                    tx.reimbursed ? "text-emerald-500" : "text-amber-500 underline"
                                  }`}
                                >
                                  {tx.reimbursed ? "✓ Reimbursed" : "Mark Reimbursed"}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell text-xs text-[var(--text-secondary)]">
                          {tx.paymentMethod}
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell text-xs text-[var(--text-muted)] whitespace-nowrap">
                          {formatShortDate(tx.date)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <span
                            className={`text-sm font-extrabold tabular-nums ${
                              tx.type === "income" ? "text-emerald-500" : "text-[var(--text-primary)]"
                            }`}
                          >
                            {tx.type === "income" ? "+" : "-"}
                            {formatCurrency(tx.amount, cur)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {tx.status === "duplicate" && (
                              <button
                                type="button"
                                onClick={() => updateTransaction(tx.id, { status: "confirmed" })}
                                title="Not a duplicate — keep"
                                className="rounded-lg p-1.5 text-emerald-500 hover:bg-emerald-500/10 cursor-pointer"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => { setEditTx(tx); setAddOpen(true); }}
                              title="Edit"
                              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-muted)] cursor-pointer"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTransaction(tx.id)}
                              title="Delete"
                              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Export Modal */}
      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export Transactions"
        subtitle={`Download ${filtered.length} filtered transaction(s) in your preferred format.`}
      >
        <div className="grid gap-3">
          <button
            type="button"
            onClick={() => { exportTransactionsCSV(filtered); setExportOpen(false); }}
            className="hk-card-hover flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] p-4 text-left cursor-pointer"
          >
            <FileText className="h-6 w-6 text-sky-500" />
            <div>
              <p className="text-sm font-bold text-[var(--text-primary)]">CSV Spreadsheet (.csv)</p>
              <p className="text-xs text-[var(--text-muted)]">Compatible with Excel, Google Sheets & tax tools.</p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => { exportTransactionsExcel(filtered); setExportOpen(false); }}
            className="hk-card-hover flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] p-4 text-left cursor-pointer"
          >
            <FileSpreadsheet className="h-6 w-6 text-emerald-500" />
            <div>
              <p className="text-sm font-bold text-[var(--text-primary)]">Excel Workbook (.xlsx)</p>
              <p className="text-xs text-[var(--text-muted)]">Formatted multi-column Excel report.</p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              exportFinancialPDF({
                title: "Transaction Statement",
                currency: cur,
                summary: [
                  { label: "Total Income", value: formatCurrency(stats.income, cur).replace("₹", "Rs. ") },
                  { label: "Total Expenses", value: formatCurrency(stats.expense, cur).replace("₹", "Rs. ") },
                  { label: "Net Cashflow", value: formatCurrency(stats.net, cur).replace("₹", "Rs. ") },
                ],
                transactions: filtered,
              });
              setExportOpen(false);
            }}
            className="hk-card-hover flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] p-4 text-left cursor-pointer"
          >
            <Download className="h-6 w-6 text-rose-500" />
            <div>
              <p className="text-sm font-bold text-[var(--text-primary)]">PDF Statement (.pdf)</p>
              <p className="text-xs text-[var(--text-muted)]">Clean branded summary ready for printing or sharing.</p>
            </div>
          </button>
        </div>
      </Modal>

      <AddTransactionModal open={addOpen} onClose={() => { setAddOpen(false); setEditTx(null); }} editingTx={editTx} />
    </div>
  );
}
