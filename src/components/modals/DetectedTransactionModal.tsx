"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Check, Split, StickyNote, Wallet, ChevronDown } from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { formatCurrency, formatDateTime } from "@/lib/format";
import {
  EXPENSE_CATEGORIES,
  INCOME_SOURCES,
  type ExpenseCategory,
  type IncomeSource,
} from "@/types/finance";

const PRIMARY_EXPENSE_CHIPS: ExpenseCategory[] = [
  "Food & Dining",
  "Shopping",
  "Travel & Transportation",
  "Groceries",
  "Other",
];

const SHORT_LABEL: Record<string, string> = {
  "Food & Dining": "Food",
  "Travel & Transportation": "Travel",
  "Medical & Healthcare": "Medical",
  "Rent & Utilities": "Utilities",
  "EMI & Loans": "EMI",
  "Personal Care": "Care",
};

/**
 * Polished floating transaction detection notification:
 * Bottom-right card on desktop, sleek bottom sheet on mobile.
 */
export function DetectedTransactionModal() {
  const {
    detectedQueueTx,
    dismissDetectedPopup,
    categorizeTransaction,
    setAddTxModalOpen,
    state,
  } = useFinance();

  const [category, setCategory] = useState<string>("Food & Dining");
  const [notes, setNotes] = useState("");
  const [accountId, setAccountId] = useState<string>("");
  const [showAllCats, setShowAllCats] = useState(false);
  const [showNote, setShowNote] = useState(false);

  useEffect(() => {
    if (!detectedQueueTx) return;
    setCategory(
      detectedQueueTx.suggestedCategory ||
        (detectedQueueTx.type === "income" ? "Other Income" : "Food & Dining")
    );
    setNotes(detectedQueueTx.notes || "");
    setAccountId(detectedQueueTx.accountId || state.accounts[0]?.id || "");
    setShowAllCats(false);
    setShowNote(false);
  }, [detectedQueueTx, state.accounts]);

  const handleConfirm = () => {
    if (!detectedQueueTx) return;
    categorizeTransaction(detectedQueueTx.id, {
      category: category as ExpenseCategory | IncomeSource,
      notes: notes.trim(),
      accountId: accountId || null,
    });
  };

  const isIncome = detectedQueueTx?.type === "income";
  const allChoices = isIncome ? INCOME_SOURCES : EXPENSE_CATEGORIES;
  const chips = isIncome
    ? INCOME_SOURCES.slice(0, showAllCats ? INCOME_SOURCES.length : 5)
    : showAllCats
    ? EXPENSE_CATEGORIES
    : PRIMARY_EXPENSE_CHIPS;

  return (
    <AnimatePresence>
      {detectedQueueTx && (
        <>
          {/* Subtle backdrop only on mobile */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={dismissDetectedPopup}
            className="fixed inset-0 z-[55] bg-[#0d0f11]/45 backdrop-blur-[2px] sm:hidden"
          />

          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 400, damping: 32 }}
            role="dialog"
            aria-label="New transaction detected"
            className="fixed bottom-0 sm:bottom-6 inset-x-0 sm:left-auto sm:right-6 z-[58] w-full sm:w-[400px] rounded-t-3xl sm:rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-pop)] overflow-hidden"
          >
            {/* Header eyebrow */}
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <div className="inline-flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent)] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--accent)]" />
                </span>
                <span className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--accent-text)]">
                  New Transaction Detected
                </span>
              </div>
              <button
                type="button"
                onClick={dismissDetectedPopup}
                aria-label="Dismiss popup"
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-5 pb-5 space-y-4">
              {/* Amount + merchant */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <p className="text-3xl font-extrabold tracking-[-0.03em] tabular-nums text-[var(--text-primary)]">
                    {isIncome ? "+" : ""}
                    {formatCurrency(detectedQueueTx.amount, state.settings.currency, { decimals: 2 })}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">{detectedQueueTx.merchant}</span>
                    <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                    {detectedQueueTx.paymentMethod}
                  </p>
                  <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                    {formatDateTime(detectedQueueTx.date)}
                  </p>
                </div>
                <CategoryIcon category={category} size="lg" tone={isIncome ? "income" : "neutral"} />
              </div>

              {/* Prompt + chips */}
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    Where should we categorize this?
                  </p>
                  {allChoices.length > 5 && (
                    <button
                      type="button"
                      onClick={() => setShowAllCats((v) => !v)}
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-text)] cursor-pointer"
                    >
                      {showAllCats ? "Less" : "More"}
                      <ChevronDown className={`h-3 w-3 transition-transform ${showAllCats ? "rotate-180" : ""}`} />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {chips.map((c) => {
                    const selected = category === c;
                    return (
                      <motion.button
                        key={c}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => setCategory(c)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          selected
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                            : "border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {SHORT_LABEL[c] || c}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Optional inline note */}
              <AnimatePresence>
                {showNote && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <input
                      className="hk-input text-xs py-2"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Add a short note (e.g. Dinner with Priya)..."
                      autoFocus
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Secondary quick actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowNote((v) => !v)}
                    className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <StickyNote className="h-3.5 w-3.5" /> Note
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dismissDetectedPopup();
                      setAddTxModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <Split className="h-3.5 w-3.5" /> Split
                  </button>
                </div>

                {state.accounts.length > 0 && (
                  <label className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                    <Wallet className="h-3.5 w-3.5" />
                    <select
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="bg-transparent font-semibold text-[var(--text-primary)] outline-none cursor-pointer max-w-[130px] truncate"
                    >
                      <option value="">Unlinked</option>
                      {state.accounts.map((a) => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {/* Primary Confirm */}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={dismissDetectedPopup}
                  className="hk-btn-secondary flex-none px-3.5 text-xs"
                >
                  Later
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="hk-btn-primary flex-1 text-xs"
                >
                  <Check className="h-4 w-4" /> Confirm {SHORT_LABEL[category] || category}
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
