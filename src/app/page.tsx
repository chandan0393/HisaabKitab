"use client";

import React from "react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { PinLockScreen } from "@/components/auth/PinLockScreen";
import { AppShell } from "@/components/AppShell";
import { LogoMark } from "@/components/ui/Primitives";

export default function HomePage() {
  const { ready, state, sessionLocked } = useFinance();

  if (!ready) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 hk-mesh-bg bg-[var(--bg-canvas)]">
        <LogoMark size={52} />
        <p className="text-sm font-semibold text-[var(--text-muted)] animate-pulse">
          Loading HisaabKitab...
        </p>
      </div>
    );
  }

  if (!state.profile) {
    return <AuthScreen />;
  }

  if (sessionLocked) {
    return <PinLockScreen />;
  }

  return <AppShell />;
}
