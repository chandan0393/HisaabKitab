"use client";

import React, { useEffect, useState } from "react";
import { BellRing, Check, Sparkles, Tag, StickyNote, Wallet, Repeat2 } from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { Badge, Modal } from "@/components/ui/Primitives";
import { CATEGORY_EMOJI, formatCurrency, formatDateTime } from "@/lib/format";
import {
  EXPENSE_CATEGORIES,
  INCOME_SOURCES,
  type ExpenseCategory,
  type IncomeSource,
} from "@/types/finance";

export function DetectedTransactionModal() {
  const { detectedQueueTx, dismissDetectedPopup, categorizeTransaction, state } = useFinance();
  const [category, setCategory] = useState<string>("Food & Dining");
  const [merchant, setMerchant] = useState("");
  const [notes, setNotes] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [accountId, setAccountId] = useState<string>("");
  const [reimbursable, setReimbursable] = useState(false);

  useEffect(() => {
    if (!detectedQueueTx) return;
    setCategory(
      detectedQueueTx.suggestedCategory ||
        (detectedQueueTx.type === "income" ? "Other Income" : "Food & Dining")
    );
    setMerchant(detectedQueueTx.merchant || "");
    setNotes(detectedQueueTx.notes || "");
    setTagsText((detectedQueueTx.tags || []).join(", "));
    setAccountId(detectedQueueTx.accountId || state.accounts[0]?.id || "");
    setReimbursable(detectedQueueTx.isReimbursable);
  }, [detectedQueueTx, state.accounts]);

  if (!detectedQueueTx) return null;

  const isIncome = detectedQueueTx.type === "income";
  const choices = isIncome ? INCOME_SOURCES : EXPENSE_CATEGORIES;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const tags = tagsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    categorizeTransaction(detectedQueueTx.id, {
      category: category as ExpenseCategory | IncomeSource,
      merchant: merchant.trim() || detectedQueueTx.merchant,
      notes,
      tags,
      accountId: accountId || null,
      isReimbursable: reimbursable,
    });
  };

  return (
    <Modal
      open={Boolean(detectedQueueTx)}
      onClose={dismissDetectedPopup}
      title="New transaction detected!"
      subtitle="Categorize it now so your budgets and insights stay accurate."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSave} className="space-y-5">
        {/* Highlighted detected summary card */}
        <div className="relative overflow-hidden rounded-2xl border border-[var(--accent)]/30 bg-gradient-to-br from-indigo-500/12 via-violet-500/8 to-emerald-500/10 p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-white">
                  <BellRing className="h-3.5 w-3.5" />
                </span>
                <Badge tone={isIncome ? "success" : "accent"}>
                  {detectedQueueTx.paymentMethod}
                </Badge>
                {detectedQueueTx.isSample && <Badge tone="sample">Sample</Badge>}
              </div>
              <p className="mt-2.5 text-3xl font-extrabold tracking-tight tabular-nums text-[var(--text-primary)]">
                {isIncome ? "+" : "-"}
                {formatCurrency(detectedQueueTx.amount, state.settings.currency)}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {formatDateTime(detectedQueueTx.date)}
                {detectedQueueTx.externalRef ? ` • Ref: ${detectedQueueTx.externalRef}` : ""}
              </p>
            </div>
            {detectedQueueTx.suggestedCategory && (
              <div className="text-right">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-300">
                  <Sparkles className="h-3 w-3" /> Smart Match
                </span>
                <p className="mt-1 text-xs font-semibold text-[var(--text-primary)]">
                  {CATEGORY_EMOJI[detectedQueueTx.suggestedCategory]} {detectedQueueTx.suggestedCategory}
                </p>
              </div>
            )}
          </div>
          {detectedQueueTx.rawPreview && (
            <p className="mt-3 rounded-xl bg-[var(--bg-surface)]/70 px-3 py-2 text-[11px] font-mono text-[var(--text-muted)]">
              {detectedQueueTx.rawPreview}
            </p>
          )}
        </div>

        {/* Merchant input */}
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              Merchant / Counterparty
            </label>
            <input
              className="hk-input"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="Merchant name"
            />
          </div>
          <div>
            <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]">
              <Wallet className="h-3.5 w-3.5" /> Account
            </label>
            <select
              className="hk-input"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              <option value="">Unlinked / Assign later</option>
              {state.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({acc.type.replace("_", " ")})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category quick grid */}
        <div>
          <label className="mb-2 block text-xs font-semibold text-[var(--text-secondary)]">
            {isIncome ? "Select Income Source" : "Select Category"}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {choices.map((c) => {
              const selected = category === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/40"
                      : "border-[var(--border-subtle)] bg-[var(--bg-muted)]/60 text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <span className="text-sm">{CATEGORY_EMOJI[c] || "📌"}</span>
                  <span className="truncate">{c}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Notes & Tags */}
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]">
              <StickyNote className="h-3.5 w-3.5" /> Notes
            </label>
            <input
              className="hk-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Lunch with team"
            />
          </div>
          <div>
            <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]">
              <Tag className="h-3.5 w-3.5" /> Tags (comma separated)
            </label>
            <input
              className="hk-input"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="e.g. work, urgent, dining"
            />
          </div>
        </div>

        {!isIncome && (
          <label className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={reimbursable}
              onChange={(e) => setReimbursable(e.target.checked)}
              className="h-4 w-4 rounded accent-indigo-500"
            />
            <Repeat2 className="h-3.5 w-3.5 text-indigo-400" />
            Mark as reimbursable (e.g. office expense)
          </label>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
          <button type="button" onClick={dismissDetectedPopup} className="hk-btn-secondary">
            Remind Me Later
          </button>
          <button type="submit" className="hk-btn-primary">
            <Check className="h-4 w-4" /> Save & Categorize
          </button>
        </div>
      </form>
    </Modal>
  );
}
