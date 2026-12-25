export type NavTab =
  | "dashboard"
  | "transactions"
  | "accounts"
  | "budgets"
  | "goals"
  | "loans"
  | "investments"
  | "analytics"
  | "ai"
  | "notifications"
  | "settings";

export const EXPENSE_CATEGORIES = [
  "Food & Dining",
  "Groceries",
  "Shopping",
  "Travel & Transportation",
  "Entertainment",
  "Medical & Healthcare",
  "Rent & Utilities",
  "Education",
  "EMI & Loans",
  "Investments",
  "Personal Care",
  "Other",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const INCOME_SOURCES = [
  "Monthly Salary",
  "Freelancing",
  "Business Income",
  "Interest",
  "Cashback",
  "Bonuses",
  "Other Income",
] as const;

export type IncomeSource = (typeof INCOME_SOURCES)[number];

export const PAYMENT_METHODS = [
  "Google Pay",
  "PhonePe",
  "Paytm",
  "BHIM UPI",
  "Credit Card",
  "Debit Card",
  "Internet Banking",
  "Cash",
  "Auto-Debit / NACH",
  "Other",
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type AccountType =
  | "savings"
  | "salary"
  | "current"
  | "cash"
  | "credit_card"
  | "other";

export type BalanceSource = "manual" | "imported" | "connected";

export type TransactionSource =
  | "manual"
  | "imported"
  | "android_notification"
  | "sms_parsed"
  | "ios_shortcut"
  | "connected_api";

export type TransactionStatus =
  | "confirmed"
  | "pending_categorization"
  | "duplicate";

export type TransactionSplit = {
  id: string;
  category: ExpenseCategory;
  amount: number;
  note?: string;
};

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  institution: string;
  accountLast4?: string;
  openingBalance: number;
  currentBalance: number;
  creditLimit?: number;
  billingDueDay?: number;
  source: BalanceSource;
  color: string;
  lastReconciledAt?: string;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  accountId: string | null;
  type: "expense" | "income" | "transfer";
  amount: number;
  category: ExpenseCategory | IncomeSource | "Transfer" | "Uncategorized";
  incomeSource?: IncomeSource;
  merchant: string;
  description: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  tags: string[];
  date: string; // ISO string
  source: TransactionSource;
  status: TransactionStatus;
  isReimbursable: boolean;
  reimbursed: boolean;
  isRecurring: boolean;
  recurringInterval?: "weekly" | "monthly" | "quarterly" | "yearly";
  splits?: TransactionSplit[];
  attachmentName?: string;
  attachmentDataUrl?: string;
  externalRef?: string;
  dedupeHash?: string;
  rawPreview?: string;
  suggestedCategory?: ExpenseCategory | IncomeSource;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  category: ExpenseCategory;
  monthlyLimit: number;
  month: string; // YYYY-MM
  alertThresholds: number[]; // e.g. [50, 75, 90, 100]
  isSample?: boolean;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  category: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  color: string;
  icon: string;
  reminderEnabled: boolean;
  milestonesCelebrated: number[]; // [25, 50, 75, 100]
  contributions: { id: string; amount: number; date: string; note?: string }[];
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type LoanType =
  | "personal"
  | "home"
  | "car"
  | "bike"
  | "education"
  | "credit_card_emi"
  | "other";

export interface Loan {
  id: string;
  name: string;
  type: LoanType;
  lender: string;
  principalAmount: number;
  outstandingPrincipal: number;
  interestRate: number; // annual %
  emiAmount: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  dueDay: number; // 1..31
  totalTenureMonths: number;
  paidEmis: number;
  interestPaid: number;
  principalPaid: number;
  lastPaidMonth?: string; // YYYY-MM
  accountId?: string | null;
  reminderEnabled: boolean;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type InvestmentType =
  | "mutual_fund"
  | "stock"
  | "fd"
  | "ppf_epf"
  | "gold"
  | "bond"
  | "crypto"
  | "other";

export interface Investment {
  id: string;
  name: string;
  type: InvestmentType;
  investedAmount: number;
  currentValue: number;
  units?: number;
  monthlySip?: number;
  sipDay?: number;
  platform: string;
  purchaseDate: string; // YYYY-MM-DD
  notes?: string;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | "new_transaction"
  | "uncategorized"
  | "upcoming_emi"
  | "budget_alert"
  | "savings_milestone"
  | "recurring_reminder"
  | "salary_credited"
  | "unusual_spending"
  | "monthly_summary"
  | "system";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  severity: "info" | "success" | "warning" | "danger";
  transactionId?: string;
  meta?: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface NotificationPreferences {
  newTransaction: boolean;
  uncategorized: boolean;
  upcomingEmi: boolean;
  budgetAlerts: boolean;
  savingsMilestone: boolean;
  recurringReminder: boolean;
  salaryCredited: boolean;
  unusualSpending: boolean;
  monthlySummary: boolean;
}

export interface PairedDevice {
  id: string;
  name: string;
  platform: "android" | "ios" | "web";
  tokenPreview: string;
  tokenHash: string;
  lastSeenAt?: string;
  active: boolean;
  createdAt: string;
}

export type DashboardWidgetId =
  | "kpis"
  | "pending_detected"
  | "health_score"
  | "cashflow_chart"
  | "category_chart"
  | "budgets_preview"
  | "upcoming_emis"
  | "goals_preview"
  | "recent_transactions";

export type AccentColor = "indigo" | "emerald" | "violet" | "sky" | "amber";

export interface UserSettings {
  currency: "INR" | "USD" | "EUR" | "GBP";
  theme: "light" | "dark" | "system";
  accentColor: AccentColor;
  sessionTimeoutMinutes: number; // 0 = never
  pinLockHash: string | null;
  biometricEnabled: boolean;
  notifications: NotificationPreferences;
  dashboardWidgets: DashboardWidgetId[];
  sidebarCollapsed: boolean;
  hasCompletedOnboarding: boolean;
  sampleDataActive: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  provider: "local" | "supabase";
  createdAt: string;
}

export interface AppState {
  profile: UserProfile | null;
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  loans: Loan[];
  investments: Investment[];
  notifications: AppNotification[];
  pairedDevices: PairedDevice[];
  settings: UserSettings;
  firedBudgetAlerts: string[]; // `${month}:${category}:${threshold}`
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  highlights?: { label: string; value: string; tone?: "good" | "warn" | "bad" | "neutral" }[];
  sourceEngine?: "local-analytics" | "gemini";
  createdAt: string;
}
