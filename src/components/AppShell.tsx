"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Landmark,
  PieChart,
  Target,
  CreditCard,
  TrendingUp,
  BarChart3,
  Bot,
  Bell,
  Settings,
  Search,
  Plus,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  MoreHorizontal,
  X,
  Lock,
} from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { LogoMark, SampleDataBanner, ToastContainer } from "@/components/ui/Primitives";
import { DetectedTransactionModal } from "@/components/modals/DetectedTransactionModal";
import { AddTransactionModal } from "@/components/modals/AddTransactionModal";
import { CommandPalette } from "@/components/modals/CommandPalette";
import { IosInstallBanner } from "@/components/ui/IosInstallBanner";
import { DashboardView } from "@/components/views/DashboardView";
import { TransactionsView } from "@/components/views/TransactionsView";
import { AccountsView } from "@/components/views/AccountsView";
import { BudgetsView } from "@/components/views/BudgetsView";
import { GoalsView } from "@/components/views/GoalsView";
import { LoansView } from "@/components/views/LoansView";
import { InvestmentsView } from "@/components/views/InvestmentsView";
import { AnalyticsView } from "@/components/views/AnalyticsView";
import { AssistantView } from "@/components/views/AssistantView";
import { NotificationsView } from "@/components/views/NotificationsView";
import { SettingsView } from "@/components/views/SettingsView";
import type { NavTab } from "@/types/finance";

const NAV_ITEMS: { id: NavTab; label: string; short: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "dashboard", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { id: "transactions", label: "Transactions", short: "Activity", icon: ArrowLeftRight },
  { id: "accounts", label: "Accounts", short: "Accounts", icon: Landmark },
  { id: "budgets", label: "Budgets", short: "Budgets", icon: PieChart },
  { id: "goals", label: "Savings Goals", short: "Goals", icon: Target },
  { id: "loans", label: "EMI & Loans", short: "EMIs", icon: CreditCard },
  { id: "investments", label: "Investments", short: "Invest", icon: TrendingUp },
  { id: "analytics", label: "Analytics", short: "Analytics", icon: BarChart3 },
  { id: "ai", label: "AI Assistant", short: "Assistant", icon: Bot },
  { id: "notifications", label: "Notifications", short: "Alerts", icon: Bell },
  { id: "settings", label: "Settings", short: "Settings", icon: Settings },
];

export function AppShell() {
  const {
    state,
    activeTab,
    setActiveTab,
    updateSettings,
    addTxModalOpen,
    setAddTxModalOpen,
    setCommandPaletteOpen,
    clearSampleData,
    toasts,
    dismissToast,
    lockSessionNow,
  } = useFinance();

  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const collapsed = state.settings.sidebarCollapsed;
  const unreadCount = state.notifications.filter((n) => !n.read).length;
  const pendingCount = state.transactions.filter((t) => t.status === "pending_categorization").length;

  const toggleTheme = () => {
    updateSettings({ theme: state.settings.theme === "dark" ? "light" : "dark" });
  };

  const renderView = () => {
    switch (activeTab) {
      case "dashboard": return <DashboardView />;
      case "transactions": return <TransactionsView />;
      case "accounts": return <AccountsView />;
      case "budgets": return <BudgetsView />;
      case "goals": return <GoalsView />;
      case "loans": return <LoansView />;
      case "investments": return <InvestmentsView />;
      case "analytics": return <AnalyticsView />;
      case "ai": return <AssistantView />;
      case "notifications": return <NotificationsView />;
      case "settings": return <SettingsView />;
      default: return <DashboardView />;
    }
  };

  // Requested 5-tab mobile bottom nav: Dashboard, Transactions, Analytics, Goals, More
  const mobilePrimary: NavTab[] = ["dashboard", "transactions", "analytics", "goals"];

  return (
    <div className="min-h-dvh flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Minimal Editorial Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] duration-200 ease-out sticky top-0 h-dvh z-30 ${
          collapsed ? "w-[74px]" : "w-[238px]"
        }`}
      >
        <div className={`flex items-center h-16 px-4 border-b border-[var(--border-subtle)] ${collapsed ? "justify-center" : "justify-between"}`}>
          <button
            type="button"
            onClick={() => setActiveTab("dashboard")}
            className="flex items-center gap-2.5 overflow-hidden cursor-pointer"
          >
            <LogoMark size={30} />
            {!collapsed && (
              <span className="text-[15px] font-extrabold tracking-[-0.02em] text-[var(--text-primary)]">
                Finora
              </span>
            )}
          </button>
          {!collapsed && (
            <button
              type="button"
              onClick={() => updateSettings({ sidebarCollapsed: true })}
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            const badge =
              item.id === "notifications" && unreadCount > 0
                ? unreadCount
                : item.id === "transactions" && pendingCount > 0
                ? pendingCount
                : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={collapsed ? item.label : undefined}
                className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                  collapsed ? "justify-center" : ""
                } ${
                  active
                    ? "text-[var(--accent-text)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]/60"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="finora-sidebar-pill"
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-xl bg-[var(--accent-soft)]"
                  />
                )}
                <item.icon className="relative z-10 h-[17px] w-[17px] shrink-0" />
                {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
                {badge > 0 && !collapsed && (
                  <span
                    className={`relative z-10 ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      item.id === "transactions"
                        ? "bg-[var(--warning-soft)] text-[var(--warning)]"
                        : "bg-[var(--accent)] text-white"
                    }`}
                  >
                    {badge}
                  </span>
                )}
                {badge > 0 && collapsed && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--accent)]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border-subtle)] space-y-2">
          {collapsed && (
            <button
              type="button"
              onClick={() => updateSettings({ sidebarCollapsed: false })}
              aria-label="Expand sidebar"
              className="flex w-full items-center justify-center rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`flex w-full items-center gap-2.5 rounded-xl p-2 hover:bg-[var(--bg-muted)] transition cursor-pointer ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F2D22] text-[11px] font-bold text-[#F7F7F4]">
              {(state.profile?.name || "U")[0].toUpperCase()}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1 text-left">
                <p className="text-xs font-bold truncate text-[var(--text-primary)]">{state.profile?.name}</p>
                <p className="text-[10.5px] text-[var(--text-muted)] truncate">
                  {state.profile?.provider === "supabase" ? "Cloud Synced" : "Local Vault"}
                </p>
              </div>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Minimal Sticky Header */}
        <header className="sticky top-0 z-20 min-h-16 safe-pt hk-glass border-b border-[var(--border-subtle)] px-4 sm:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden">
              <LogoMark size={28} />
            </div>
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="hidden sm:flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] transition cursor-pointer w-64"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="flex-1 text-left">Search or jump to...</span>
              <kbd className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] font-semibold">⌘K</kbd>
            </button>
            <span className="sm:hidden text-[15px] font-extrabold tracking-tight text-[var(--text-primary)] truncate">
              Finora
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="sm:hidden rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] cursor-pointer"
              aria-label="Search"
            >
              <Search className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light and dark theme"
              className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] transition cursor-pointer"
            >
              {state.settings.theme === "dark" ? (
                <Sun className="h-[18px] w-[18px]" />
              ) : (
                <Moon className="h-[18px] w-[18px]" />
              )}
            </button>
            {state.settings.pinLockHash && (
              <button
                type="button"
                onClick={lockSessionNow}
                aria-label="Lock session"
                className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] transition cursor-pointer"
              >
                <Lock className="h-[18px] w-[18px]" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab("notifications")}
              aria-label="Notifications"
              className="relative rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] transition cursor-pointer"
            >
              <Bell className="h-[18px] w-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--bg-canvas)]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setAddTxModalOpen(true)}
              className="hk-btn-primary ml-1 py-2 px-3 sm:px-3.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add</span>
            </button>
          </div>
        </header>

        {/* Scrollable View Body */}
        <main className="flex-1 px-4 py-6 sm:px-7 sm:py-7 pb-24 lg:pb-10 max-w-[1320px] w-full mx-auto">
          {state.settings.sampleDataActive && (
            <SampleDataBanner onClear={clearSampleData} />
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {renderView()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Native-Style 5-Tab Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xl safe-pb px-2 pt-1.5">
        <div className="grid grid-cols-5 items-center">
          {mobilePrimary.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative flex flex-col items-center gap-0.5 py-1.5 text-[10px] font-semibold transition cursor-pointer ${
                  active ? "text-[var(--accent-text)]" : "text-[var(--text-muted)]"
                }`}
              >
                <span className={`rounded-full px-3 py-1 transition ${active ? "bg-[var(--accent-soft)]" : ""}`}>
                  <item.icon className="h-[18px] w-[18px]" />
                </span>
                <span>{item.short}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMoreOpen(true)}
            className={`flex flex-col items-center gap-0.5 py-1.5 text-[10px] font-semibold cursor-pointer ${
              !mobilePrimary.includes(activeTab) ? "text-[var(--accent-text)]" : "text-[var(--text-muted)]"
            }`}
          >
            <span className={`rounded-full px-3 py-1 ${!mobilePrimary.includes(activeTab) ? "bg-[var(--accent-soft)]" : ""}`}>
              <MoreHorizontal className="h-[18px] w-[18px]" />
            </span>
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Drawer */}
      <AnimatePresence>
        {mobileMoreOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex items-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMoreOpen(false)}
              className="absolute inset-0 bg-[#0d0f11]/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
              className="relative z-10 w-full rounded-t-3xl bg-[var(--bg-surface)] border-t border-[var(--border-strong)] p-5 safe-pb"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">More</h3>
                <button type="button" onClick={() => setMobileMoreOpen(false)} className="rounded-lg p-1.5 text-[var(--text-muted)]">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {NAV_ITEMS.filter((n) => !mobilePrimary.includes(n.id)).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMoreOpen(false);
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3.5 text-xs font-semibold cursor-pointer ${
                      activeTab === item.id
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <item.icon className="h-5 w-5" />
                    <span>{item.short}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Global Interactive Overlays */}
      <DetectedTransactionModal />
      <AddTransactionModal open={addTxModalOpen} onClose={() => setAddTxModalOpen(false)} />
      <CommandPalette />
      <IosInstallBanner />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
