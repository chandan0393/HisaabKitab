"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Pencil,
  Trash2,
  Repeat,
  AlertCircle,
  CheckCircle2,
  StickyNote,
  CreditCard,
  Calendar,
  Tag,
  Split,
  Clock,
} from "lucide-react";
import { formatCurrency, formatDateTime, formatShortDate } from "@/lib/format";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { Badge } from "@/components/ui/Primitives";
import {
  EXPENSE_CATEGORIES,
  INCOME_SOURCES,
  type ExpenseCategory,
  type IncomeSource,
  type Transaction,
} from "@/types/finance";

function dayGroupLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  const txStr = d.toISOString().slice(0, 10);
  if (txStr === todayStr) return "Today";
  if (txStr === y.toISOString().slice(0, 10)) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function SwipeableRow({
  tx,
  currency,
  onSelect,
  onEdit,
  onDelete,
}: {
  tx: Transaction;
  currency: string;
  onSelect: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const [swiped, setSwiped] = useState(false);
  const isIncome = tx.type === "income";
  const isPending = tx.status === "pending_categorization";

  return (
    <div className="relative overflow-hidden rounded-xl">
      {/* Swipe-left revealed actions (mobile & touch) */}
      {(onEdit || onDelete) && (
        <div className="absolute inset-y-0 right-0 flex items-center gap-1 pr-2">
          {onEdit && (
            <button
              type="button"
              onClick={() => {
                setSwiped(false);
                onEdit();
              }}
              aria-label="Edit transaction"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-muted)] text-[var(--text-primary)] cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => {
                setSwiped(false);
                onDelete();
              }}
              aria-label="Delete transaction"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      <motion.div
        layout
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0, x: swiped ? -88 : 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
        drag={onEdit || onDelete ? "x" : false}
        dragConstraints={{ left: -92, right: 0 }}
        dragElastic={0.1}
        onDragEnd={(_, info) => {
          if (info.offset.x < -44) setSwiped(true);
          else setSwiped(false);
        }}
        onClick={() => {
          if (swiped) setSwiped(false);
          else onSelect();
        }}
        className={`relative z-10 flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)]/65 transition-colors cursor-pointer ${
          isPending ? "ring-1 ring-[var(--warning)]/35 bg-[var(--warning-soft)]/30" : ""
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <CategoryIcon
            category={tx.category}
            tone={isIncome ? "income" : isPending ? "warning" : "neutral"}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-[13.5px] font-semibold tracking-tight text-[var(--text-primary)]">
                {tx.merchant}
              </p>
              {isPending && (
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--warning)] shrink-0" title="Pending categorization" />
              )}
              {tx.isRecurring && <Repeat className="h-3 w-3 text-[var(--text-muted)] shrink-0" />}
              {tx.isSample && (
                <span className="text-[9px] font-bold uppercase tracking-wider text-[var(--warning)] bg-[var(--warning-soft)] px-1.5 py-0.5 rounded">
                  Sample
                </span>
              )}
            </div>
            <p className="truncate text-[11.5px] text-[var(--text-muted)]">
              {isPending ? "Needs category" : tx.category}
              <span className="mx-1.5 opacity-50">·</span>
              {tx.paymentMethod}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <p
            className={`text-[13.5px] font-bold tabular-nums tracking-tight ${
              isIncome ? "text-[var(--accent)]" : "text-[var(--text-primary)]"
            }`}
          >
            {isIncome ? "+" : "−"}
            {formatCurrency(tx.amount, currency)}
          </p>
          <p className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
            {new Date(tx.date).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>
      </motion.div>
    </div>
  );
}

/** Elegant Grouped Transaction Timeline with Detail Slide-Over Panel */
export function TransactionTimeline({
  transactions,
  currency,
  accountNameById,
  onQuickCategorize,
  onEdit,
  onDelete,
  onToggleReimbursed,
  emptyMessage = "No transactions yet.",
}: {
  transactions: Transaction[];
  currency: string;
  accountNameById?: (id: string | null) => string;
  onQuickCategorize: (txId: string, category: ExpenseCategory | IncomeSource) => void;
  onEdit?: (tx: Transaction) => void;
  onDelete?: (txId: string) => void;
  onToggleReimbursed?: (tx: Transaction) => void;
  emptyMessage?: string;
}) {
  const [selected, setSelected] = useState<Transaction | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of transactions) {
      const label = dayGroupLabel(tx.date);
      const arr = map.get(label) || [];
      arr.push(tx);
      map.set(label, arr);
    }
    return Array.from(map.entries());
  }, [transactions]);

  if (transactions.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-[var(--text-muted)]">
        {emptyMessage}
      </div>
    );
  }

  // Keep selected item fresh if state changes
  const activeTx = selected ? transactions.find((t) => t.id === selected.id) || selected : null;

  return (
    <>
      <div className="space-y-4">
        {grouped.map(([label, items]) => (
          <div key={label}>
            <div className="mb-1.5 flex items-center justify-between px-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                {label}
              </span>
              <span className="text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
                {items.length} {items.length === 1 ? "entry" : "entries"}
              </span>
            </div>
            <div className="space-y-0.5">
              {items.map((tx) => (
                <SwipeableRow
                  key={tx.id}
                  tx={tx}
                  currency={currency}
                  onSelect={() => setSelected(tx)}
                  onEdit={onEdit ? () => onEdit(tx) : undefined}
                  onDelete={onDelete ? () => onDelete(tx.id) : undefined}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Right-Side Transaction Detail Slide-Over Panel */}
      <AnimatePresence>
        {activeTx && (
          <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Transaction details">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelected(null)}
              className="absolute inset-0 bg-[#0d0f11]/45 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 36 }}
              className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-pop)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
                <h3 className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
                  Transaction Details
                </h3>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label="Close panel"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Hero Amount */}
                <div className="flex items-start gap-4">
                  <CategoryIcon
                    category={activeTx.category}
                    size="lg"
                    tone={activeTx.type === "income" ? "income" : "neutral"}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-bold text-[var(--text-primary)] truncate">
                      {activeTx.merchant}
                    </p>
                    <p
                      className={`mt-1 text-3xl font-extrabold tabular-nums tracking-tight ${
                        activeTx.type === "income" ? "text-[var(--accent)]" : "text-[var(--text-primary)]"
                      }`}
                    >
                      {activeTx.type === "income" ? "+" : "−"}
                      {formatCurrency(activeTx.amount, currency)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge tone={activeTx.status === "confirmed" ? "success" : activeTx.status === "pending_categorization" ? "warning" : "danger"}>
                        {activeTx.status === "confirmed" ? (
                          <><CheckCircle2 className="h-3 w-3" /> Confirmed</>
                        ) : activeTx.status === "pending_categorization" ? (
                          <><Clock className="h-3 w-3" /> Pending Category</>
                        ) : (
                          <><AlertCircle className="h-3 w-3" /> Duplicate</>
                        )}
                      </Badge>
                      {activeTx.isReimbursable && (
                        <Badge tone={activeTx.reimbursed ? "success" : "warning"}>
                          {activeTx.reimbursed ? "Reimbursed" : "Reimbursable"}
                        </Badge>
                      )}
                      {activeTx.splits && activeTx.splits.length > 0 && (
                        <Badge tone="neutral"><Split className="h-3 w-3" /> Split</Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* Metadata rows */}
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60">
                  <div className="flex items-center justify-between px-4 py-3 text-xs">
                    <span className="inline-flex items-center gap-2 text-[var(--text-muted)]">
                      <Calendar className="h-3.5 w-3.5" /> Date & Time
                    </span>
                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                      {formatDateTime(activeTx.date)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-3 text-xs">
                    <span className="inline-flex items-center gap-2 text-[var(--text-muted)]">
                      <CreditCard className="h-3.5 w-3.5" /> Payment Method
                    </span>
                    <span className="font-semibold text-[var(--text-primary)]">{activeTx.paymentMethod}</span>
                  </div>
                  {accountNameById && (
                    <div className="flex items-center justify-between px-4 py-3 text-xs">
                      <span className="text-[var(--text-muted)]">Account</span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {accountNameById(activeTx.accountId)}
                      </span>
                    </div>
                  )}
                  {activeTx.externalRef && (
                    <div className="flex items-center justify-between px-4 py-3 text-xs">
                      <span className="text-[var(--text-muted)]">UPI / Ref ID</span>
                      <span className="font-mono text-[11px] font-medium text-[var(--text-secondary)]">
                        {activeTx.externalRef}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between px-4 py-3 text-xs">
                    <span className="text-[var(--text-muted)]">Added On</span>
                    <span className="font-medium text-[var(--text-secondary)]">
                      {formatShortDate(activeTx.createdAt)} · {activeTx.source.replace(/_/g, " ")}
                    </span>
                  </div>
                </div>

                {/* Quick Category Edit */}
                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                    Quick Change Category
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(activeTx.type === "income" ? INCOME_SOURCES : EXPENSE_CATEGORIES).map((c) => {
                      const active = activeTx.category === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => onQuickCategorize(activeTx.id, c as ExpenseCategory | IncomeSource)}
                          className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold border transition cursor-pointer ${
                            active
                              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                              : "border-[var(--border-subtle)] bg-[var(--bg-muted)]/60 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Notes & Tags */}
                {(activeTx.notes || activeTx.description || activeTx.tags.length > 0) && (
                  <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] p-4">
                    {(activeTx.notes || activeTx.description) && (
                      <div>
                        <p className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          <StickyNote className="h-3 w-3" /> Notes
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          {activeTx.notes || activeTx.description}
                        </p>
                      </div>
                    )}
                    {activeTx.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {activeTx.tags.map((tag) => (
                          <span key={tag} className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                            <Tag className="h-2.5 w-2.5" /> {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTx.isReimbursable && onToggleReimbursed && (
                  <button
                    type="button"
                    onClick={() => onToggleReimbursed(activeTx)}
                    className="hk-btn-secondary w-full text-xs"
                  >
                    {activeTx.reimbursed ? "Mark as Pending Reimbursement" : "Mark as Reimbursed"}
                  </button>
                )}
              </div>

              {/* Footer actions */}
              {(onEdit || onDelete) && (
                <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] px-6 py-4">
                  {onEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        const t = activeTx;
                        setSelected(null);
                        onEdit(t);
                      }}
                      className="hk-btn-primary flex-1 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit Transaction
                    </button>
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(activeTx.id);
                        setSelected(null);
                      }}
                      className="hk-btn-secondary text-xs text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  )}
                </div>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
