"use client";

import React, { useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { Wifi, RotateCw, Plus, ChevronLeft, ChevronRight, ArrowUpRight, ShieldCheck } from "lucide-react";
import { formatCurrency, formatShortDate } from "@/lib/format";
import type { Account } from "@/types/finance";

const CARD_FINISHES: Record<string, string> = {
  salary: "linear-gradient(140deg, #0f3325 0%, #0a2018 55%, #071510 100%)",
  savings: "linear-gradient(140deg, #16181a 0%, #101214 58%, #0a0b0c 100%)",
  current: "linear-gradient(140deg, #1c242b 0%, #13191e 60%, #0c1014 100%)",
  cash: "linear-gradient(140deg, #272219 0%, #1a1711 60%, #120f0b 100%)",
  credit_card: "linear-gradient(140deg, #1e1b22 0%, #141216 58%, #0c0b0e 100%)",
  other: "linear-gradient(140deg, #1a1e20 0%, #121517 60%, #0a0c0d 100%)",
};

const TYPE_LABELS: Record<Account["type"], string> = {
  salary: "Salary Account",
  savings: "Savings Account",
  current: "Current Account",
  cash: "Cash Wallet",
  credit_card: "Credit Card",
  other: "Account",
};

function EmvChip() {
  return (
    <svg width="36" height="26" viewBox="0 0 36 26" fill="none" aria-hidden="true" className="opacity-85">
      <rect x="0.75" y="0.75" width="34.5" height="24.5" rx="5" fill="url(#emv-g)" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
      <path d="M12 1v24M24 1v24M1 10h11M24 10h11M1 16h11M24 16h11M12 13h12" stroke="rgba(0,0,0,0.32)" strokeWidth="0.9" />
      <defs>
        <linearGradient id="emv-g" x1="0" y1="0" x2="36" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D6C7A9" />
          <stop offset="50%" stopColor="#B8A682" />
          <stop offset="100%" stopColor="#8F7F5E" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function InteractiveWalletCard({
  account,
  cardholderName,
  currency,
  active = true,
  onManage,
}: {
  account: Account;
  cardholderName: string;
  currency: string;
  active?: boolean;
  onManage?: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState(false);

  // Subtle 3D tilt driven by pointer position
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), { stiffness: 260, damping: 24 });
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-8, 8]), { stiffness: 260, damping: 24 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch" || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handlePointerLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const isCard = account.type === "credit_card";
  const masked = account.accountLast4 ? `••••  ••••  ••••  ${account.accountLast4}` : "••••  ••••  ••••  ••••";
  const bg = CARD_FINISHES[account.type] || CARD_FINISHES.savings;
  const sourceText =
    account.source === "connected"
      ? "Connected"
      : account.source === "imported"
      ? "Imported"
      : "Manual Entry";

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={() => setFlipped((v) => !v)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setFlipped((v) => !v);
        }
      }}
      aria-label={`${account.name} wallet card. Click to flip for account details.`}
      className="perspective-1200 w-full cursor-pointer select-none outline-none"
    >
      <motion.div
        style={{ rotateX, rotateY }}
        whileTap={{ scale: 0.985 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="preserve-3d relative aspect-[1.64/1] w-full"
      >
        <motion.div
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.52, type: "spring", stiffness: 200, damping: 24 }}
          className="preserve-3d relative h-full w-full"
        >
          {/* FRONT FACE */}
          <div
            style={{ background: bg, boxShadow: "var(--shadow-wallet)" }}
            className="backface-hidden finora-card-grain absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[22px] border border-white/[0.11] p-5 sm:p-6 text-[#f4f5f3]"
          >
            {/* Subtle animated metallic shine sweep when active */}
            {active && (
              <div
                aria-hidden="true"
                className="finora-shine-sweep pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/[0.09] to-transparent"
              />
            )}

            {/* Top brand row */}
            <div className="relative flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/[0.12] border border-white/[0.14]">
                  <span className="h-2 w-2 rounded-full bg-[#22b87a]" />
                </span>
                <div>
                  <p className="text-[12px] font-bold tracking-[0.04em] text-white/95 leading-none">
                    FINORA
                  </p>
                  <p className="mt-1 text-[10px] font-medium text-white/55 leading-none">
                    {account.institution || TYPE_LABELS[account.type]}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-white/55">
                <span className="rounded-full border border-white/[0.12] bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white/75">
                  {TYPE_LABELS[account.type].replace(" Account", "")}
                </span>
                <Wifi className="h-4 w-4 rotate-90" />
              </div>
            </div>

            {/* Balance focal point */}
            <div className="relative my-auto pt-2">
              <div className="flex items-center justify-between">
                <EmvChip />
                <div className="text-right">
                  <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/50">
                    {isCard ? "Outstanding" : "Available"}
                  </p>
                  <p className="mt-0.5 text-2xl sm:text-[26px] font-extrabold tracking-tight tabular-nums text-white">
                    {formatCurrency(account.currentBalance, currency)}
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom identity & masked digits */}
            <div className="relative flex items-end justify-between gap-3 pt-2 border-t border-white/[0.07]">
              <div className="min-w-0">
                <p className="font-mono text-[11px] sm:text-xs tracking-[0.18em] text-white/65">
                  {masked}
                </p>
                <p className="mt-1 truncate text-[12px] font-semibold text-white/90">
                  {account.name}
                  <span className="mx-1.5 text-white/30">·</span>
                  <span className="font-normal text-white/60">{cardholderName}</span>
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium text-white/45">
                <RotateCw className="h-3 w-3" /> Flip
              </span>
            </div>
          </div>

          {/* BACK FACE */}
          <div
            style={{ background: bg, boxShadow: "var(--shadow-wallet)" }}
            className="backface-hidden rotate-y-180 finora-card-grain absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[22px] border border-white/[0.11] p-5 sm:p-6 text-[#f4f5f3]"
          >
            {/* Magnetic stripe */}
            <div className="-mx-6 -mt-1 h-8 bg-black/45 border-y border-white/[0.06]" />

            <div className="grid grid-cols-2 gap-3 text-xs my-auto py-1">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-white/45">Institution</p>
                <p className="mt-0.5 font-semibold text-white/90 truncate">{account.institution || "Personal Vault"}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-white/45">Balance Origin</p>
                <p className="mt-0.5 font-semibold text-[#4ee0a2] inline-flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3" /> {sourceText}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-white/45">Opening Balance</p>
                <p className="mt-0.5 font-semibold tabular-nums text-white/90">
                  {formatCurrency(account.openingBalance, currency)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-white/45">
                  {isCard && account.creditLimit ? "Credit Limit" : "Last Updated"}
                </p>
                <p className="mt-0.5 font-semibold tabular-nums text-white/90">
                  {isCard && account.creditLimit
                    ? formatCurrency(account.creditLimit, currency, { compact: true })
                    : formatShortDate(account.updatedAt)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
              <span className="text-[10px] text-white/45">Tap card to flip back</span>
              {onManage && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onManage();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/[0.12] hover:bg-white/[0.2] px-2.5 py-1 text-[11px] font-semibold text-white transition cursor-pointer"
                >
                  Manage <ArrowUpRight className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

/**
 * Interactive Horizontal Wallet Card Carousel on Dashboard.
 * Displays real user accounts (or an empty Finora onboarding card when 0 accounts exist).
 */
export function WalletCardCarousel({
  accounts,
  cardholderName,
  currency,
  onAddAccount,
  onManageAccounts,
}: {
  accounts: Account[];
  cardholderName: string;
  currency: string;
  onAddAccount: () => void;
  onManageAccounts: () => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = accounts.length > 0 ? Math.min(activeIndex, accounts.length - 1) : 0;

  if (accounts.length === 0) {
    return (
      <div className="perspective-1200 w-full">
        <button
          type="button"
          onClick={onAddAccount}
          style={{ background: CARD_FINISHES.salary, boxShadow: "var(--shadow-wallet)" }}
          className="finora-card-grain group relative flex aspect-[1.64/1] w-full flex-col justify-between overflow-hidden rounded-[22px] border border-white/[0.11] p-6 text-left text-[#f4f5f3] transition hover:border-white/25 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/[0.12]">
                <span className="h-2 w-2 rounded-full bg-[#22b87a]" />
              </span>
              <span className="text-[12px] font-bold tracking-[0.06em]">FINORA</span>
            </div>
            <Wifi className="h-4 w-4 rotate-90 text-white/45" />
          </div>

          <div className="flex items-center justify-between">
            <EmvChip />
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-[0.12em] text-white/50">Total Balance</p>
              <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-white">
                {formatCurrency(0, currency)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.08] pt-3">
            <span className="text-xs font-medium text-white/75">{cardholderName}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#22b87a] px-3 py-1 text-[11px] font-bold text-[#071510] transition group-hover:scale-105">
              <Plus className="h-3.5 w-3.5" /> Add Account
            </span>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <motion.div
        key={accounts[safeIndex].id}
        initial={{ opacity: 0, x: 18, scale: 0.98 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 280, damping: 28 }}
      >
        <InteractiveWalletCard
          account={accounts[safeIndex]}
          cardholderName={cardholderName}
          currency={currency}
          active
          onManage={onManageAccounts}
        />
      </motion.div>

      {/* Subtle carousel controls */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {accounts.map((acc, idx) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Show ${acc.name}`}
              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                idx === safeIndex
                  ? "w-6 bg-[var(--accent)]"
                  : "w-1.5 bg-[var(--border-strong)] hover:bg-[var(--text-muted)]"
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-1">
          <span className="mr-1 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
            {safeIndex + 1}/{accounts.length}
          </span>
          {accounts.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setActiveIndex((i) => (i - 1 + accounts.length) % accounts.length)}
                aria-label="Previous account card"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] transition cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((i) => (i + 1) % accounts.length)}
                aria-label="Next account card"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] transition cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onAddAccount}
            aria-label="Add another account"
            className="flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
