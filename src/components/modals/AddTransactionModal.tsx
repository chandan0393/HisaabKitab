"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Split, Paperclip, AlertTriangle } from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { Modal } from "@/components/ui/Primitives";
import { makeId } from "@/lib/format";
import { suggestCategory } from "@/lib/transaction-parser";
import {
  EXPENSE_CATEGORIES,
  INCOME_SOURCES,
  PAYMENT_METHODS,
  type ExpenseCategory,
  type IncomeSource,
  type PaymentMethod,
  type Transaction,
  type TransactionSplit,
} from "@/types/finance";

export function AddTransactionModal({
  open,
  onClose,
  editingTx,
}: {
  open: boolean;
  onClose: () => void;
  editingTx?: Transaction | null;
}) {
  const { state, addTransaction, updateTransaction, pushToast } = useFinance();
  const [type, setType] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [merchant, setMerchant] = useState("");
  const [category, setCategory] = useState<string>("Food & Dining");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Google Pay");
  const [accountId, setAccountId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 16));
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [isReimbursable, setIsReimbursable] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringInterval, setRecurringInterval] = useState<"weekly" | "monthly" | "quarterly" | "yearly">("monthly");
  const [splitMode, setSplitMode] = useState(false);
  const [splits, setSplits] = useState<TransactionSplit[]>([]);
  const [attachmentName, setAttachmentName] = useState<string | undefined>();
  const [attachmentDataUrl, setAttachmentDataUrl] = useState<string | undefined>();

  useEffect(() => {
    if (!open) return;
    if (editingTx) {
      setType(editingTx.type === "income" ? "income" : "expense");
      setAmount(String(editingTx.amount));
      setMerchant(editingTx.merchant);
      setCategory(editingTx.category);
      setPaymentMethod(editingTx.paymentMethod);
      setAccountId(editingTx.accountId || "");
      setDate(editingTx.date.slice(0, 16));
      setDescription(editingTx.description);
      setNotes(editingTx.notes || "");
      setTagsText(editingTx.tags.join(", "));
      setIsReimbursable(editingTx.isReimbursable);
      setIsRecurring(editingTx.isRecurring);
      setRecurringInterval(editingTx.recurringInterval || "monthly");
      setSplitMode(Boolean(editingTx.splits?.length));
      setSplits(editingTx.splits || []);
      setAttachmentName(editingTx.attachmentName);
      setAttachmentDataUrl(editingTx.attachmentDataUrl);
    } else {
      setType("expense");
      setAmount("");
      setMerchant("");
      setCategory("Food & Dining");
      setPaymentMethod("Google Pay");
      setAccountId(state.accounts[0]?.id || "");
      const nowLocal = new Date();
      nowLocal.setMinutes(nowLocal.getMinutes() - nowLocal.getTimezoneOffset());
      setDate(nowLocal.toISOString().slice(0, 16));
      setDescription("");
      setNotes("");
      setTagsText("");
      setIsReimbursable(false);
      setIsRecurring(false);
      setSplitMode(false);
      setSplits([]);
      setAttachmentName(undefined);
      setAttachmentDataUrl(undefined);
    }
  }, [open, editingTx, state.accounts]);

  // Smart category auto-suggestion when user types merchant name
  const handleMerchantBlur = () => {
    if (editingTx || !merchant.trim()) return;
    const suggested = suggestCategory(merchant, description, type, state.transactions);
    if (suggested !== "Other" && suggested !== "Other Income") {
      setCategory(suggested);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      pushToast("File too large", "Please attach a receipt smaller than 1.5 MB.", "warning");
      return;
    }
    setAttachmentName(file.name);
    const reader = new FileReader();
    reader.onload = () => setAttachmentDataUrl(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const splitTotal = splits.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const numericAmount = parseFloat(amount) || 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0) {
      pushToast("Invalid amount", "Enter an amount greater than 0.", "warning");
      return;
    }
    if (splitMode && type === "expense") {
      if (splits.length < 2 || Math.abs(splitTotal - numericAmount) > 0.5) {
        pushToast(
          "Split mismatch",
          `Split rows must add up to ${numericAmount.toFixed(2)} (currently ${splitTotal.toFixed(2)}).`,
          "warning"
        );
        return;
      }
    }

    const tags = tagsText.split(",").map((s) => s.trim()).filter(Boolean);
    const payload = {
      accountId: accountId || null,
      type,
      amount: numericAmount,
      category: category as ExpenseCategory | IncomeSource,
      incomeSource: type === "income" ? (category as IncomeSource) : undefined,
      merchant: merchant.trim() || category,
      description: description.trim() || merchant.trim() || category,
      notes: notes.trim(),
      paymentMethod,
      tags,
      date: new Date(date).toISOString(),
      source: editingTx?.source || ("manual" as const),
      status: editingTx?.status === "pending_categorization" ? ("confirmed" as const) : editingTx?.status || ("confirmed" as const),
      isReimbursable: type === "expense" ? isReimbursable : false,
      reimbursed: editingTx?.reimbursed || false,
      isRecurring,
      recurringInterval: isRecurring ? recurringInterval : undefined,
      splits: splitMode && type === "expense" ? splits : undefined,
      attachmentName,
      attachmentDataUrl,
    };

    if (editingTx) {
      updateTransaction(editingTx.id, payload);
      pushToast("Transaction updated", undefined, "success");
    } else {
      const { duplicateOf } = addTransaction(payload);
      if (duplicateOf) {
        pushToast("Flagged as duplicate", "Matches an existing transaction on the same day.", "warning");
      } else {
        pushToast(
          type === "income" ? "Income added" : "Expense recorded",
          `${merchant || category}`,
          "success"
        );
      }
    }
    onClose();
  };

  const addSplitRow = () => {
    setSplits((prev) => [
      ...prev,
      {
        id: makeId("sp"),
        category: "Groceries",
        amount: Math.max(0, Math.round(numericAmount - splitTotal)),
        note: "",
      },
    ]);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTx ? "Edit Transaction" : "Add Transaction"}
      subtitle="Manual entry with smart category suggestions, split support & receipts."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Type switcher */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--bg-muted)] p-1">
          <button
            type="button"
            onClick={() => {
              setType("expense");
              setCategory("Food & Dining");
            }}
            className={`rounded-xl py-2 text-sm font-bold transition cursor-pointer ${
              type === "expense"
                ? "bg-rose-500 text-white shadow-sm"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Expense
          </button>
          <button
            type="button"
            onClick={() => {
              setType("income");
              setCategory("Monthly Salary");
              setSplitMode(false);
            }}
            className={`rounded-xl py-2 text-sm font-bold transition cursor-pointer ${
              type === "income"
                ? "bg-emerald-500 text-white shadow-sm"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Income
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              Amount ({state.settings.currency}) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="hk-input text-lg font-bold tabular-nums"
              autoFocus
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              Merchant / Source *
            </label>
            <input
              required
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              onBlur={handleMerchantBlur}
              placeholder={type === "income" ? "e.g. Employer / Client" : "e.g. Swiggy, Amazon"}
              className="hk-input"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              {type === "income" ? "Income Source" : "Category"}
            </label>
            <select
              className="hk-input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {(type === "income" ? INCOME_SOURCES : EXPENSE_CATEGORIES).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              Payment Method
            </label>
            <select
              className="hk-input"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>{pm}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              Account
            </label>
            <select
              className="hk-input"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              <option value="">No linked account</option>
              {state.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>{acc.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              Date & Time
            </label>
            <input
              type="datetime-local"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="hk-input"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
            Description
          </label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief description"
            className="hk-input"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              Notes
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
              className="hk-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              Tags (comma separated)
            </label>
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="e.g. office, weekend"
              className="hk-input"
            />
          </div>
        </div>

        {/* Toggles */}
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 p-3 text-xs">
          {type === "expense" && (
            <>
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={isReimbursable}
                  onChange={(e) => setIsReimbursable(e.target.checked)}
                  className="h-4 w-4 accent-indigo-500"
                />
                Reimbursable
              </label>
              <button
                type="button"
                onClick={() => {
                  const next = !splitMode;
                  setSplitMode(next);
                  if (next && splits.length === 0) {
                    setSplits([
                      { id: makeId("sp"), category: category as ExpenseCategory, amount: Math.round(numericAmount / 2), note: "" },
                      { id: makeId("sp"), category: "Other", amount: Math.max(0, numericAmount - Math.round(numericAmount / 2)), note: "" },
                    ]);
                  }
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                <Split className="h-3.5 w-3.5" />
                {splitMode ? "Disable Split" : "Split Categories"}
              </button>
            </>
          )}
          <label className="flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={isRecurring}
              onChange={(e) => setIsRecurring(e.target.checked)}
              className="h-4 w-4 accent-indigo-500"
            />
            Recurring
          </label>
          {isRecurring && (
            <select
              value={recurringInterval}
              onChange={(e) => setRecurringInterval(e.target.value as typeof recurringInterval)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
          )}
        </div>

        {/* Split transaction rows */}
        {splitMode && type === "expense" && (
          <div className="space-y-2.5 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)]/40 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[var(--text-primary)]">Split Breakdown</span>
              <span
                className={`font-semibold tabular-nums ${
                  Math.abs(splitTotal - numericAmount) < 0.5 ? "text-emerald-500" : "text-amber-500"
                }`}
              >
                {splitTotal.toFixed(0)} / {numericAmount.toFixed(0)}
              </span>
            </div>
            {splits.map((row, idx) => (
              <div key={row.id} className="grid grid-cols-12 gap-2 items-center">
                <select
                  className="hk-input col-span-6 py-1.5 text-xs"
                  value={row.category}
                  onChange={(e) =>
                    setSplits((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, category: e.target.value as ExpenseCategory } : r))
                    )
                  }
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="number"
                  className="hk-input col-span-4 py-1.5 text-xs tabular-nums"
                  value={row.amount}
                  onChange={(e) =>
                    setSplits((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, amount: parseFloat(e.target.value) || 0 } : r))
                    )
                  }
                />
                <button
                  type="button"
                  onClick={() => setSplits((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-2 flex justify-center rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  aria-label="Remove split row"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <button type="button" onClick={addSplitRow} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] cursor-pointer">
              <Plus className="h-3.5 w-3.5" /> Add Split Row
            </button>
            {Math.abs(splitTotal - numericAmount) > 0.5 && (
              <p className="flex items-center gap-1.5 text-[11px] text-amber-500">
                <AlertTriangle className="h-3.5 w-3.5" /> Split amounts must equal the transaction total.
              </p>
            )}
          </div>
        )}

        {/* Receipt Attachment */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-3 text-xs">
          <label className="inline-flex items-center gap-2 font-medium text-[var(--text-secondary)] cursor-pointer hover:text-[var(--accent)]">
            <Paperclip className="h-4 w-4" />
            <span>{attachmentName || "Attach receipt (image or PDF, max 1.5 MB)"}</span>
            <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleFileChange} />
          </label>
          {attachmentName && (
            <button
              type="button"
              onClick={() => {
                setAttachmentName(undefined);
                setAttachmentDataUrl(undefined);
              }}
              className="text-rose-500 font-semibold cursor-pointer"
            >
              Remove
            </button>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
          <button type="button" onClick={onClose} className="hk-btn-secondary">Cancel</button>
          <button type="submit" className="hk-btn-primary">
            {editingTx ? "Save Changes" : "Save Transaction"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
