import { currentMonthKey, makeId } from "@/lib/format";
import { computeDedupeHash } from "@/lib/transaction-parser";
import type {
  Account,
  AppNotification,
  Budget,
  Investment,
  Loan,
  SavingsGoal,
  Transaction,
} from "@/types/finance";

/**
 * Generates clearly-labeled SAMPLE DATA (`isSample: true`) ONLY when the user
 * explicitly chooses "Explore with Sample Data". Never injected silently into
 * a user's real production workspace.
 */
export function generateSampleDataset(): {
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  loans: Loan[];
  investments: Investment[];
  notifications: AppNotification[];
} {
  const now = new Date();
  const mk = currentMonthKey(now);
  const isoDaysAgo = (days: number, hour = 13) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    d.setHours(hour, 15, 0, 0);
    return d.toISOString();
  };
  const isoMonthsAgo = (months: number, day = 5) => {
    const d = new Date(now.getFullYear(), now.getMonth() - months, day, 10, 30, 0);
    return d.toISOString();
  };
  const ts = now.toISOString();

  const hdfcId = "acc_sample_hdfc";
  const iciciId = "acc_sample_icici";
  const cashId = "acc_sample_cash";
  const ccId = "acc_sample_cc";

  const accounts: Account[] = [
    {
      id: hdfcId,
      name: "HDFC Salary Account",
      type: "salary",
      institution: "HDFC Bank",
      accountLast4: "4821",
      openingBalance: 112000,
      currentBalance: 164850,
      source: "manual",
      color: "#6366F1",
      isSample: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: iciciId,
      name: "ICICI Emergency Savings",
      type: "savings",
      institution: "ICICI Bank",
      accountLast4: "9032",
      openingBalance: 185000,
      currentBalance: 224500,
      source: "imported",
      color: "#10B981",
      isSample: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: cashId,
      name: "Cash Wallet",
      type: "cash",
      institution: "Personal",
      openingBalance: 6500,
      currentBalance: 4200,
      source: "manual",
      color: "#F59E0B",
      isSample: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: ccId,
      name: "Millennia Credit Card",
      type: "credit_card",
      institution: "HDFC Bank",
      accountLast4: "7749",
      openingBalance: 0,
      currentBalance: 18420,
      creditLimit: 150000,
      billingDueDay: 18,
      source: "manual",
      color: "#F43F5E",
      isSample: true,
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const txSeeds: Omit<Transaction, "id" | "createdAt" | "updatedAt" | "dedupeHash">[] = [
    // Current month income
    { accountId: hdfcId, type: "income", amount: 95000, category: "Monthly Salary", incomeSource: "Monthly Salary", merchant: "TechNova Solutions", description: "Monthly salary credit", paymentMethod: "Internet Banking", tags: ["salary"], date: isoMonthsAgo(0, 1), source: "sms_parsed", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "income", amount: 14500, category: "Freelancing", incomeSource: "Freelancing", merchant: "Design Sprint Client", description: "UI consulting invoice", paymentMethod: "Internet Banking", tags: ["side-hustle"], date: isoDaysAgo(6, 16), source: "manual", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },
    { accountId: ccId, type: "income", amount: 420, category: "Cashback", incomeSource: "Cashback", merchant: "HDFC Rewards", description: "Credit card cashback", paymentMethod: "Credit Card", tags: ["reward"], date: isoDaysAgo(9, 11), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },

    // Current month expenses
    { accountId: hdfcId, type: "expense", amount: 18000, category: "Rent & Utilities", merchant: "Apartment Rent", description: "Monthly house rent", paymentMethod: "Internet Banking", tags: ["fixed"], date: isoMonthsAgo(0, 3), source: "manual", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 12000, category: "EMI & Loans", merchant: "HDFC Auto Loan", description: "Car loan EMI #14", paymentMethod: "Auto-Debit / NACH", tags: ["emi"], date: isoMonthsAgo(0, 5), source: "sms_parsed", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 15000, category: "Investments", merchant: "Groww Mutual Funds", description: "Monthly Nifty 50 + FlexiCap SIP", paymentMethod: "Auto-Debit / NACH", tags: ["sip"], date: isoMonthsAgo(0, 6), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 450, category: "Uncategorized", suggestedCategory: "Food & Dining", merchant: "Swiggy", description: "Detected GPay payment to Swiggy", paymentMethod: "Google Pay", tags: [], date: isoDaysAgo(0, 14), source: "android_notification", status: "pending_categorization", isReimbursable: false, reimbursed: false, isRecurring: false, externalRef: "UPI436011892345", rawPreview: "Paid ₹450.00 to Swiggy using Google Pay. UPI Ref: 436011892345", isSample: true },
    { accountId: ccId, type: "expense", amount: 2890, category: "Shopping", merchant: "Amazon India", description: "Headphones & USB hub", paymentMethod: "Credit Card", tags: ["tech"], date: isoDaysAgo(2, 20), source: "sms_parsed", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },
    { accountId: hdfcId, type: "expense", amount: 1420, category: "Food & Dining", merchant: "Zomato", description: "Weekend dinner order", paymentMethod: "PhonePe", tags: ["weekend"], date: isoDaysAgo(3, 21), source: "android_notification", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },
    { accountId: hdfcId, type: "expense", amount: 2150, category: "Groceries", merchant: "Blinkit", description: "Weekly essentials & veggies", paymentMethod: "Google Pay", tags: ["home"], date: isoDaysAgo(4, 18), source: "android_notification", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },
    { accountId: hdfcId, type: "expense", amount: 1850, category: "Travel & Transportation", merchant: "HPCL Fuel Station", description: "Car petrol refill", paymentMethod: "Credit Card", tags: ["fuel"], date: isoDaysAgo(5, 9), source: "sms_parsed", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },
    { accountId: hdfcId, type: "expense", amount: 649, category: "Entertainment", merchant: "Netflix India", description: "Monthly streaming plan", paymentMethod: "Credit Card", tags: ["subscription"], date: isoDaysAgo(7, 8), source: "sms_parsed", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 1250, category: "Food & Dining", merchant: "Third Wave Coffee", description: "Team coffee meetup", paymentMethod: "Google Pay", tags: ["work"], date: isoDaysAgo(8, 16), source: "manual", status: "confirmed", isReimbursable: true, reimbursed: false, isRecurring: false, isSample: true },
    { accountId: cashId, type: "expense", amount: 780, category: "Groceries", merchant: "Local Mandi", description: "Fresh fruits & dairy", paymentMethod: "Cash", tags: ["cash"], date: isoDaysAgo(10, 10), source: "manual", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },
    { accountId: hdfcId, type: "expense", amount: 1680, category: "Rent & Utilities", merchant: "BESCOM Electricity", description: "Monthly electricity bill", paymentMethod: "Paytm", tags: ["utility"], date: isoDaysAgo(11, 12), source: "android_notification", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 950, category: "Medical & Healthcare", merchant: "Apollo Pharmacy", description: "Vitamins & first-aid", paymentMethod: "BHIM UPI", tags: ["health"], date: isoDaysAgo(12, 17), source: "manual", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },

    // Previous 3 months for rich charts & MoM comparisons
    { accountId: hdfcId, type: "income", amount: 95000, category: "Monthly Salary", incomeSource: "Monthly Salary", merchant: "TechNova Solutions", description: "Salary credit", paymentMethod: "Internet Banking", tags: ["salary"], date: isoMonthsAgo(1, 1), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 18000, category: "Rent & Utilities", merchant: "Apartment Rent", description: "Monthly rent", paymentMethod: "Internet Banking", tags: ["fixed"], date: isoMonthsAgo(1, 3), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 12000, category: "EMI & Loans", merchant: "HDFC Auto Loan", description: "Car loan EMI #13", paymentMethod: "Auto-Debit / NACH", tags: ["emi"], date: isoMonthsAgo(1, 5), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 15000, category: "Investments", merchant: "Groww Mutual Funds", description: "Monthly SIP", paymentMethod: "Auto-Debit / NACH", tags: ["sip"], date: isoMonthsAgo(1, 6), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 2100, category: "Food & Dining", merchant: "Swiggy", description: "Food orders", paymentMethod: "Google Pay", tags: [], date: isoMonthsAgo(1, 14), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },
    { accountId: hdfcId, type: "expense", amount: 3400, category: "Groceries", merchant: "BigBasket", description: "Monthly pantry stock", paymentMethod: "PhonePe", tags: [], date: isoMonthsAgo(1, 12), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },
    { accountId: hdfcId, type: "expense", amount: 649, category: "Entertainment", merchant: "Netflix India", description: "Streaming plan", paymentMethod: "Credit Card", tags: ["subscription"], date: isoMonthsAgo(1, 15), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },

    { accountId: hdfcId, type: "income", amount: 95000, category: "Monthly Salary", incomeSource: "Monthly Salary", merchant: "TechNova Solutions", description: "Salary credit", paymentMethod: "Internet Banking", tags: ["salary"], date: isoMonthsAgo(2, 1), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 18000, category: "Rent & Utilities", merchant: "Apartment Rent", description: "Monthly rent", paymentMethod: "Internet Banking", tags: [], date: isoMonthsAgo(2, 3), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 12000, category: "EMI & Loans", merchant: "HDFC Auto Loan", description: "Car loan EMI #12", paymentMethod: "Auto-Debit / NACH", tags: [], date: isoMonthsAgo(2, 5), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 15000, category: "Investments", merchant: "Groww Mutual Funds", description: "Monthly SIP", paymentMethod: "Auto-Debit / NACH", tags: [], date: isoMonthsAgo(2, 6), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 4600, category: "Shopping", merchant: "Myntra", description: "Workwear refresh", paymentMethod: "Credit Card", tags: [], date: isoMonthsAgo(2, 18), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },
    { accountId: hdfcId, type: "expense", amount: 2400, category: "Food & Dining", merchant: "Zomato", description: "Dinners", paymentMethod: "Google Pay", tags: [], date: isoMonthsAgo(2, 20), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },

    { accountId: hdfcId, type: "income", amount: 90000, category: "Monthly Salary", incomeSource: "Monthly Salary", merchant: "TechNova Solutions", description: "Salary credit", paymentMethod: "Internet Banking", tags: ["salary"], date: isoMonthsAgo(3, 1), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: true, recurringInterval: "monthly", isSample: true },
    { accountId: hdfcId, type: "expense", amount: 49500, category: "Other", merchant: "Living Expenses", description: "Consolidated monthly spend", paymentMethod: "Google Pay", tags: [], date: isoMonthsAgo(3, 18), source: "imported", status: "confirmed", isReimbursable: false, reimbursed: false, isRecurring: false, isSample: true },
  ];

  const transactions: Transaction[] = txSeeds.map((seed) => ({
    ...seed,
    id: makeId("tx"),
    dedupeHash: computeDedupeHash(seed.amount, seed.type, seed.merchant, seed.date, seed.externalRef),
    createdAt: ts,
    updatedAt: ts,
  }));

  const budgets: Budget[] = [
    { id: makeId("bd"), category: "Food & Dining", monthlyLimit: 5000, month: mk, alertThresholds: [50, 75, 90, 100], isSample: true, createdAt: ts },
    { id: makeId("bd"), category: "Groceries", monthlyLimit: 4000, month: mk, alertThresholds: [50, 75, 90, 100], isSample: true, createdAt: ts },
    { id: makeId("bd"), category: "Shopping", monthlyLimit: 3000, month: mk, alertThresholds: [50, 75, 90, 100], isSample: true, createdAt: ts },
    { id: makeId("bd"), category: "Travel & Transportation", monthlyLimit: 2500, month: mk, alertThresholds: [50, 75, 90, 100], isSample: true, createdAt: ts },
    { id: makeId("bd"), category: "Entertainment", monthlyLimit: 1500, month: mk, alertThresholds: [50, 75, 90, 100], isSample: true, createdAt: ts },
  ];

  const goals: SavingsGoal[] = [
    {
      id: makeId("gl"),
      name: "Emergency Fund",
      category: "Emergency Fund",
      targetAmount: 300000,
      currentAmount: 224500,
      targetDate: new Date(now.getFullYear() + 1, 2, 31).toISOString().slice(0, 10),
      color: "#10B981",
      icon: "Shield",
      reminderEnabled: true,
      milestonesCelebrated: [25, 50],
      contributions: [
        { id: makeId("ct"), amount: 25000, date: isoMonthsAgo(1, 5), note: "Monthly auto-save" },
        { id: makeId("ct"), amount: 15000, date: isoDaysAgo(10), note: "Freelance bonus" },
      ],
      isSample: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: makeId("gl"),
      name: "International Trip",
      category: "International Trip",
      targetAmount: 150000,
      currentAmount: 68000,
      targetDate: new Date(now.getFullYear() + 1, 8, 15).toISOString().slice(0, 10),
      color: "#6366F1",
      icon: "Plane",
      reminderEnabled: true,
      milestonesCelebrated: [25],
      contributions: [{ id: makeId("ct"), amount: 12000, date: isoMonthsAgo(0, 8), note: "Japan fund" }],
      isSample: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: makeId("gl"),
      name: "New Bike Upgrade",
      category: "New Bike",
      targetAmount: 100000,
      currentAmount: 42000,
      targetDate: new Date(now.getFullYear() + 1, 5, 30).toISOString().slice(0, 10),
      color: "#F59E0B",
      icon: "Bike",
      reminderEnabled: false,
      milestonesCelebrated: [25],
      contributions: [],
      isSample: true,
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const loans: Loan[] = [
    {
      id: makeId("ln"),
      name: "Compact SUV Car Loan",
      type: "car",
      lender: "HDFC Bank",
      principalAmount: 600000,
      outstandingPrincipal: 468000,
      interestRate: 8.8,
      emiAmount: 12000,
      startDate: new Date(now.getFullYear() - 1, now.getMonth() - 2, 5).toISOString().slice(0, 10),
      endDate: new Date(now.getFullYear() + 3, now.getMonth() + 10, 5).toISOString().slice(0, 10),
      dueDay: Math.min(28, now.getDate() + 4),
      totalTenureMonths: 60,
      paidEmis: 14,
      interestPaid: 58000,
      principalPaid: 132000,
      lastPaidMonth: mk,
      accountId: hdfcId,
      reminderEnabled: true,
      isSample: true,
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const investments: Investment[] = [
    {
      id: makeId("iv"),
      name: "Nifty 50 Index Fund (Direct)",
      type: "mutual_fund",
      investedAmount: 240000,
      currentValue: 292500,
      units: 1420.5,
      monthlySip: 10000,
      sipDay: 6,
      platform: "Groww",
      purchaseDate: new Date(now.getFullYear() - 2, 3, 6).toISOString().slice(0, 10),
      isSample: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: makeId("iv"),
      name: "Parag Parikh Flexi Cap Fund",
      type: "mutual_fund",
      investedAmount: 110000,
      currentValue: 131200,
      monthlySip: 5000,
      sipDay: 6,
      platform: "Groww",
      purchaseDate: new Date(now.getFullYear() - 1, 7, 6).toISOString().slice(0, 10),
      isSample: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: makeId("iv"),
      name: "Public Provident Fund (PPF)",
      type: "ppf_epf",
      investedAmount: 150000,
      currentValue: 171800,
      platform: "SBI",
      purchaseDate: new Date(now.getFullYear() - 3, 0, 15).toISOString().slice(0, 10),
      isSample: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: makeId("iv"),
      name: "Sovereign Gold Bond (SGB)",
      type: "gold",
      investedAmount: 65000,
      currentValue: 84500,
      platform: "Zerodha Coin",
      purchaseDate: new Date(now.getFullYear() - 2, 10, 1).toISOString().slice(0, 10),
      isSample: true,
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const pendingTx = transactions.find((t) => t.status === "pending_categorization");
  const notifications: AppNotification[] = [
    ...(pendingTx
      ? [
          {
            id: makeId("nt"),
            type: "new_transaction" as const,
            title: "New transaction detected! (Sample)",
            message: `₹450 paid to Swiggy via Google Pay. Tap to confirm category.`,
            read: false,
            severity: "warning" as const,
            transactionId: pendingTx.id,
            createdAt: isoDaysAgo(0, 14),
          },
        ]
      : []),
    {
      id: makeId("nt"),
      type: "budget_alert",
      title: "Shopping budget at 96% (Sample)",
      message: "You have spent ₹2,890 of your ₹3,000 Shopping budget this month.",
      read: false,
      severity: "danger",
      createdAt: isoDaysAgo(2, 20),
    },
    {
      id: makeId("nt"),
      type: "salary_credited",
      title: "Salary credited (Sample)",
      message: "₹95,000 received from TechNova Solutions in HDFC Salary Account.",
      read: true,
      severity: "success",
      createdAt: isoMonthsAgo(0, 1),
    },
  ];

  return { accounts, transactions, budgets, goals, loans, investments, notifications };
}
