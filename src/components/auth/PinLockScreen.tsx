"use client";

import React, { useState } from "react";
import { Fingerprint, Lock, LogOut } from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { LogoMark } from "@/components/ui/Primitives";

export function PinLockScreen() {
  const { state, unlockWithPin, unlockWithBiometric, signOut } = useFinance();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await unlockWithPin(pin);
    if (!ok) {
      setError("Incorrect PIN. Please try again.");
      setPin("");
    }
  };

  return (
    <div className="fixed inset-0 z-[100] hk-mesh-bg bg-[var(--bg-canvas)] flex items-center justify-center p-4">
      <div className="hk-card w-full max-w-sm p-8 text-center space-y-6">
        <div className="flex justify-center">
          <LogoMark size={52} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">HisaabKitab Locked</h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Hi {state.profile?.name}, enter your PIN to unlock your finances.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, ""));
                setError("");
              }}
              placeholder="Enter PIN"
              autoFocus
              className="hk-input pl-10 text-center tracking-[0.4em] font-bold text-lg"
            />
          </div>
          {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
          <button type="submit" className="hk-btn-primary w-full py-2.5">
            Unlock Vault
          </button>
        </form>

        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-xs">
          <button
            type="button"
            onClick={unlockWithBiometric}
            className="inline-flex items-center gap-1.5 font-medium text-[var(--accent)] hover:underline cursor-pointer"
          >
            <Fingerprint className="h-4 w-4" /> Use Biometrics
          </button>
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1.5 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
