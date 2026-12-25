"use client";

import React, { useMemo, useRef, useState } from "react";
import { Bot, Send, Sparkles, User, ShieldCheck, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import {
  answerFinancialQuery,
  computeDashboardMetrics,
  computeMonthlyCategorySpend,
  generateProactiveInsights,
} from "@/lib/analytics";
import { currentMonthKey, formatCurrency, makeId } from "@/lib/format";
import { Badge } from "@/components/ui/Primitives";
import type { ChatMessage } from "@/types/finance";

const QUICK_PROMPTS = [
  "How much did I spend today?",
  "How much did I spend on food this month?",
  "How much money did I save this year?",
  "What are my upcoming EMIs?",
  "Which category has the highest expenses?",
  "How much can I save next month?",
];

export function AssistantView() {
  const { state, chatMessages, setChatMessages } = useFinance();
  const cur = state.settings.currency;
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const insights = useMemo(
    () =>
      generateProactiveInsights({
        accounts: state.accounts,
        transactions: state.transactions,
        budgets: state.budgets,
        goals: state.goals,
        loans: state.loans,
        investments: state.investments,
        currency: cur,
      }),
    [state, cur]
  );

  const buildSnapshot = () => {
    const mk = currentMonthKey();
    const metrics = computeDashboardMetrics({ ...state, monthKey: mk });
    const cats = computeMonthlyCategorySpend(state.transactions, mk);
    return JSON.stringify({
      currency: cur,
      month: mk,
      bankBalance: metrics.totalBankBalance,
      cashBalance: metrics.totalCashBalance,
      monthlyIncome: metrics.monthlyIncome,
      monthlyExpenses: metrics.monthlyExpenses,
      lastMonthExpenses: metrics.lastMonthExpenses,
      savingsRatePct: Number(metrics.savingsRate.toFixed(1)),
      investmentsValue: metrics.totalInvestmentsValue,
      outstandingLoans: metrics.totalOutstandingLoans,
      monthlyEmis: metrics.totalMonthlyEmi,
      emiToIncomePct: Number(metrics.emiToIncomeRatio.toFixed(1)),
      creditCardOutstanding: metrics.totalCreditCardOutstanding,
      budgetRemaining: metrics.monthlyBudgetRemaining,
      healthScore: metrics.healthScore.score,
      categorySpendThisMonth: cats,
      goalsCount: state.goals.length,
    });
  };

  const ask = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || sending) return;
    setInput("");

    const userMsg: ChatMessage = {
      id: makeId("msg"),
      role: "user",
      content: q,
      createdAt: new Date().toISOString(),
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setSending(true);

    const local = answerFinancialQuery(q, {
      accounts: state.accounts,
      transactions: state.transactions,
      budgets: state.budgets,
      goals: state.goals,
      loans: state.loans,
      investments: state.investments,
      currency: cur,
    });

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          contextSummary: buildSnapshot(),
          fallbackAnswer: local.content,
        }),
      });
      const json = res.ok ? await res.json() : null;
      const assistantMsg: ChatMessage = {
        id: makeId("msg"),
        role: "assistant",
        content: json?.answer || local.content,
        highlights: local.highlights,
        sourceEngine: json?.sourceEngine || "local-analytics",
        createdAt: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          id: makeId("msg"),
          role: "assistant",
          content: local.content,
          highlights: local.highlights,
          sourceEngine: "local-analytics",
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
    }
  };

  const toneIcon = {
    good: CheckCircle2,
    warn: AlertTriangle,
    bad: AlertTriangle,
    info: Info,
  };
  const toneStyle = {
    good: "border-emerald-500/25 bg-emerald-500/8 text-emerald-600 dark:text-emerald-300",
    warn: "border-amber-500/25 bg-amber-500/8 text-amber-600 dark:text-amber-300",
    bad: "border-rose-500/25 bg-rose-500/8 text-rose-600 dark:text-rose-300",
    info: "border-indigo-500/25 bg-indigo-500/8 text-indigo-600 dark:text-indigo-300",
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)] flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-[var(--accent)]" /> Smart AI Financial Assistant
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Every answer is calculated strictly from your real transactions, budgets, goals, and EMIs — zero fabricated numbers.
          </p>
        </div>
        <Badge tone="success">
          <ShieldCheck className="h-3.5 w-3.5" /> Grounded in Real Data
        </Badge>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Chat Column */}
        <div className="hk-card lg:col-span-8 flex flex-col h-[560px] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {chatMessages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-4 px-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-emerald-500 text-white shadow-lg">
                  <Bot className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    Ask anything about your money
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-1 max-w-md">
                    I analyze your live balances, category budgets, MoM spending deltas, recurring bills, and EMI schedules instantly.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 max-w-xl">
                  {QUICK_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => ask(p)}
                      className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)]/70 px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {chatMessages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {m.role === "assistant" && (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Bot className="h-4 w-4" />
                  </span>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2.5 ${
                    m.role === "user"
                      ? "bg-[var(--accent)] text-white"
                      : "bg-[var(--bg-muted)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
                  }`}
                >
                  <p className="whitespace-pre-line">
                    {m.content.replace(/\*\*/g, "")}
                  </p>
                  {m.highlights && m.highlights.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                      {m.highlights.map((h) => (
                        <div key={h.label} className="rounded-xl bg-[var(--bg-surface)] px-2.5 py-2 border border-[var(--border-subtle)]">
                          <p className="text-[10px] text-[var(--text-muted)]">{h.label}</p>
                          <p
                            className={`text-xs font-extrabold tabular-nums ${
                              h.tone === "good"
                                ? "text-emerald-500"
                                : h.tone === "bad"
                                ? "text-rose-500"
                                : h.tone === "warn"
                                ? "text-amber-500"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {h.value}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  {m.role === "assistant" && m.sourceEngine && (
                    <p className="text-[10px] text-[var(--text-muted)]">
                      Engine: {m.sourceEngine === "gemini" ? "Gemini AI + Live Data" : "Real-Data Analytics Engine"}
                    </p>
                  )}
                </div>
                {m.role === "user" && (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-500/20 text-[var(--text-primary)]">
                    <User className="h-4 w-4" />
                  </span>
                )}
              </div>
            ))}
            {sending && (
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Bot className="h-4 w-4 animate-pulse text-[var(--accent)]" /> Analyzing your financial records...
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="border-t border-[var(--border-subtle)] p-3 flex items-center gap-2 bg-[var(--bg-surface)]"
          >
            <input
              className="hk-input flex-1"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask e.g. 'How much did I spend on food this month?'"
            />
            <button type="submit" disabled={sending || !input.trim()} className="hk-btn-primary px-4">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Proactive Insights Rail */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">Proactive Insights</h2>
            <span className="text-[11px] text-[var(--text-muted)]">{insights.length} live</span>
          </div>
          {insights.map((ins) => {
            const Icon = toneIcon[ins.tone];
            return (
              <div key={ins.id} className={`rounded-2xl border p-4 space-y-1 ${toneStyle[ins.tone]}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold flex items-center gap-1.5">
                    <Icon className="h-4 w-4 shrink-0" /> {ins.title}
                  </p>
                  {ins.metric && (
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold whitespace-nowrap">
                      {ins.metric}
                    </span>
                  )}
                </div>
                <p className="text-xs opacity-90 leading-relaxed">{ins.message}</p>
              </div>
            );
          })}
          <div className="hk-card p-4 text-[11px] text-[var(--text-muted)] space-y-1">
            <p className="font-bold text-[var(--text-primary)]">Tip: Connect Gemini AI</p>
            <p>
              Add <code>GEMINI_API_KEY</code> in <code>.env.local</code> for richer conversational coaching. Even without it, your built-in analytics engine computes live answers for {formatCurrency(0, cur).replace("0", "")} free with 100% privacy.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
