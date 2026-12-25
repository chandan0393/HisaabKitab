"use client";

import React, { useEffect, useState } from "react";
import { Share, PlusSquare, X, Smartphone } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

const DISMISS_KEY = "finora_ios_banner_dismissed_v1";

export function IosInstallBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") return;
      const ua = window.navigator.userAgent || "";
      const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Boolean((window.navigator as any).standalone);
      if (isIOS && !isStandalone) setVisible(true);
    } catch {
      // ignore
    }
  }, []);

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="fixed bottom-20 left-3 right-3 z-40 lg:hidden rounded-2xl border border-[var(--accent)]/35 bg-[var(--bg-surface-elevated)]/95 backdrop-blur-xl p-3.5 shadow-[var(--shadow-pop)]"
        >
          <div className="flex items-start gap-3">
            <img
              src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/apple-touch-icon.png`}
              alt="Finora iOS Icon"
              className="h-11 w-11 rounded-xl shrink-0 shadow-sm"
            />
            <div className="min-w-0 flex-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-[var(--text-primary)] flex items-center gap-1">
                  <Smartphone className="h-3.5 w-3.5 text-[var(--accent)]" /> Install Finora on iPhone
                </p>
                <button
                  type="button"
                  onClick={dismiss}
                  aria-label="Dismiss iOS install banner"
                  className="p-0.5 text-[var(--text-muted)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-[var(--text-secondary)] leading-relaxed">
                In Safari, tap <Share className="inline h-3.5 w-3.5 mx-0.5 text-sky-400" />{" "}
                <strong>Share</strong>, then{" "}
                <PlusSquare className="inline h-3.5 w-3.5 mx-0.5 text-emerald-400" />{" "}
                <strong>Add to Home Screen</strong> for a full-screen iPhone app.
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
