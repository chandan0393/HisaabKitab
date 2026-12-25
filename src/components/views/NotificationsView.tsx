"use client";

import React, { useMemo, useState } from "react";
import { Bell, CheckCheck, Trash2, BellRing, Settings2, ArrowRight } from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { Badge, EmptyState } from "@/components/ui/Primitives";
import { formatRelativeTime } from "@/lib/format";
import type { NotificationPreferences, NotificationType } from "@/types/finance";

const PREF_LABELS: { key: keyof NotificationPreferences; label: string; desc: string }[] = [
  { key: "newTransaction", label: "New transaction detected", desc: "Instant alerts when GPay/PhonePe/Paytm/SMS transactions arrive." },
  { key: "uncategorized", label: "Uncategorized reminders", desc: "Remind about payments waiting for a category." },
  { key: "upcomingEmi", label: "Upcoming EMI alerts", desc: "Notify up to 5 days before a loan EMI due date." },
  { key: "budgetAlerts", label: "Budget threshold alerts", desc: "Fire when spending reaches 50%, 75%, 90%, and 100%." },
  { key: "savingsMilestone", label: "Savings goal milestones", desc: "Celebrate hitting 25%, 50%, 75%, and 100% of goals." },
  { key: "recurringReminder", label: "Recurring payment reminders", desc: "Heads-up before monthly bills & subscriptions." },
  { key: "salaryCredited", label: "Salary credited", desc: "Confirmation when monthly salary lands." },
  { key: "unusualSpending", label: "Unusual spending alerts", desc: "Flag expenses far above your category average." },
  { key: "monthlySummary", label: "Monthly financial summary", desc: "End-of-month health & savings recap." },
];

export function NotificationsView() {
  const {
    state,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    updateNotificationPrefs,
    openCategorizeModal,
    pushToast,
  } = useFinance();

  const [filter, setFilter] = useState<"all" | "unread" | NotificationType>("all");
  const [showPrefs, setShowPrefs] = useState(false);

  const filtered = useMemo(() => {
    return state.notifications.filter((n) => {
      if (filter === "unread") return !n.read;
      if (filter !== "all" && n.type !== filter) return false;
      return true;
    });
  }, [state.notifications, filter]);

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  const enableBrowserPush = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      pushToast("Not supported", "Your browser does not support Web Push notifications.", "warning");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      pushToast("Browser notifications enabled!", "You will receive live transaction & budget alerts.", "success");
      navigator.serviceWorker?.ready
        .then((reg) =>
          reg.showNotification("Finora Alerts Active", {
            body: "You're all set for real-time finance alerts!",
            icon: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/icon.svg`,
          })
        )
        .catch(() => {});
    } else {
      pushToast("Permission denied", "You can enable notifications anytime in browser settings.", "warning");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Notifications Center
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            {unreadCount} unread alert(s) • Customize push alerts for transactions, EMIs, budgets & milestones.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={enableBrowserPush} className="hk-btn-secondary text-xs">
            <BellRing className="h-3.5 w-3.5 text-[var(--accent)]" /> Enable Push Alerts
          </button>
          <button type="button" onClick={() => setShowPrefs(!showPrefs)} className="hk-btn-secondary text-xs">
            <Settings2 className="h-3.5 w-3.5" /> Preferences
          </button>
          {unreadCount > 0 && (
            <button type="button" onClick={markAllNotificationsRead} className="hk-btn-secondary text-xs">
              <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
            </button>
          )}
          {state.notifications.length > 0 && (
            <button type="button" onClick={clearNotifications} className="hk-btn-secondary text-xs text-rose-500">
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
          )}
        </div>
      </div>

      {showPrefs && (
        <div className="hk-card p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PREF_LABELS.map((p) => (
            <label
              key={p.key}
              className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 p-3 cursor-pointer"
            >
              <div>
                <p className="text-xs font-bold text-[var(--text-primary)]">{p.label}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{p.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={state.settings.notifications[p.key]}
                onChange={(e) => updateNotificationPrefs({ [p.key]: e.target.checked })}
                className="h-4 w-4 mt-0.5 accent-indigo-500 shrink-0"
              />
            </label>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {[
          { id: "all", label: "All" },
          { id: "unread", label: `Unread (${unreadCount})` },
          { id: "new_transaction", label: "Detected Tx" },
          { id: "budget_alert", label: "Budget Alerts" },
          { id: "upcoming_emi", label: "EMIs" },
          { id: "savings_milestone", label: "Milestones" },
          { id: "unusual_spending", label: "Unusual Spend" },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id as typeof filter)}
            className={`rounded-full px-3 py-1 text-xs font-semibold border transition cursor-pointer ${
              filter === chip.id
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] text-[var(--text-muted)]"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="All caught up!"
          description="Alerts for newly detected transactions, upcoming EMIs, budget thresholds (50/75/90/100%), salary credits, and savings milestones will appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n) => {
            const linkedTx = n.transactionId
              ? state.transactions.find((t) => t.id === n.transactionId)
              : undefined;
            const sevTone =
              n.severity === "danger"
                ? "danger"
                : n.severity === "warning"
                ? "warning"
                : n.severity === "success"
                ? "success"
                : "accent";

            return (
              <div
                key={n.id}
                onClick={() => !n.read && markNotificationRead(n.id)}
                className={`hk-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition ${
                  !n.read ? "border-l-4 border-l-[var(--accent)]" : "opacity-80"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge tone={sevTone}>{n.type.replace("_", " ")}</Badge>
                    {!n.read && <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />}
                    <span className="text-[11px] text-[var(--text-muted)]">{formatRelativeTime(n.createdAt)}</span>
                  </div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">{n.title}</p>
                  <p className="text-xs text-[var(--text-secondary)]">{n.message}</p>
                </div>
                {linkedTx && linkedTx.status === "pending_categorization" && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openCategorizeModal(linkedTx);
                    }}
                    className="hk-btn-primary text-xs shrink-0"
                  >
                    Categorize <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
