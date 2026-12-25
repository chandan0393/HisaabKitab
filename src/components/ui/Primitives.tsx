"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, CheckCircle2, AlertTriangle, Info, AlertCircle, Trash2 } from "lucide-react";
import { cn, formatCurrency } from "@/lib/format";
import type { ToastItem } from "@/components/providers/FinanceProvider";

/** Minimal architectural Finora logo mark — inspired by precision hardware & modern banking. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className="shrink-0" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#0F2D22" />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="15.25" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
      <path d="M19 19H45V26.5H27.5V32.5H41V39.5H27.5V46H19V19Z" fill="#F7F7F4" />
      <circle cx="44" cy="43" r="4.5" fill="#22B87A" />
    </svg>
  );
}

export function AnimatedMoney({
  value,
  currency = "INR",
  compact = false,
  decimals,
  sign = false,
  className,
}: {
  value: number;
  currency?: string;
  compact?: boolean;
  decimals?: number;
  sign?: boolean;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    const start = display;
    const diff = value - start;
    if (Math.abs(diff) < 0.01) {
      setDisplay(value);
      return;
    }
    const duration = 480;
    const startTime = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(start + diff * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
      else setDisplay(value);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span className={cn("tabular-nums", className)}>
      {formatCurrency(display, currency, {
        compact,
        sign,
        decimals: decimals ?? (compact ? undefined : 0),
      })}
    </span>
  );
}

export function ProgressRing({
  percent,
  size = 120,
  stroke = 9,
  color = "var(--accent)",
  trackColor = "var(--border-subtle)",
  children,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  children?: React.ReactNode;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-[var(--bg-muted)]",
        className
      )}
    />
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = "max-w-lg",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0d0f11]/55 backdrop-blur-[3px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.985 }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
            className={cn(
              "relative z-10 w-full max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-pop)]",
              maxWidth
            )}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-6 py-4">
              <div>
                <h2 className="text-base font-bold tracking-tight text-[var(--text-primary)]">{title}</h2>
                {subtitle && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "success" | "warning" | "danger" | "accent" | "sample";
  className?: string;
}) {
  const styles = {
    neutral: "bg-[var(--bg-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]",
    success: "bg-[var(--accent-soft)] text-[var(--accent-text)] border-transparent",
    warning: "bg-[var(--warning-soft)] text-[var(--warning)] border-transparent",
    danger: "bg-[var(--danger-soft)] text-[var(--danger)] border-transparent",
    accent: "bg-[var(--accent-soft)] text-[var(--accent-text)] border-transparent",
    sample: "bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/25",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap",
        styles[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
}) {
  return (
    <div className="hk-card flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-muted)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-bold tracking-tight text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs text-[var(--text-muted)] leading-relaxed">{description}</p>
      {(action || secondaryAction) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}

export function SampleDataBanner({ onClear }: { onClear: () => void }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--warning)]/25 bg-[var(--warning-soft)] px-4 py-2.5 text-xs">
      <div className="flex items-center gap-2 text-[var(--text-primary)]">
        <span className="h-2 w-2 rounded-full bg-[var(--warning)] shrink-0" />
        <span>
          <strong>Sample workspace active</strong> — demonstration entries are labeled clearly and can be removed in one click.
        </span>
      </div>
      <button
        type="button"
        onClick={onClear}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition cursor-pointer"
      >
        <Trash2 className="h-3.5 w-3.5" />
        Clear Sample Data
      </button>
    </div>
  );
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  const iconMap = {
    info: Info,
    success: CheckCircle2,
    warning: AlertTriangle,
    danger: AlertCircle,
  };
  const colorMap = {
    info: "text-[var(--text-secondary)]",
    success: "text-[var(--accent)]",
    warning: "text-[var(--warning)]",
    danger: "text-[var(--danger)]",
  };
  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = iconMap[t.tone];
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 460, damping: 34 }}
              className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-4 py-3 shadow-[var(--shadow-pop)]"
            >
              <motion.span
                initial={{ scale: 0.6 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 520, damping: 24 }}
                className={cn("mt-0.5 shrink-0", colorMap[t.tone])}
              >
                <Icon className="h-[18px] w-[18px]" />
              </motion.span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[var(--text-primary)]">{t.title}</p>
                {t.message && <p className="mt-0.5 text-[11px] text-[var(--text-muted)] leading-snug">{t.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(t.id)}
                className="rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
