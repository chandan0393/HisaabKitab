"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  currentMonthKey,
  formatCurrency,
  generatePairingToken,
  makeId,
  monthKeyFromIso,
  sha256Hex,
} from "@/lib/format";
import { computeMonthlyCategorySpend } from "@/lib/analytics";
import { generateSampleDataset } from "@/lib/sample-data";
import {
  computeDedupeHash,
  findDuplicateTransaction,
  parseTransactionText,
} from "@/lib/transaction-parser";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  Account,
  AppNotification,
  AppState,
  Budget,
  ChatMessage,
  DashboardWidgetId,
  ExpenseCategory,
  IncomeSource,
  Investment,
  Loan,
  NavTab,
  NotificationPreferences,
  PairedDevice,
  PaymentMethod,
  SavingsGoal,
  Transaction,
  UserProfile,
  UserSettings,
} from "@/types/finance";

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetId[] = [
  "pending_detected",
  "kpis",
  "health_score",
  "cashflow_chart",
  "category_chart",
  "budgets_preview",
  "upcoming_emis",
  "goals_preview",
  "recent_transactions",
];

const DEFAULT_SETTINGS: UserSettings = {
  currency: "INR",
  theme: "light",
  accentColor: "emerald",
  sessionTimeoutMinutes: 30,
  pinLockHash: null,
  biometricEnabled: false,
  notifications: {
    newTransaction: true,
    uncategorized: true,
    upcomingEmi: true,
    budgetAlerts: true,
    savingsMilestone: true,
    recurringReminder: true,
    salaryCredited: true,
    unusualSpending: true,
    monthlySummary: true,
  },
  dashboardWidgets: DEFAULT_DASHBOARD_WIDGETS,
  sidebarCollapsed: false,
  hasCompletedOnboarding: false,
  sampleDataActive: false,
};

const EMPTY_STATE: AppState = {
  profile: null,
  accounts: [],
  transactions: [],
  budgets: [],
  goals: [],
  loans: [],
  investments: [],
  notifications: [],
  pairedDevices: [],
  settings: DEFAULT_SETTINGS,
  firedBudgetAlerts: [],
};

const STORAGE_KEY_PREFIX = "finora_state_v1_";
const ACTIVE_USER_KEY = "finora_active_user_v1";
const LOCAL_USERS_KEY = "finora_local_users_v1";
const REMEMBERED_EMAIL_KEY = "finora_remembered_email_v1";

// Legacy keys before the HisaabKitab -> Finora rename (migrated seamlessly)
const LEGACY_PREFIX = "hisaab" + "kitab_";

function migrateLegacyStorageKeys() {
  if (typeof window === "undefined") return;
  try {
    const legacyUsersKey = `${LEGACY_PREFIX}local_users_v1`;
    const legacyActiveKey = `${LEGACY_PREFIX}active_user_v1`;
    const legacyStatePrefix = `${LEGACY_PREFIX}state_v1_`;

    if (!localStorage.getItem(LOCAL_USERS_KEY) && localStorage.getItem(legacyUsersKey)) {
      localStorage.setItem(LOCAL_USERS_KEY, localStorage.getItem(legacyUsersKey)!);
    }
    if (!localStorage.getItem(ACTIVE_USER_KEY) && localStorage.getItem(legacyActiveKey)) {
      localStorage.setItem(ACTIVE_USER_KEY, localStorage.getItem(legacyActiveKey)!);
    }
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(legacyStatePrefix)) {
        const nextKey = STORAGE_KEY_PREFIX + k.slice(legacyStatePrefix.length);
        if (!localStorage.getItem(nextKey)) {
          const val = localStorage.getItem(k);
          if (val) localStorage.setItem(nextKey, val);
        }
      }
    }
  } catch {
    // ignore storage access issues
  }
}

interface LocalUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface ToastItem {
  id: string;
  title: string;
  message?: string;
  tone: "info" | "success" | "warning" | "danger";
}

interface FinanceContextValue {
  ready: boolean;
  supabaseEnabled: boolean;
  state: AppState;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  sessionLocked: boolean;
  unlockWithPin: (pin: string) => Promise<boolean>;
  unlockWithBiometric: () => Promise<boolean>;
  lockSessionNow: () => void;

  // Auth
  hasSavedLocalAccounts: boolean;
  rememberedEmail: string;
  signInLocal: (email: string, password: string, remember?: boolean) => Promise<{ ok: boolean; error?: string }>;
  signUpLocal: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signInSupabase: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUpSupabase: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;

  // Instant detected transaction popup
  detectedQueueTx: Transaction | null;
  dismissDetectedPopup: () => void;
  openCategorizeModal: (tx: Transaction) => void;

  // Global quick modals
  addTxModalOpen: boolean;
  setAddTxModalOpen: (open: boolean) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;

  // Toasts
  toasts: ToastItem[];
  pushToast: (title: string, message?: string, tone?: ToastItem["tone"]) => void;
  dismissToast: (id: string) => void;

  // Sample data & reset
  loadSampleData: () => void;
  clearSampleData: () => void;
  resetAllData: () => void;
  restoreFullState: (incoming: Partial<AppState>) => void;

  // CRUD: Accounts
  addAccount: (acc: Omit<Account, "id" | "createdAt" | "updatedAt">) => Account;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  deleteAccount: (id: string) => void;
  reconcileAccount: (id: string, statementBalance: number, createAdjustment: boolean) => void;

  // CRUD: Transactions
  addTransaction: (
    tx: Omit<Transaction, "id" | "createdAt" | "updatedAt" | "dedupeHash">,
    options?: { skipBalanceUpdate?: boolean; openPopup?: boolean }
  ) => { transaction: Transaction; duplicateOf?: Transaction };
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  importTransactions: (items: Transaction[]) => { added: number; duplicates: number };
  categorizeTransaction: (
    id: string,
    payload: {
      category: ExpenseCategory | IncomeSource;
      notes?: string;
      tags?: string[];
      accountId?: string | null;
      isReimbursable?: boolean;
      merchant?: string;
    }
  ) => void;
  ingestRawNotification: (
    rawText: string,
    options?: { sourceApp?: string; platform?: "android" | "ios" | "web" }
  ) => { ok: boolean; skipped?: boolean; duplicate?: boolean; message: string; tx?: Transaction };

  // CRUD: Budgets
  upsertBudget: (category: ExpenseCategory, monthlyLimit: number, month?: string) => void;
  deleteBudget: (id: string) => void;

  // CRUD: Goals
  addGoal: (g: Omit<SavingsGoal, "id" | "createdAt" | "updatedAt" | "milestonesCelebrated" | "contributions">) => void;
  updateGoal: (id: string, patch: Partial<SavingsGoal>) => void;
  deleteGoal: (id: string) => void;
  contributeToGoal: (id: string, amount: number, note?: string, accountId?: string | null) => void;

  // CRUD: Loans
  addLoan: (l: Omit<Loan, "id" | "createdAt" | "updatedAt">) => void;
  updateLoan: (id: string, patch: Partial<Loan>) => void;
  deleteLoan: (id: string) => void;
  recordLoanPayment: (id: string, customAmount?: number) => void;

  // CRUD: Investments
  addInvestment: (inv: Omit<Investment, "id" | "createdAt" | "updatedAt">) => void;
  updateInvestment: (id: string, patch: Partial<Investment>) => void;
  deleteInvestment: (id: string) => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  addNotification: (n: Omit<AppNotification, "id" | "createdAt" | "read">) => void;

  // Devices
  createPairedDevice: (name: string, platform: "android" | "ios" | "web") => Promise<{ device: PairedDevice; rawToken: string }>;
  revokePairedDevice: (id: string) => void;

  // Settings
  updateSettings: (patch: Partial<UserSettings>) => void;
  updateNotificationPrefs: (patch: Partial<NotificationPreferences>) => void;
  setPinLock: (pin: string | null) => Promise<void>;

  // AI chat history (kept in session)
  chatMessages: ChatMessage[];
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function loadLocalUsers(): LocalUserRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? (JSON.parse(raw) as LocalUserRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalUsers(users: LocalUserRecord[]) {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const supabaseEnabled = useMemo(() => isSupabaseConfigured(), []);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<AppState>(EMPTY_STATE);
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [detectedQueueTx, setDetectedQueueTx] = useState<Transaction | null>(null);
  const [addTxModalOpen, setAddTxModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [sessionLocked, setSessionLocked] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [hasSavedLocalAccounts, setHasSavedLocalAccounts] = useState(false);
  const [rememberedEmail, setRememberedEmail] = useState("");
  const stateRef = useRef(state);
  stateRef.current = state;

  const pushToast = useCallback(
    (title: string, message?: string, tone: ToastItem["tone"] = "info") => {
      const id = makeId("tst");
      setToasts((prev) => [...prev.slice(-3), { id, title, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadUserState = useCallback((profile: UserProfile): AppState => {
    try {
      const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${profile.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppState>;
        return {
          ...EMPTY_STATE,
          ...parsed,
          profile,
          settings: {
            ...DEFAULT_SETTINGS,
            ...(parsed.settings || {}),
            notifications: {
              ...DEFAULT_SETTINGS.notifications,
              ...(parsed.settings?.notifications || {}),
            },
          },
        };
      }
    } catch {
      // fall through to fresh state
    }
    return { ...EMPTY_STATE, profile };
  }, []);

  // Register PWA Service Worker
  useEffect(() => {
    const bp = process.env.NEXT_PUBLIC_BASE_PATH || "";
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register(`${bp}/sw.js`).catch(() => {});
    }
  }, []);

  // Hydrate initial session (Supabase or Local)
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      // Seamlessly migrate any pre-rename accounts & sessions
      migrateLegacyStorageKeys();

      // Handle URL tab shortcut
      try {
        const params = new URLSearchParams(window.location.search);
        const tabParam = params.get("tab") as NavTab | null;
        if (tabParam) setActiveTab(tabParam);
        if (params.get("action") === "add") setAddTxModalOpen(true);
      } catch {
        // ignore
      }

      if (supabaseEnabled) {
        const sb = createSupabaseBrowserClient();
        if (sb) {
          const { data } = await sb.auth.getUser();
          if (data.user && mounted) {
            const prof: UserProfile = {
              id: data.user.id,
              name:
                (data.user.user_metadata?.full_name as string) ||
                data.user.email?.split("@")[0] ||
                "User",
              email: data.user.email || "",
              provider: "supabase",
              createdAt: data.user.created_at,
            };
            const loaded = loadUserState(prof);
            setState(loaded);
            if (loaded.settings.pinLockHash) setSessionLocked(true);
            setReady(true);
            return;
          }
        }
      }

      // Local mode auto-resume (stays logged in across browser restarts until explicit Sign Out)
      try {
        const users = loadLocalUsers();
        if (mounted) {
          setHasSavedLocalAccounts(users.length > 0);
          setRememberedEmail(localStorage.getItem(REMEMBERED_EMAIL_KEY) || users[users.length - 1]?.email || "");
        }
        const activeId = localStorage.getItem(ACTIVE_USER_KEY);
        if (activeId) {
          const user = users.find((u) => u.id === activeId);
          if (user && mounted) {
            const prof: UserProfile = {
              id: user.id,
              name: user.name,
              email: user.email,
              provider: "local",
              createdAt: user.createdAt,
            };
            const loaded = loadUserState(prof);
            setState(loaded);
            if (loaded.settings.pinLockHash) setSessionLocked(true);
          }
        }
      } catch {
        // ignore
      }
      if (mounted) setReady(true);
    };
    init();
    return () => {
      mounted = false;
    };
  }, [supabaseEnabled, loadUserState]);

  // Persist user state on every change
  useEffect(() => {
    if (!ready || !state.profile) return;
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${state.profile.id}`, JSON.stringify(state));
    } catch {
      // storage full fallback
    }
  }, [ready, state]);

  // Apply theme & accent attributes to <html>
  useEffect(() => {
    const root = document.documentElement;
    const theme = state.settings.theme;
    const resolveDark = () => {
      if (theme === "dark") return true;
      if (theme === "light") return false;
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    };
    const apply = () => {
      const dark = resolveDark();
      root.classList.toggle("dark", dark);
      root.style.colorScheme = dark ? "dark" : "light";
      root.dataset.accent = state.settings.accentColor;
    };
    apply();
    if (theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [state.settings.theme, state.settings.accentColor]);

  // Keyboard shortcuts (Ctrl+K / Cmd+K for command palette)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Auto session timeout
  useEffect(() => {
    if (!state.profile || state.settings.sessionTimeoutMinutes <= 0) return;
    let timer: ReturnType<typeof setTimeout>;
    const ms = state.settings.sessionTimeoutMinutes * 60 * 1000;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (stateRef.current.settings.pinLockHash) {
          setSessionLocked(true);
          pushToast("Session locked", "Locked automatically due to inactivity.", "info");
        }
      }, ms);
    };
    const events = ["mousedown", "keydown", "touchstart", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [state.profile, state.settings.sessionTimeoutMinutes, pushToast]);

  // Helper to show optional browser Notification if permitted
  const maybeSendBrowserNotification = useCallback((title: string, body: string) => {
    const bp = process.env.NEXT_PUBLIC_BASE_PATH || "";
    try {
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        navigator.serviceWorker?.ready
          .then((reg) => {
            reg.showNotification(title, { body, icon: `${bp}/icon.svg`, badge: `${bp}/icon.svg` });
          })
          .catch(() => {
            new Notification(title, { body, icon: `${bp}/icon.svg` });
          });
      }
    } catch {
      // ignore
    }
  }, []);

  // Auth implementations
  const signUpLocal = useCallback(
    async (name: string, email: string, password: string) => {
      const normalized = email.trim().toLowerCase();
      if (!name.trim() || !normalized.includes("@") || password.length < 6) {
        return { ok: false, error: "Enter a valid name, email, and password (6+ characters)." };
      }
      const users = loadLocalUsers();
      if (users.some((u) => u.email === normalized)) {
        return { ok: false, error: "An account with this email already exists. Switch to Sign In." };
      }
      const user: LocalUserRecord = {
        id: makeId("usr"),
        name: name.trim(),
        email: normalized,
        passwordHash: await sha256Hex(`${normalized}:${password}`),
        createdAt: new Date().toISOString(),
      };
      saveLocalUsers([...users, user]);
      localStorage.setItem(ACTIVE_USER_KEY, user.id);
      localStorage.setItem(REMEMBERED_EMAIL_KEY, normalized);
      setHasSavedLocalAccounts(true);
      setRememberedEmail(normalized);
      const prof: UserProfile = {
        id: user.id,
        name: user.name,
        email: user.email,
        provider: "local",
        createdAt: user.createdAt,
      };
      setState({ ...EMPTY_STATE, profile: prof });
      setActiveTab("dashboard");
      return { ok: true };
    },
    []
  );

  const signInLocal = useCallback(
    async (email: string, password: string, remember = true) => {
      const normalized = email.trim().toLowerCase();
      const users = loadLocalUsers();
      const found = users.find((u) => u.email === normalized);
      if (!found) return { ok: false, error: "No saved account found for that email on this device/browser." };
      const hash = await sha256Hex(`${normalized}:${password}`);
      if (found.passwordHash !== hash) return { ok: false, error: "Incorrect password." };
      if (remember) {
        localStorage.setItem(ACTIVE_USER_KEY, found.id);
      } else {
        localStorage.removeItem(ACTIVE_USER_KEY);
      }
      localStorage.setItem(REMEMBERED_EMAIL_KEY, normalized);
      setRememberedEmail(normalized);
      const prof: UserProfile = {
        id: found.id,
        name: found.name,
        email: found.email,
        provider: "local",
        createdAt: found.createdAt,
      };
      const loaded = loadUserState(prof);
      setState(loaded);
      setActiveTab("dashboard");
      return { ok: true };
    },
    [loadUserState]
  );

  const signInSupabase = useCallback(
    async (email: string, password: string) => {
      const sb = createSupabaseBrowserClient();
      if (!sb) return { ok: false, error: "Supabase is not configured." };
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error || !data.user) return { ok: false, error: error?.message || "Sign-in failed." };
      const prof: UserProfile = {
        id: data.user.id,
        name: (data.user.user_metadata?.full_name as string) || data.user.email?.split("@")[0] || "User",
        email: data.user.email || "",
        provider: "supabase",
        createdAt: data.user.created_at,
      };
      setState(loadUserState(prof));
      setActiveTab("dashboard");
      return { ok: true };
    },
    [loadUserState]
  );

  const signUpSupabase = useCallback(async (name: string, email: string, password: string) => {
    const sb = createSupabaseBrowserClient();
    if (!sb) return { ok: false, error: "Supabase is not configured." };
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { full_name: name } },
    });
    if (error) return { ok: false, error: error.message };
    if (data.user && data.session) {
      const prof: UserProfile = {
        id: data.user.id,
        name: name || data.user.email?.split("@")[0] || "User",
        email: data.user.email || "",
        provider: "supabase",
        createdAt: data.user.created_at,
      };
      setState({ ...EMPTY_STATE, profile: prof });
      return { ok: true };
    }
    return { ok: true, error: "Check your email to confirm your account before signing in." };
  }, []);

  const signOut = useCallback(async () => {
    if (supabaseEnabled) {
      const sb = createSupabaseBrowserClient();
      await sb?.auth.signOut().catch(() => {});
    }
    localStorage.removeItem(ACTIVE_USER_KEY);
    setState(EMPTY_STATE);
    setDetectedQueueTx(null);
    setSessionLocked(false);
    setChatMessages([]);
  }, [supabaseEnabled]);

  // PIN / Biometric lock
  const setPinLock = useCallback(async (pin: string | null) => {
    const hash = pin ? await sha256Hex(`hk_pin_${pin}`) : null;
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, pinLockHash: hash },
    }));
    pushToast(pin ? "App PIN lock enabled" : "App PIN lock disabled", undefined, "success");
  }, [pushToast]);

  const unlockWithPin = useCallback(async (pin: string) => {
    const hash = await sha256Hex(`hk_pin_${pin}`);
    if (hash === stateRef.current.settings.pinLockHash) {
      setSessionLocked(false);
      return true;
    }
    return false;
  }, []);

  const unlockWithBiometric = useCallback(async () => {
    try {
      if (typeof window !== "undefined" && window.PublicKeyCredential) {
        const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
        if (available) {
          setSessionLocked(false);
          pushToast("Unlocked", "Platform verifier ready.", "success");
          return true;
        }
      }
    } catch {
      // fallback
    }
    pushToast("Biometric unavailable", "Use your 4-digit PIN instead.", "warning");
    return false;
  }, [pushToast]);

  const lockSessionNow = useCallback(() => {
    if (stateRef.current.settings.pinLockHash) {
      setSessionLocked(true);
    } else {
      pushToast("Set a PIN first", "Enable PIN Lock in Settings > Security.", "warning");
    }
  }, [pushToast]);

  // Notification helper
  const addNotification = useCallback((n: Omit<AppNotification, "id" | "createdAt" | "read">) => {
    const notif: AppNotification = {
      ...n,
      id: makeId("nt"),
      read: false,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      notifications: [notif, ...prev.notifications].slice(0, 150),
    }));
  }, []);

  // Budget threshold checker (50%, 75%, 90%, 100%)
  const checkBudgetThresholds = useCallback(
    (nextTransactions: Transaction[], targetMonth?: string) => {
      const cur = stateRef.current;
      if (!cur.settings.notifications.budgetAlerts) return;
      const mk = targetMonth || currentMonthKey();
      const catSpend = computeMonthlyCategorySpend(nextTransactions, mk);
      const newAlerts: AppNotification[] = [];
      const newFiredKeys: string[] = [];

      for (const b of cur.budgets.filter((x) => x.month === mk)) {
        const spent = catSpend[b.category] || 0;
        const pct = (spent / b.monthlyLimit) * 100;
        for (const threshold of [100, 90, 75, 50]) {
          const key = `${mk}:${b.category}:${threshold}`;
          if (pct >= threshold && !cur.firedBudgetAlerts.includes(key)) {
            newFiredKeys.push(key);
            newAlerts.push({
              id: makeId("nt"),
              type: "budget_alert",
              title:
                threshold >= 100
                  ? `${b.category} budget exceeded!`
                  : `${b.category} reached ${threshold}% of budget`,
              message: `Spent ${formatCurrency(spent, cur.settings.currency)} of ${formatCurrency(b.monthlyLimit, cur.settings.currency)}.`,
              read: false,
              severity: threshold >= 90 ? "danger" : threshold >= 75 ? "warning" : "info",
              createdAt: new Date().toISOString(),
            });
            break; // Fire highest reached threshold cleanly
          }
        }
      }

      if (newAlerts.length > 0) {
        setState((prev) => ({
          ...prev,
          firedBudgetAlerts: [...prev.firedBudgetAlerts, ...newFiredKeys],
          notifications: [...newAlerts, ...prev.notifications].slice(0, 150),
        }));
        pushToast(newAlerts[0].title, newAlerts[0].message, newAlerts[0].severity);
        maybeSendBrowserNotification(newAlerts[0].title, newAlerts[0].message);
      }
    },
    [pushToast, maybeSendBrowserNotification]
  );

  // Sample data controls
  const loadSampleData = useCallback(() => {
    const sample = generateSampleDataset();
    setState((prev) => ({
      ...prev,
      accounts: [...prev.accounts.filter((a) => !a.isSample), ...sample.accounts],
      transactions: [...prev.transactions.filter((t) => !t.isSample), ...sample.transactions],
      budgets: [...prev.budgets.filter((b) => !b.isSample), ...sample.budgets],
      goals: [...prev.goals.filter((g) => !g.isSample), ...sample.goals],
      loans: [...prev.loans.filter((l) => !l.isSample), ...sample.loans],
      investments: [...prev.investments.filter((i) => !i.isSample), ...sample.investments],
      notifications: [...sample.notifications, ...prev.notifications].slice(0, 150),
      settings: {
        ...prev.settings,
        hasCompletedOnboarding: true,
        sampleDataActive: true,
      },
    }));
    pushToast(
      "Sample data loaded",
      "Clearly labeled as sample data. You can clear it anytime in one click.",
      "info"
    );
  }, [pushToast]);

  const clearSampleData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((a) => !a.isSample),
      transactions: prev.transactions.filter((t) => !t.isSample),
      budgets: prev.budgets.filter((b) => !b.isSample),
      goals: prev.goals.filter((g) => !g.isSample),
      loans: prev.loans.filter((l) => !l.isSample),
      investments: prev.investments.filter((i) => !i.isSample),
      notifications: prev.notifications.filter((n) => !n.title.includes("(Sample)")),
      settings: { ...prev.settings, sampleDataActive: false },
    }));
    setDetectedQueueTx((tx) => (tx?.isSample ? null : tx));
    pushToast("Sample data cleared", "Your workspace now contains only your real records.", "success");
  }, [pushToast]);

  const resetAllData = useCallback(() => {
    setState((prev) => ({
      ...EMPTY_STATE,
      profile: prev.profile,
      settings: { ...DEFAULT_SETTINGS, theme: prev.settings.theme, hasCompletedOnboarding: true },
    }));
    setDetectedQueueTx(null);
    pushToast("Workspace cleared", "All financial records were removed.", "warning");
  }, [pushToast]);

  const restoreFullState = useCallback(
    (incoming: Partial<AppState>) => {
      setState((prev) => ({
        ...prev,
        accounts: incoming.accounts ?? prev.accounts,
        transactions: incoming.transactions ?? prev.transactions,
        budgets: incoming.budgets ?? prev.budgets,
        goals: incoming.goals ?? prev.goals,
        loans: incoming.loans ?? prev.loans,
        investments: incoming.investments ?? prev.investments,
        notifications: incoming.notifications ?? prev.notifications,
        settings: incoming.settings
          ? { ...prev.settings, ...incoming.settings, hasCompletedOnboarding: true }
          : prev.settings,
      }));
      pushToast("Backup restored", "Your encrypted backup has been restored successfully.", "success");
    },
    [pushToast]
  );

  // Accounts CRUD
  const addAccount = useCallback(
    (acc: Omit<Account, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      const created: Account = { ...acc, id: makeId("acc"), createdAt: now, updatedAt: now };
      setState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, created],
        settings: { ...prev.settings, hasCompletedOnboarding: true },
      }));
      pushToast("Account added", `${created.name} is ready.`, "success");
      return created;
    },
    [pushToast]
  );

  const updateAccount = useCallback((id: string, patch: Partial<Account>) => {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === id ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a
      ),
    }));
  }, []);

  const deleteAccount = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== id),
        transactions: prev.transactions.map((t) => (t.accountId === id ? { ...t, accountId: null } : t)),
      }));
      pushToast("Account deleted", undefined, "info");
    },
    [pushToast]
  );

  const reconcileAccount = useCallback(
    (id: string, statementBalance: number, createAdjustment: boolean) => {
      const acc = stateRef.current.accounts.find((a) => a.id === id);
      if (!acc) return;
      const diff = statementBalance - acc.currentBalance;
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === id ? { ...a, currentBalance: statementBalance, lastReconciledAt: now, updatedAt: now } : a
        ),
        transactions:
          createAdjustment && Math.abs(diff) > 0.01
            ? [
                {
                  id: makeId("tx"),
                  accountId: id,
                  type: diff > 0 ? "income" : "expense",
                  amount: Math.abs(diff),
                  category: diff > 0 ? "Other Income" : "Other",
                  merchant: "Balance Reconciliation",
                  description: `Statement reconciliation adjustment for ${acc.name}`,
                  paymentMethod: "Other",
                  tags: ["reconciliation"],
                  date: now,
                  source: "manual",
                  status: "confirmed",
                  isReimbursable: false,
                  reimbursed: false,
                  isRecurring: false,
                  dedupeHash: computeDedupeHash(Math.abs(diff), diff > 0 ? "income" : "expense", "reconciliation", now),
                  createdAt: now,
                  updatedAt: now,
                },
                ...prev.transactions,
              ]
            : prev.transactions,
      }));
      pushToast(
        "Account reconciled",
        `${acc.name} updated to ${formatCurrency(statementBalance, stateRef.current.settings.currency)}.`,
        "success"
      );
    },
    [pushToast]
  );

  // Transactions CRUD
  const addTransaction = useCallback(
    (
      txInput: Omit<Transaction, "id" | "createdAt" | "updatedAt" | "dedupeHash">,
      options?: { skipBalanceUpdate?: boolean; openPopup?: boolean }
    ) => {
      const now = new Date().toISOString();
      const dedupeHash = computeDedupeHash(
        txInput.amount,
        txInput.type,
        txInput.merchant,
        txInput.date,
        txInput.externalRef
      );
      const duplicateOf = findDuplicateTransaction(
        {
          amount: txInput.amount,
          type: txInput.type,
          merchant: txInput.merchant,
          date: txInput.date,
          externalRef: txInput.externalRef,
          dedupeHash,
        },
        stateRef.current.transactions
      );
      const created: Transaction = {
        ...txInput,
        id: makeId("tx"),
        dedupeHash,
        status: txInput.status || (duplicateOf ? "duplicate" : "confirmed"),
        createdAt: now,
        updatedAt: now,
      };

      const nextTxList = [created, ...stateRef.current.transactions];
      setState((prev) => {
        const nextAccounts =
          options?.skipBalanceUpdate || !created.accountId || created.status === "duplicate"
            ? prev.accounts
            : prev.accounts.map((a) => {
                if (a.id !== created.accountId) return a;
                const delta =
                  a.type === "credit_card"
                    ? created.type === "expense"
                      ? created.amount
                      : -created.amount
                    : created.type === "expense"
                    ? -created.amount
                    : created.type === "income"
                    ? created.amount
                    : 0;
                return { ...a, currentBalance: Math.round((a.currentBalance + delta) * 100) / 100, updatedAt: now };
              });

        const nextNotifs = [...prev.notifications];
        if (created.type === "income" && created.category === "Monthly Salary" && prev.settings.notifications.salaryCredited) {
          nextNotifs.unshift({
            id: makeId("nt"),
            type: "salary_credited",
            title: "Salary credited!",
            message: `${formatCurrency(created.amount, prev.settings.currency)} credited from ${created.merchant || "Employer"}.`,
            read: false,
            severity: "success",
            transactionId: created.id,
            createdAt: now,
          });
        }
        // Unusual spending detection
        if (
          created.type === "expense" &&
          created.status === "confirmed" &&
          prev.settings.notifications.unusualSpending &&
          !["Rent & Utilities", "EMI & Loans", "Investments"].includes(created.category)
        ) {
          const sameCat = prev.transactions.filter(
            (t) => t.type === "expense" && t.category === created.category && t.status === "confirmed"
          );
          const avg = sameCat.length >= 2 ? sameCat.reduce((s, t) => s + t.amount, 0) / sameCat.length : 0;
          if ((avg > 0 && created.amount > avg * 2.5 && created.amount >= 1500) || (avg === 0 && created.amount >= 15000)) {
            nextNotifs.unshift({
              id: makeId("nt"),
              type: "unusual_spending",
              title: "Unusual spending alert",
              message: `${formatCurrency(created.amount, prev.settings.currency)} at ${created.merchant || created.category} is higher than your usual ${created.category} spend.`,
              read: false,
              severity: "warning",
              transactionId: created.id,
              createdAt: now,
            });
          }
        }

        return {
          ...prev,
          accounts: nextAccounts,
          transactions: nextTxList,
          notifications: nextNotifs.slice(0, 150),
          settings: { ...prev.settings, hasCompletedOnboarding: true },
        };
      });

      if (options?.openPopup) setDetectedQueueTx(created);
      if (created.type === "expense" && created.status === "confirmed") {
        setTimeout(() => checkBudgetThresholds(nextTxList, monthKeyFromIso(created.date)), 50);
      }

      return { transaction: created, duplicateOf };
    },
    [checkBudgetThresholds]
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Transaction>) => {
      let updatedList: Transaction[] = [];
      setState((prev) => {
        updatedList = prev.transactions.map((t) =>
          t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t
        );
        return { ...prev, transactions: updatedList };
      });
      setTimeout(() => checkBudgetThresholds(updatedList), 50);
    },
    [checkBudgetThresholds]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      const target = stateRef.current.transactions.find((t) => t.id === id);
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
        accounts:
          target?.accountId && target.status !== "duplicate"
            ? prev.accounts.map((a) => {
                if (a.id !== target.accountId) return a;
                const reverse =
                  a.type === "credit_card"
                    ? target.type === "expense"
                      ? -target.amount
                      : target.amount
                    : target.type === "expense"
                    ? target.amount
                    : target.type === "income"
                    ? -target.amount
                    : 0;
                return { ...a, currentBalance: Math.round((a.currentBalance + reverse) * 100) / 100 };
              })
            : prev.accounts,
      }));
      setDetectedQueueTx((tx) => (tx?.id === id ? null : tx));
      pushToast("Transaction deleted", undefined, "info");
    },
    [pushToast]
  );

  const importTransactions = useCallback(
    (items: Transaction[]) => {
      let added = 0;
      let duplicates = 0;
      const toInsert: Transaction[] = [];
      const current = [...stateRef.current.transactions];

      for (const item of items) {
        const dup = findDuplicateTransaction(item, [...current, ...toInsert]);
        if (dup) {
          duplicates++;
          continue;
        }
        toInsert.push(item);
        added++;
      }

      if (toInsert.length > 0) {
        setState((prev) => ({
          ...prev,
          transactions: [...toInsert, ...prev.transactions],
          settings: { ...prev.settings, hasCompletedOnboarding: true },
        }));
      }
      pushToast(
        `Imported ${added} transaction${added === 1 ? "" : "s"}`,
        duplicates > 0 ? `Skipped ${duplicates} potential duplicate(s).` : undefined,
        added > 0 ? "success" : "warning"
      );
      return { added, duplicates };
    },
    [pushToast]
  );

  const categorizeTransaction = useCallback(
    (
      id: string,
      payload: {
        category: ExpenseCategory | IncomeSource;
        notes?: string;
        tags?: string[];
        accountId?: string | null;
        isReimbursable?: boolean;
        merchant?: string;
      }
    ) => {
      const target = stateRef.current.transactions.find((t) => t.id === id);
      const now = new Date().toISOString();
      let updatedList: Transaction[] = [];
      setState((prev) => {
        updatedList = prev.transactions.map((t) =>
          t.id === id
            ? {
                ...t,
                category: payload.category,
                merchant: payload.merchant?.trim() || t.merchant,
                notes: payload.notes ?? t.notes,
                tags: payload.tags ?? t.tags,
                accountId: payload.accountId !== undefined ? payload.accountId : t.accountId,
                isReimbursable: payload.isReimbursable ?? t.isReimbursable,
                status: "confirmed",
                updatedAt: now,
              }
            : t
        );

        // Update linked account balance if account was newly assigned during categorization
        let nextAccounts = prev.accounts;
        if (target && target.status === "pending_categorization" && !target.accountId && payload.accountId) {
          nextAccounts = prev.accounts.map((a) => {
            if (a.id !== payload.accountId) return a;
            const delta =
              a.type === "credit_card"
                ? target.type === "expense"
                  ? target.amount
                  : -target.amount
                : target.type === "expense"
                ? -target.amount
                : target.amount;
            return { ...a, currentBalance: Math.round((a.currentBalance + delta) * 100) / 100 };
          });
        }

        return {
          ...prev,
          accounts: nextAccounts,
          transactions: updatedList,
          notifications: prev.notifications.map((n) =>
            n.transactionId === id ? { ...n, read: true } : n
          ),
        };
      });

      const nextPending = updatedList.find((t) => t.id !== id && t.status === "pending_categorization");
      setDetectedQueueTx(nextPending || null);
      pushToast("Transaction categorized!", `Saved under ${payload.category}.`, "success");
      setTimeout(() => checkBudgetThresholds(updatedList), 60);
    },
    [pushToast, checkBudgetThresholds]
  );

  const ingestRawNotification = useCallback(
    (
      rawText: string,
      options?: { sourceApp?: string; platform?: "android" | "ios" | "web" }
    ) => {
      const draft = parseTransactionText(rawText, {
        sourceApp: options?.sourceApp,
        history: stateRef.current.transactions,
      });

      if (!draft) {
        return { ok: false, message: "Could not detect an amount in that message. Try including ₹ or Rs. followed by an amount." };
      }
      if (draft.skipped) {
        return { ok: true, skipped: true, message: draft.skipReason || "Ignored for privacy." };
      }

      const dup = findDuplicateTransaction(draft, stateRef.current.transactions);
      // Try matching an account by last 4 digits
      const matchedAcc = draft.accountLast4
        ? stateRef.current.accounts.find((a) => a.accountLast4 === draft.accountLast4)
        : undefined;

      const sourceMap = {
        android: "android_notification",
        ios: "ios_shortcut",
        web: "sms_parsed",
      } as const;

      const { transaction } = addTransaction(
        {
          accountId: matchedAcc?.id || null,
          type: draft.type,
          amount: draft.amount,
          category: "Uncategorized",
          suggestedCategory: draft.suggestedCategory,
          merchant: draft.merchant,
          description: `Detected via ${draft.paymentMethod}`,
          paymentMethod: draft.paymentMethod,
          tags: [],
          date: draft.date,
          source: sourceMap[options?.platform || "android"],
          status: dup ? "duplicate" : "pending_categorization",
          isReimbursable: false,
          reimbursed: false,
          isRecurring: false,
          externalRef: draft.externalRef,
          rawPreview: draft.rawPreview,
        },
        { skipBalanceUpdate: true, openPopup: !dup }
      );

      if (dup) {
        pushToast(
          "Duplicate detected!",
          `${formatCurrency(draft.amount, stateRef.current.settings.currency)} (${draft.merchant}) matches an existing transaction.`,
          "warning"
        );
        return {
          ok: true,
          duplicate: true,
          message: "Duplicate transaction detected and flagged.",
          tx: transaction,
        };
      }

      const title = "New transaction detected!";
      const body = `${formatCurrency(draft.amount, stateRef.current.settings.currency)} ${
        draft.type === "income" ? "received from" : "paid to"
      } ${draft.merchant} via ${draft.paymentMethod}`;

      if (stateRef.current.settings.notifications.newTransaction) {
        addNotification({
          type: "new_transaction",
          title,
          message: `${body}. Tap to categorize.`,
          severity: draft.type === "income" ? "success" : "warning",
          transactionId: transaction.id,
        });
        maybeSendBrowserNotification(title, body);
      }

      return { ok: true, message: "Transaction detected!", tx: transaction };
    },
    [addTransaction, addNotification, pushToast, maybeSendBrowserNotification]
  );

  // Budgets CRUD
  const upsertBudget = useCallback(
    (category: ExpenseCategory, monthlyLimit: number, month?: string) => {
      const mk = month || currentMonthKey();
      setState((prev) => {
        const idx = prev.budgets.findIndex((b) => b.category === category && b.month === mk);
        const next = [...prev.budgets];
        if (idx >= 0) {
          next[idx] = { ...next[idx], monthlyLimit };
        } else {
          next.push({
            id: makeId("bd"),
            category,
            monthlyLimit,
            month: mk,
            alertThresholds: [50, 75, 90, 100],
            createdAt: new Date().toISOString(),
          });
        }
        return { ...prev, budgets: next };
      });
      pushToast("Budget saved", `${category}: ${formatCurrency(monthlyLimit, stateRef.current.settings.currency)}/mo`, "success");
    },
    [pushToast]
  );

  const deleteBudget = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, budgets: prev.budgets.filter((b) => b.id !== id) }));
      pushToast("Budget removed", undefined, "info");
    },
    [pushToast]
  );

  // Goals CRUD
  const addGoal = useCallback(
    (g: Omit<SavingsGoal, "id" | "createdAt" | "updatedAt" | "milestonesCelebrated" | "contributions">) => {
      const now = new Date().toISOString();
      const created: SavingsGoal = {
        ...g,
        id: makeId("gl"),
        milestonesCelebrated: [],
        contributions: [],
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, goals: [...prev.goals, created] }));
      pushToast("Savings goal created", created.name, "success");
    },
    [pushToast]
  );

  const updateGoal = useCallback((id: string, patch: Partial<SavingsGoal>) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch, updatedAt: new Date().toISOString() } : g)),
    }));
  }, []);

  const deleteGoal = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
      pushToast("Goal deleted", undefined, "info");
    },
    [pushToast]
  );

  const contributeToGoal = useCallback(
    (id: string, amount: number, note?: string) => {
      const goal = stateRef.current.goals.find((g) => g.id === id);
      if (!goal || amount <= 0) return;
      const now = new Date().toISOString();
      const newCurrent = goal.currentAmount + amount;
      const pct = (newCurrent / goal.targetAmount) * 100;
      const crossed = [100, 75, 50, 25].find(
        (m) => pct >= m && !goal.milestonesCelebrated.includes(m)
      );

      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === id
            ? {
                ...g,
                currentAmount: newCurrent,
                milestonesCelebrated: crossed
                  ? [...g.milestonesCelebrated, crossed]
                  : g.milestonesCelebrated,
                contributions: [
                  { id: makeId("ct"), amount, date: now, note },
                  ...g.contributions,
                ],
                updatedAt: now,
              }
            : g
        ),
      }));

      if (crossed) {
        try {
          confetti({
            particleCount: crossed >= 100 ? 120 : 60,
            spread: 70,
            origin: { y: 0.6 },
          });
        } catch {
          // ignore
        }
        const title = crossed >= 100 ? `🎉 Goal completed: ${goal.name}!` : `Milestone hit: ${crossed}% of ${goal.name}`;
        addNotification({
          type: "savings_milestone",
          title,
          message: `You've saved ${formatCurrency(newCurrent, stateRef.current.settings.currency)} toward ${formatCurrency(goal.targetAmount, stateRef.current.settings.currency)}.`,
          severity: "success",
        });
        pushToast(title, undefined, "success");
      } else {
        pushToast(
          "Contribution added!",
          `${formatCurrency(amount, stateRef.current.settings.currency)} added to ${goal.name}.`,
          "success"
        );
      }
    },
    [addNotification, pushToast]
  );

  // Loans CRUD
  const addLoan = useCallback(
    (l: Omit<Loan, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        loans: [...prev.loans, { ...l, id: makeId("ln"), createdAt: now, updatedAt: now }],
      }));
      pushToast("Loan added", l.name, "success");
    },
    [pushToast]
  );

  const updateLoan = useCallback((id: string, patch: Partial<Loan>) => {
    setState((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => (l.id === id ? { ...l, ...patch, updatedAt: new Date().toISOString() } : l)),
    }));
  }, []);

  const deleteLoan = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, loans: prev.loans.filter((l) => l.id !== id) }));
      pushToast("Loan removed", undefined, "info");
    },
    [pushToast]
  );

  const recordLoanPayment = useCallback(
    (id: string, customAmount?: number) => {
      const loan = stateRef.current.loans.find((l) => l.id === id);
      if (!loan) return;
      const payment = customAmount && customAmount > 0 ? customAmount : loan.emiAmount;
      const monthlyRate = loan.interestRate / 12 / 100;
      const interestPart = Math.round(loan.outstandingPrincipal * monthlyRate);
      const principalPart = Math.min(loan.outstandingPrincipal, Math.max(0, payment - interestPart));
      const newOutstanding = Math.max(0, Math.round(loan.outstandingPrincipal - principalPart));
      const mk = currentMonthKey();
      const now = new Date().toISOString();

      setState((prev) => ({
        ...prev,
        loans: prev.loans.map((l) =>
          l.id === id
            ? {
                ...l,
                outstandingPrincipal: newOutstanding,
                paidEmis: l.paidEmis + 1,
                interestPaid: l.interestPaid + interestPart,
                principalPaid: l.principalPaid + principalPart,
                lastPaidMonth: mk,
                updatedAt: now,
              }
            : l
        ),
      }));

      addTransaction({
        accountId: loan.accountId || null,
        type: "expense",
        amount: payment,
        category: "EMI & Loans",
        merchant: loan.lender || loan.name,
        description: `EMI payment for ${loan.name} (Principal: ${formatCurrency(principalPart, stateRef.current.settings.currency)}, Interest: ${formatCurrency(interestPart, stateRef.current.settings.currency)})`,
        paymentMethod: "Auto-Debit / NACH",
        tags: ["emi", "loan"],
        date: now,
        source: "manual",
        status: "confirmed",
        isReimbursable: false,
        reimbursed: false,
        isRecurring: true,
        recurringInterval: "monthly",
      });

      pushToast(
        newOutstanding === 0 ? `🎉 Loan closed: ${loan.name}!` : "EMI payment recorded",
        `Remaining balance: ${formatCurrency(newOutstanding, stateRef.current.settings.currency)}`,
        "success"
      );
    },
    [addTransaction, pushToast]
  );

  // Investments CRUD
  const addInvestment = useCallback(
    (inv: Omit<Investment, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        investments: [...prev.investments, { ...inv, id: makeId("iv"), createdAt: now, updatedAt: now }],
      }));
      pushToast("Investment added", inv.name, "success");
    },
    [pushToast]
  );

  const updateInvestment = useCallback((id: string, patch: Partial<Investment>) => {
    setState((prev) => ({
      ...prev,
      investments: prev.investments.map((i) =>
        i.id === id ? { ...i, ...patch, updatedAt: new Date().toISOString() } : i
      ),
    }));
  }, []);

  const deleteInvestment = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, investments: prev.investments.filter((i) => i.id !== id) }));
      pushToast("Investment deleted", undefined, "info");
    },
    [pushToast]
  );

  // Notifications
  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const clearNotifications = useCallback(() => {
    setState((prev) => ({ ...prev, notifications: [] }));
  }, []);

  // Paired Devices
  const createPairedDevice = useCallback(
    async (name: string, platform: "android" | "ios" | "web") => {
      const rawToken = generatePairingToken();
      const tokenHash = await sha256Hex(rawToken);
      const device: PairedDevice = {
        id: makeId("dev"),
        name: name.trim() || `${platform.toUpperCase()} Device`,
        platform,
        tokenPreview: `${rawToken.slice(0, 12)}••••${rawToken.slice(-4)}`,
        tokenHash,
        active: true,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, pairedDevices: [device, ...prev.pairedDevices] }));
      pushToast("Device paired", "Copy the token now — it won't be shown again.", "success");
      return { device, rawToken };
    },
    [pushToast]
  );

  const revokePairedDevice = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        pairedDevices: prev.pairedDevices.filter((d) => d.id !== id),
      }));
      pushToast("Device token revoked", undefined, "warning");
    },
    [pushToast]
  );

  // Settings
  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const updateNotificationPrefs = useCallback((patch: Partial<NotificationPreferences>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        notifications: { ...prev.settings.notifications, ...patch },
      },
    }));
  }, []);

  // Automatically generate upcoming EMI reminders once per session
  const emiCheckedRef = useRef(false);
  useEffect(() => {
    if (!ready || !state.profile || emiCheckedRef.current) return;
    if (!state.settings.notifications.upcomingEmi || state.loans.length === 0) return;
    emiCheckedRef.current = true;

    const today = new Date().getDate();
    const mk = currentMonthKey();
    const reminders: AppNotification[] = [];
    for (const loan of state.loans) {
      if (loan.outstandingPrincipal <= 0 || !loan.reminderEnabled) continue;
      if (loan.lastPaidMonth === mk) continue;
      const daysUntil = loan.dueDay - today;
      if (daysUntil >= 0 && daysUntil <= 5) {
        const exists = state.notifications.some(
          (n) => n.type === "upcoming_emi" && n.meta?.loanId === loan.id && n.meta?.month === mk
        );
        if (!exists) {
          reminders.push({
            id: makeId("nt"),
            type: "upcoming_emi",
            title: `Upcoming EMI: ${loan.name}`,
            message: `${formatCurrency(loan.emiAmount, state.settings.currency)} due ${daysUntil === 0 ? "today" : `in ${daysUntil} day(s)`} (day ${loan.dueDay}).`,
            read: false,
            severity: daysUntil <= 1 ? "danger" : "warning",
            meta: { loanId: loan.id, month: mk },
            createdAt: new Date().toISOString(),
          });
        }
      }
    }
    if (reminders.length > 0) {
      setState((prev) => ({
        ...prev,
        notifications: [...reminders, ...prev.notifications].slice(0, 150),
      }));
    }
  }, [ready, state.profile, state.loans, state.settings.notifications.upcomingEmi, state.settings.currency, state.notifications]);

  const value: FinanceContextValue = {
    ready,
    supabaseEnabled,
    state,
    activeTab,
    setActiveTab,
    sessionLocked,
    unlockWithPin,
    unlockWithBiometric,
    lockSessionNow,
    hasSavedLocalAccounts,
    rememberedEmail,
    signInLocal,
    signUpLocal,
    signInSupabase,
    signUpSupabase,
    signOut,
    detectedQueueTx,
    dismissDetectedPopup: () => setDetectedQueueTx(null),
    openCategorizeModal: (tx) => setDetectedQueueTx(tx),
    addTxModalOpen,
    setAddTxModalOpen,
    commandPaletteOpen,
    setCommandPaletteOpen,
    toasts,
    pushToast,
    dismissToast,
    loadSampleData,
    clearSampleData,
    resetAllData,
    restoreFullState,
    addAccount,
    updateAccount,
    deleteAccount,
    reconcileAccount,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    importTransactions,
    categorizeTransaction,
    ingestRawNotification,
    upsertBudget,
    deleteBudget,
    addGoal,
    updateGoal,
    deleteGoal,
    contributeToGoal,
    addLoan,
    updateLoan,
    deleteLoan,
    recordLoanPayment,
    addInvestment,
    updateInvestment,
    deleteInvestment,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    addNotification,
    createPairedDevice,
    revokePairedDevice,
    updateSettings,
    updateNotificationPrefs,
    setPinLock,
    chatMessages,
    setChatMessages,
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error("useFinance must be used inside FinanceProvider");
  return ctx;
}
