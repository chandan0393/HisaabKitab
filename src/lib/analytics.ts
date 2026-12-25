import { currentMonthKey, formatCurrency, monthKeyFromIso } from "@/lib/format";
import { detectRecurringPatterns } from "@/lib/transaction-parser";
import type {
  Account,
  Budget,
  Investment,
  Loan,
  SavingsGoal,
  Transaction,
} from "@/types/finance";

export interface DashboardMetrics {
  totalBankBalance: number;
  totalCashBalance: number;
  totalCreditCardOutstanding: number;
  totalInvestmentsValue: number;
  totalInvestmentsCost: number;
  totalOutstandingLoans: number;
  totalMonthlyEmi: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  lastMonthExpenses: number;
  lastMonthIncome: number;
  totalSavingsBalance: number; // monthly net savings or goals + bank
  monthlyNetSavings: number;
  savingsRate: number;
  emiToIncomeRatio: number;
  totalBudgetLimit: number;
  totalBudgetSpent: number;
  monthlyBudgetRemaining: number;
  netWorth: number;
  pendingCount: number;
  reimbursablePending: number;
  healthScore: HealthScoreResult;
}

export interface HealthScoreResult {
  score: number; // 0..100
  grade: "Excellent" | "Good" | "Fair" | "Needs Attention";
  summary: string;
  factors: { label: string; score: number; max: number; detail: string }[];
}

export function getPreviousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return currentMonthKey(d);
}

/** Expand split transactions into category spend contributions */
export function getCategorySpendEntries(tx: Transaction): { category: string; amount: number }[] {
  if (tx.type !== "expense" || tx.status === "duplicate") return [];
  if (tx.splits && tx.splits.length > 0) {
    return tx.splits.map((s) => ({ category: s.category, amount: s.amount }));
  }
  return [{ category: tx.category, amount: tx.amount }];
}

export function computeMonthlyCategorySpend(
  transactions: Transaction[],
  monthKey: string
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const tx of transactions) {
    if (tx.type !== "expense" || tx.status === "duplicate") continue;
    if (monthKeyFromIso(tx.date) !== monthKey) continue;
    for (const entry of getCategorySpendEntries(tx)) {
      totals[entry.category] = (totals[entry.category] || 0) + entry.amount;
    }
  }
  return totals;
}

export function computeFinancialHealthScore(params: {
  monthlyIncome: number;
  monthlyExpenses: number;
  totalMonthlyEmi: number;
  totalBudgetLimit: number;
  totalBudgetSpent: number;
  totalLiquidAssets: number;
  totalInvestments: number;
  totalGoalsProgress: number;
  hasAnyData: boolean;
}): HealthScoreResult {
  if (!params.hasAnyData) {
    return {
      score: 0,
      grade: "Needs Attention",
      summary: "Add your accounts, income, and expenses to unlock your personalized health score.",
      factors: [
        { label: "Savings Rate", score: 0, max: 30, detail: "No income/expense data yet" },
        { label: "Budget Discipline", score: 0, max: 25, detail: "No monthly budgets set yet" },
        { label: "EMI-to-Income Ratio", score: 0, max: 25, detail: "No active EMIs logged" },
        { label: "Emergency Buffer", score: 0, max: 20, detail: "Add bank balance to compute runway" },
      ],
    };
  }

  // 1. Savings Rate (30 pts): >= 30% = 30, 20% = 24, 10% = 15, 0% = 5
  let savingsScore = 0;
  let savingsDetail = "Add income this month to measure savings rate";
  if (params.monthlyIncome > 0) {
    const rate = (params.monthlyIncome - params.monthlyExpenses) / params.monthlyIncome;
    savingsScore = Math.round(Math.max(0, Math.min(30, (rate / 0.35) * 30)));
    savingsDetail = `${Math.max(0, rate * 100).toFixed(1)}% of monthly income saved`;
  } else if (params.monthlyExpenses === 0) {
    savingsScore = 15;
    savingsDetail = "No expenses logged this month";
  }

  // 2. Budget Discipline (25 pts)
  let budgetScore = 15;
  let budgetDetail = "Set monthly category budgets for precise scoring";
  if (params.totalBudgetLimit > 0) {
    const ratio = params.totalBudgetSpent / params.totalBudgetLimit;
    if (ratio <= 0.85) budgetScore = 25;
    else if (ratio <= 1.0) budgetScore = Math.round(25 - (ratio - 0.85) * 60);
    else budgetScore = Math.round(Math.max(0, 16 - (ratio - 1.0) * 40));
    budgetDetail = `${Math.round(ratio * 100)}% of total monthly budget consumed`;
  }

  // 3. EMI-to-Income Ratio (25 pts): <= 20% = 25, <= 35% = 18, > 50% = 5
  let emiScore = 25;
  let emiDetail = "Zero monthly EMI burden";
  if (params.totalMonthlyEmi > 0) {
    if (params.monthlyIncome > 0) {
      const ratio = params.totalMonthlyEmi / params.monthlyIncome;
      if (ratio <= 0.2) emiScore = 25;
      else if (ratio <= 0.35) emiScore = 19;
      else if (ratio <= 0.5) emiScore = 12;
      else emiScore = 5;
      emiDetail = `EMIs take ${(ratio * 100).toFixed(1)}% of monthly income`;
    } else {
      emiScore = 10;
      emiDetail = "Add monthly income to benchmark EMI load";
    }
  }

  // 4. Emergency Buffer / Runway (20 pts): 6 months expenses = 20 pts
  let bufferScore = 10;
  let bufferDetail = "Add bank/cash balance to estimate runway";
  const monthlyBurn = Math.max(params.monthlyExpenses, params.totalMonthlyEmi, 1);
  if (params.totalLiquidAssets > 0) {
    const months = params.totalLiquidAssets / monthlyBurn;
    bufferScore = Math.round(Math.max(2, Math.min(20, (months / 6) * 20)));
    bufferDetail = `~${months.toFixed(1)} months of expense runway in liquid accounts`;
  }

  const total = Math.max(0, Math.min(100, savingsScore + budgetScore + emiScore + bufferScore));
  const grade: HealthScoreResult["grade"] =
    total >= 80
      ? "Excellent"
      : total >= 65
      ? "Good"
      : total >= 45
      ? "Fair"
      : "Needs Attention";

  const summary =
    total >= 80
      ? "Outstanding financial discipline! Your savings rate, debt load, and runway are healthy."
      : total >= 65
      ? "Solid footing. A small trim on discretionary spending or higher SIPs can push you past 80."
      : total >= 45
      ? "Moderate health. Keep an eye on budget thresholds and build your emergency buffer."
      : "Focus on trimming high-spend categories and tracking every incoming bill to improve stability.";

  return {
    score: total,
    grade,
    summary,
    factors: [
      { label: "Savings Rate", score: savingsScore, max: 30, detail: savingsDetail },
      { label: "Budget Discipline", score: budgetScore, max: 25, detail: budgetDetail },
      { label: "EMI-to-Income Ratio", score: emiScore, max: 25, detail: emiDetail },
      { label: "Emergency Buffer", score: bufferScore, max: 20, detail: bufferDetail },
    ],
  };
}

export function computeDashboardMetrics(data: {
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  loans: Loan[];
  investments: Investment[];
  monthKey?: string;
}): DashboardMetrics {
  const mk = data.monthKey || currentMonthKey();
  const prevMk = getPreviousMonthKey(mk);

  const totalBankBalance = data.accounts
    .filter((a) => ["savings", "salary", "current", "other"].includes(a.type))
    .reduce((s, a) => s + a.currentBalance, 0);

  const totalCashBalance = data.accounts
    .filter((a) => a.type === "cash")
    .reduce((s, a) => s + a.currentBalance, 0);

  const totalCreditCardOutstanding = data.accounts
    .filter((a) => a.type === "credit_card")
    .reduce((s, a) => s + Math.abs(Math.min(0, a.currentBalance) || Math.max(0, a.currentBalance)), 0);

  // Note: for credit cards, users may enter positive "amount owed" (standard UX in Indian trackers).
  // So we always treat credit_card currentBalance as outstanding owed if >= 0, or abs if negative.

  const totalInvestmentsValue = data.investments.reduce((s, i) => s + i.currentValue, 0);
  const totalInvestmentsCost = data.investments.reduce((s, i) => s + i.investedAmount, 0);

  const activeLoans = data.loans.filter((l) => l.outstandingPrincipal > 0);
  const totalOutstandingLoans = activeLoans.reduce((s, l) => s + l.outstandingPrincipal, 0);
  const totalMonthlyEmi = activeLoans.reduce((s, l) => s + l.emiAmount, 0);

  let monthlyIncome = 0;
  let monthlyExpenses = 0;
  let lastMonthIncome = 0;
  let lastMonthExpenses = 0;
  let pendingCount = 0;
  let reimbursablePending = 0;

  for (const tx of data.transactions) {
    if (tx.status === "duplicate") continue;
    if (tx.status === "pending_categorization") pendingCount++;
    if (tx.isReimbursable && !tx.reimbursed && tx.type === "expense") {
      reimbursablePending += tx.amount;
    }
    const tmk = monthKeyFromIso(tx.date);
    if (tmk === mk) {
      if (tx.type === "income") monthlyIncome += tx.amount;
      if (tx.type === "expense") monthlyExpenses += tx.amount;
    } else if (tmk === prevMk) {
      if (tx.type === "income") lastMonthIncome += tx.amount;
      if (tx.type === "expense") lastMonthExpenses += tx.amount;
    }
  }

  const monthBudgets = data.budgets.filter((b) => b.month === mk);
  const catSpend = computeMonthlyCategorySpend(data.transactions, mk);
  const totalBudgetLimit = monthBudgets.reduce((s, b) => s + b.monthlyLimit, 0);
  const totalBudgetSpent = monthBudgets.reduce((s, b) => s + (catSpend[b.category] || 0), 0);
  const monthlyBudgetRemaining = totalBudgetLimit - totalBudgetSpent;

  const monthlyNetSavings = monthlyIncome - monthlyExpenses;
  const savingsRate = monthlyIncome > 0 ? (monthlyNetSavings / monthlyIncome) * 100 : 0;
  const emiToIncomeRatio = monthlyIncome > 0 ? (totalMonthlyEmi / monthlyIncome) * 100 : 0;
  const totalGoalsCurrent = data.goals.reduce((s, g) => s + g.currentAmount, 0);
  const totalSavingsBalance = totalGoalsCurrent > 0 ? totalGoalsCurrent : Math.max(0, monthlyNetSavings);

  const netWorth =
    totalBankBalance +
    totalCashBalance +
    totalInvestmentsValue +
    totalGoalsCurrent -
    totalOutstandingLoans -
    totalCreditCardOutstanding;

  const hasAnyData =
    data.accounts.length > 0 ||
    data.transactions.length > 0 ||
    data.loans.length > 0 ||
    data.investments.length > 0;

  const healthScore = computeFinancialHealthScore({
    monthlyIncome,
    monthlyExpenses,
    totalMonthlyEmi,
    totalBudgetLimit,
    totalBudgetSpent,
    totalLiquidAssets: totalBankBalance + totalCashBalance,
    totalInvestments: totalInvestmentsValue,
    totalGoalsProgress: totalGoalsCurrent,
    hasAnyData,
  });

  return {
    totalBankBalance,
    totalCashBalance,
    totalCreditCardOutstanding,
    totalInvestmentsValue,
    totalInvestmentsCost,
    totalOutstandingLoans,
    totalMonthlyEmi,
    monthlyIncome,
    monthlyExpenses,
    lastMonthExpenses,
    lastMonthIncome,
    totalSavingsBalance,
    monthlyNetSavings,
    savingsRate,
    emiToIncomeRatio,
    totalBudgetLimit,
    totalBudgetSpent,
    monthlyBudgetRemaining,
    netWorth,
    pendingCount,
    reimbursablePending,
    healthScore,
  };
}

/** Standard reducing-balance EMI calculation */
export function calculateEmi(principal: number, annualRatePercent: number, tenureMonths: number): number {
  if (principal <= 0 || tenureMonths <= 0) return 0;
  const r = annualRatePercent / 12 / 100;
  if (r === 0) return principal / tenureMonths;
  const pow = Math.pow(1 + r, tenureMonths);
  return (principal * r * pow) / (pow - 1);
}

export interface AmortizationRow {
  month: number;
  dateLabel: string;
  openingBalance: number;
  emi: number;
  principal: number;
  interest: number;
  closingBalance: number;
}

export function buildAmortizationSchedule(loan: Loan, extraMonthlyPrepayment = 0, lumpSum = 0): {
  schedule: AmortizationRow[];
  totalInterest: number;
  monthsToClose: number;
  closureDate: Date;
} {
  const r = loan.interestRate / 12 / 100;
  let balance = Math.max(0, loan.outstandingPrincipal - lumpSum);
  const baseEmi = loan.emiAmount > 0 ? loan.emiAmount : calculateEmi(loan.principalAmount, loan.interestRate, loan.totalTenureMonths);
  const schedule: AmortizationRow[] = [];
  let totalInterest = 0;
  const start = new Date();
  let monthIdx = 0;
  const maxMonths = 480;

  while (balance > 1 && monthIdx < maxMonths) {
    monthIdx++;
    const interest = balance * r;
    const payment = Math.min(balance + interest, baseEmi + extraMonthlyPrepayment);
    const principal = Math.max(0, payment - interest);
    if (principal <= 0 && extraMonthlyPrepayment <= 0) break; // guard against non-amortizing loan
    const closing = Math.max(0, balance - principal);
    totalInterest += interest;

    const d = new Date(start.getFullYear(), start.getMonth() + monthIdx, loan.dueDay);
    schedule.push({
      month: monthIdx,
      dateLabel: d.toLocaleDateString("en-IN", { month: "short", year: "numeric" }),
      openingBalance: Math.round(balance),
      emi: Math.round(payment),
      principal: Math.round(principal),
      interest: Math.round(interest),
      closingBalance: Math.round(closing),
    });
    balance = closing;
  }

  const closureDate = new Date(start.getFullYear(), start.getMonth() + Math.max(monthIdx, 1), loan.dueDay);
  return { schedule, totalInterest: Math.round(totalInterest), monthsToClose: monthIdx, closureDate };
}

export function buildMonthlyTrend(transactions: Transaction[], months = 6) {
  const result: { month: string; key: string; income: number; expense: number; savings: number }[] = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = currentMonthKey(d);
    const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (tx.status === "duplicate") continue;
      if (monthKeyFromIso(tx.date) !== key) continue;
      if (tx.type === "income") income += tx.amount;
      if (tx.type === "expense") expense += tx.amount;
    }
    result.push({
      month: label,
      key,
      income: Math.round(income),
      expense: Math.round(expense),
      savings: Math.round(income - expense),
    });
  }
  return result;
}

export interface ProactiveInsight {
  id: string;
  title: string;
  message: string;
  tone: "good" | "warn" | "bad" | "info";
  metric?: string;
}

export function generateProactiveInsights(data: {
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  loans: Loan[];
  investments: Investment[];
  currency: string;
}): ProactiveInsight[] {
  const insights: ProactiveInsight[] = [];
  const mk = currentMonthKey();
  const prevMk = getPreviousMonthKey(mk);
  const metrics = computeDashboardMetrics({ ...data, monthKey: mk });
  const catSpend = computeMonthlyCategorySpend(data.transactions, mk);
  const prevCatSpend = computeMonthlyCategorySpend(data.transactions, prevMk);

  if (data.transactions.length === 0 && data.accounts.length === 0) {
    return [
      {
        id: "empty",
        title: "Welcome to your Smart Finance Assistant",
        message: "Start by adding a bank account or logging your first transaction — every insight here is computed strictly from your real financial data.",
        tone: "info",
      },
    ];
  }

  // Pending uncategorized transactions
  if (metrics.pendingCount > 0) {
    insights.push({
      id: "pending",
      title: `${metrics.pendingCount} detected transaction${metrics.pendingCount > 1 ? "s" : ""} waiting`,
      message: `Categorize your pending detected payments to keep monthly budgets and analytics accurate.`,
      tone: "warn",
      metric: `${metrics.pendingCount} pending`,
    });
  }

  // Category MoM spikes
  for (const [cat, amount] of Object.entries(catSpend)) {
    const prev = prevCatSpend[cat] || 0;
    if (prev > 0 && amount > prev * 1.15 && amount - prev >= 300) {
      const pct = Math.round(((amount - prev) / prev) * 100);
      insights.push({
        id: `mom-${cat}`,
        title: `${cat} spending is up ${pct}%`,
        message: `You spent ${formatCurrency(amount, data.currency)} on ${cat} this month compared to ${formatCurrency(prev, data.currency)} last month.`,
        tone: pct >= 35 ? "bad" : "warn",
        metric: `+${pct}% MoM`,
      });
    }
  }

  // Budget alerts
  for (const b of data.budgets.filter((x) => x.month === mk)) {
    const spent = catSpend[b.category] || 0;
    const pct = Math.round((spent / b.monthlyLimit) * 100);
    if (pct >= 75) {
      insights.push({
        id: `budget-${b.id}`,
        title:
          pct >= 100
            ? `${b.category} budget exceeded`
            : `Already used ${pct}% of ${b.category} budget`,
        message: `Spent ${formatCurrency(spent, data.currency)} out of ${formatCurrency(b.monthlyLimit, data.currency)}. ${
          pct >= 100
            ? `Over budget by ${formatCurrency(spent - b.monthlyLimit, data.currency)}.`
            : `${formatCurrency(b.monthlyLimit - spent, data.currency)} remaining.`
        }`,
        tone: pct >= 100 ? "bad" : "warn",
        metric: `${pct}% used`,
      });
    }
  }

  // EMI commitment insight
  if (metrics.totalMonthlyEmi > 0) {
    insights.push({
      id: "emi-load",
      title: `Monthly EMI commitments: ${formatCurrency(metrics.totalMonthlyEmi, data.currency)}`,
      message:
        metrics.monthlyIncome > 0
          ? `Your EMIs account for ${metrics.emiToIncomeRatio.toFixed(1)}% of this month's income (${
              metrics.emiToIncomeRatio <= 30 ? "comfortable range" : "consider keeping below 30%"
            }).`
          : `You have ${data.loans.filter((l) => l.outstandingPrincipal > 0).length} active loan(s) totaling ${formatCurrency(metrics.totalOutstandingLoans, data.currency)}.`,
      tone: metrics.emiToIncomeRatio > 35 ? "warn" : "info",
      metric: metrics.monthlyIncome > 0 ? `${metrics.emiToIncomeRatio.toFixed(0)}% of income` : undefined,
    });
  }

  // Savings goal projection
  if (data.goals.length > 0 && metrics.monthlyNetSavings > 0) {
    const topGoal = [...data.goals].sort(
      (a, b) => a.currentAmount / a.targetAmount - b.currentAmount / b.targetAmount
    )[0];
    const remaining = Math.max(0, topGoal.targetAmount - topGoal.currentAmount);
    if (remaining > 0) {
      const monthsNeeded = Math.ceil(remaining / metrics.monthlyNetSavings);
      insights.push({
        id: `goal-${topGoal.id}`,
        title: `Goal projection: ${topGoal.name}`,
        message: `Based on your current monthly savings rate (${formatCurrency(metrics.monthlyNetSavings, data.currency)}/mo), you may reach your ${formatCurrency(topGoal.targetAmount, data.currency)} goal in ~${monthsNeeded} month${monthsNeeded === 1 ? "" : "s"}.`,
        tone: "good",
        metric: `~${monthsNeeded} mo`,
      });
    }
  }

  // Recurring pattern summary
  const recurring = detectRecurringPatterns(data.transactions);
  if (recurring.length > 0) {
    const totalRec = recurring.reduce((s, r) => s + r.averageAmount, 0);
    insights.push({
      id: "recurring",
      title: `${recurring.length} recurring payment${recurring.length > 1 ? "s" : ""} detected`,
      message: `Estimated recurring spend is ${formatCurrency(totalRec, data.currency)} across ${recurring
        .slice(0, 3)
        .map((r) => r.merchant)
        .join(", ")}.`,
      tone: "info",
      metric: `${formatCurrency(totalRec, data.currency)}`,
    });
  }

  return insights.slice(0, 8);
}

/**
 * Deterministic, zero-hallucination financial query engine that answers natural language
 * questions strictly from the user's real records.
 */
export function answerFinancialQuery(
  question: string,
  data: {
    accounts: Account[];
    transactions: Transaction[];
    budgets: Budget[];
    goals: SavingsGoal[];
    loans: Loan[];
    investments: Investment[];
    currency: string;
  }
): {
  content: string;
  highlights: { label: string; value: string; tone?: "good" | "warn" | "bad" | "neutral" }[];
} {
  const q = question.toLowerCase().trim();
  const cur = data.currency;
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const mk = currentMonthKey(now);
  const prevMk = getPreviousMonthKey(mk);
  const yearStr = String(now.getFullYear());
  const metrics = computeDashboardMetrics({ ...data, monthKey: mk });
  const catSpend = computeMonthlyCategorySpend(data.transactions, mk);
  const prevCatSpend = computeMonthlyCategorySpend(data.transactions, prevMk);

  const validTx = data.transactions.filter((t) => t.status !== "duplicate");

  if (validTx.length === 0 && data.accounts.length === 0 && data.loans.length === 0) {
    return {
      content: "I don't see any financial records yet. Add an account, transaction, loan, or load clearly labeled sample data from Settings to start getting real-data answers!",
      highlights: [],
    };
  }

  // 1. Spend today
  if (/\btoday\b/.test(q)) {
    const todayExp = validTx
      .filter((t) => t.type === "expense" && t.date.slice(0, 10) === todayStr)
      .reduce((s, t) => s + t.amount, 0);
    const todayCount = validTx.filter((t) => t.type === "expense" && t.date.slice(0, 10) === todayStr).length;
    return {
      content:
        todayCount > 0
          ? `Today you spent ${formatCurrency(todayExp, cur)} across ${todayCount} transaction${todayCount > 1 ? "s" : ""}.`
          : `You haven't recorded any expenses today (${todayStr}). Great going so far!`,
      highlights: [
        { label: "Spent Today", value: formatCurrency(todayExp, cur), tone: todayExp > 0 ? "warn" : "good" },
        { label: "Transactions", value: String(todayCount), tone: "neutral" },
        { label: "Month-to-date", value: formatCurrency(metrics.monthlyExpenses, cur), tone: "neutral" },
      ],
    };
  }

  // 2. Category-specific query (food, groceries, shopping, travel, entertainment, medical, rent, education, emi, personal care)
  const categoryAliases: [RegExp, string][] = [
    [/\b(food|dining|restaurant|swiggy|zomato|lunch|dinner|coffee)\b/, "Food & Dining"],
    [/\b(grocer|blinkit|zepto|vegetables|dmart|bigbasket)\b/, "Groceries"],
    [/\b(shop|shopping|amazon|flipkart|clothes|myntra)\b/, "Shopping"],
    [/\b(travel|transport|uber|ola|fuel|petrol|cab|flight|train)\b/, "Travel & Transportation"],
    [/\b(entertain|movie|netflix|spotify|cinema)\b/, "Entertainment"],
    [/\b(medical|health|doctor|medicine|hospital|pharmacy)\b/, "Medical & Healthcare"],
    [/\b(rent|utilit|electricity|bill|wifi|broadband|gas)\b/, "Rent & Utilities"],
    [/\b(educat|course|college|school|tuition|books)\b/, "Education"],
    [/\b(personal care|salon|gym|grooming)\b/, "Personal Care"],
  ];

  for (const [pat, category] of categoryAliases) {
    if (pat.test(q)) {
      const thisAmt = catSpend[category] || 0;
      const lastAmt = prevCatSpend[category] || 0;
      const budget = data.budgets.find((b) => b.month === mk && b.category === category);
      const deltaPct = lastAmt > 0 ? Math.round(((thisAmt - lastAmt) / lastAmt) * 100) : null;
      let msg = `You spent **${formatCurrency(thisAmt, cur)}** on **${category}** this month.`;
      if (deltaPct !== null) {
        msg += ` That is ${Math.abs(deltaPct)}% ${deltaPct >= 0 ? "more" : "less"} than last month (${formatCurrency(lastAmt, cur)}).`;
      }
      if (budget) {
        const pct = Math.round((thisAmt / budget.monthlyLimit) * 100);
        msg += ` You've used ${pct}% of your ${formatCurrency(budget.monthlyLimit, cur)} budget.`;
      }
      return {
        content: msg,
        highlights: [
          { label: `${category} (This mo)`, value: formatCurrency(thisAmt, cur), tone: budget && thisAmt > budget.monthlyLimit ? "bad" : "neutral" },
          { label: "Last month", value: formatCurrency(lastAmt, cur), tone: "neutral" },
          ...(budget
            ? [{ label: "Budget Left", value: formatCurrency(budget.monthlyLimit - thisAmt, cur), tone: (budget.monthlyLimit - thisAmt >= 0 ? "good" : "bad") as "good" | "bad" }]
            : []),
        ],
      };
    }
  }

  // 3. Upcoming EMIs / loans
  if (/\b(emi|loan|debt|mortgage|repay)\b/.test(q)) {
    const active = data.loans.filter((l) => l.outstandingPrincipal > 0);
    if (active.length === 0) {
      return {
        content: "You currently have no active loans or EMIs recorded. You're debt-free in HisaabKitab!",
        highlights: [{ label: "Monthly EMIs", value: formatCurrency(0, cur), tone: "good" }],
      };
    }
    const lines = active
      .sort((a, b) => a.dueDay - b.dueDay)
      .map((l) => `• ${l.name} (${l.lender || "Lender"}): ${formatCurrency(l.emiAmount, cur)} due on day ${l.dueDay} — Outstanding: ${formatCurrency(l.outstandingPrincipal, cur)}`)
      .join("\n");
    return {
      content: `You have ${active.length} active loan(s) with total monthly EMI commitments of **${formatCurrency(metrics.totalMonthlyEmi, cur)}**:\n${lines}`,
      highlights: [
        { label: "Monthly EMI Total", value: formatCurrency(metrics.totalMonthlyEmi, cur), tone: metrics.emiToIncomeRatio > 35 ? "bad" : "warn" },
        { label: "Outstanding Balance", value: formatCurrency(metrics.totalOutstandingLoans, cur), tone: "neutral" },
        { label: "EMI / Income", value: metrics.monthlyIncome > 0 ? `${metrics.emiToIncomeRatio.toFixed(1)}%` : "N/A", tone: metrics.emiToIncomeRatio <= 30 ? "good" : "warn" },
      ],
    };
  }

  // 4. Highest spending category
  if (/\b(highest|most|top|biggest|largest)\b/.test(q)) {
    const sorted = Object.entries(catSpend).sort((a, b) => b[1] - a[1]);
    if (sorted.length === 0) {
      return {
        content: "No expenses recorded for this month yet, so there's no top spending category.",
        highlights: [],
      };
    }
    const top3 = sorted
      .slice(0, 3)
      .map(([cat, amt], i) => `${i + 1}. ${cat}: ${formatCurrency(amt, cur)} (${Math.round((amt / Math.max(metrics.monthlyExpenses, 1)) * 100)}%)`)
      .join("\n");
    return {
      content: `Your highest expense category this month is **${sorted[0][0]}** at **${formatCurrency(sorted[0][1], cur)}**.\n\nTop categories:\n${top3}`,
      highlights: sorted.slice(0, 3).map(([cat, amt], i) => ({
        label: `#${i + 1} ${cat}`,
        value: formatCurrency(amt, cur),
        tone: i === 0 ? "warn" : "neutral",
      })),
    };
  }

  // 5. Yearly savings
  if (/\b(save|saved|saving|savings)\b/.test(q) && /\b(year|this year|annual|ytd)\b/.test(q)) {
    const ytdInc = validTx.filter((t) => t.type === "income" && t.date.startsWith(yearStr)).reduce((s, t) => s + t.amount, 0);
    const ytdExp = validTx.filter((t) => t.type === "expense" && t.date.startsWith(yearStr)).reduce((s, t) => s + t.amount, 0);
    const ytdSave = ytdInc - ytdExp;
    const rate = ytdInc > 0 ? (ytdSave / ytdInc) * 100 : 0;
    return {
      content: `So far in ${yearStr}, your recorded net savings are **${formatCurrency(ytdSave, cur)}** (${formatCurrency(ytdInc, cur)} income minus ${formatCurrency(ytdExp, cur)} expenses), giving a savings rate of **${rate.toFixed(1)}%**.`,
      highlights: [
        { label: `${yearStr} Income`, value: formatCurrency(ytdInc, cur), tone: "good" },
        { label: `${yearStr} Expenses`, value: formatCurrency(ytdExp, cur), tone: "warn" },
        { label: `${yearStr} Net Saved`, value: formatCurrency(ytdSave, cur), tone: ytdSave >= 0 ? "good" : "bad" },
      ],
    };
  }

  // 6. How much can I save next month?
  if (/\b(next month|can i save|projection|forecast|goal)\b/.test(q)) {
    const avgTrend = buildMonthlyTrend(validTx, 3).filter((m) => m.income > 0 || m.expense > 0);
    const avgIncome = avgTrend.length ? avgTrend.reduce((s, m) => s + m.income, 0) / avgTrend.length : metrics.monthlyIncome;
    const avgExpense = avgTrend.length ? avgTrend.reduce((s, m) => s + m.expense, 0) / avgTrend.length : metrics.monthlyExpenses;
    const projected = Math.max(0, avgIncome - avgExpense);
    const optimized = projected + avgExpense * 0.1;
    let extra = "";
    if (data.goals.length > 0 && projected > 0) {
      const g = data.goals[0];
      const rem = Math.max(0, g.targetAmount - g.currentAmount);
      extra = ` At this pace, your "${g.name}" goal (${formatCurrency(rem, cur)} left) can be reached in ~${Math.ceil(rem / projected)} months.`;
    }
    return {
      content: `Based on your recent ${avgTrend.length || 1}-month average, you can realistically save **${formatCurrency(projected, cur)}** next month. By trimming discretionary expenses by 10%, you could push that to **${formatCurrency(optimized, cur)}**.${extra}`,
      highlights: [
        { label: "Baseline Projection", value: formatCurrency(projected, cur), tone: projected > 0 ? "good" : "bad" },
        { label: "With 10% Trim", value: formatCurrency(optimized, cur), tone: "good" },
        { label: "Active EMIs", value: formatCurrency(metrics.totalMonthlyEmi, cur), tone: "neutral" },
      ],
    };
  }

  // 7. Net worth / balance / investment summary
  if (/\b(net worth|balance|account|invest|portfolio|budget|score|summary|overview)\b/.test(q)) {
    return {
      content: `Here is your live financial snapshot:\n• Bank + Cash Balance: ${formatCurrency(metrics.totalBankBalance + metrics.totalCashBalance, cur)}\n• Investments Value: ${formatCurrency(metrics.totalInvestmentsValue, cur)}\n• Outstanding Loans & Card Dues: ${formatCurrency(metrics.totalOutstandingLoans + metrics.totalCreditCardOutstanding, cur)}\n• Net Worth: **${formatCurrency(metrics.netWorth, cur)}**\n• Financial Health Score: **${metrics.healthScore.score}/100 (${metrics.healthScore.grade})**`,
      highlights: [
        { label: "Net Worth", value: formatCurrency(metrics.netWorth, cur), tone: metrics.netWorth >= 0 ? "good" : "bad" },
        { label: "Health Score", value: `${metrics.healthScore.score}/100`, tone: metrics.healthScore.score >= 70 ? "good" : "warn" },
        { label: "Budget Left", value: formatCurrency(metrics.monthlyBudgetRemaining, cur), tone: metrics.monthlyBudgetRemaining >= 0 ? "good" : "bad" },
      ],
    };
  }

  // Default comprehensive overview grounded in real data
  const topCat = Object.entries(catSpend).sort((a, b) => b[1] - a[1])[0];
  return {
    content: `Here's a quick summary from your actual records this month:\n• Income: **${formatCurrency(metrics.monthlyIncome, cur)}**\n• Expenses: **${formatCurrency(metrics.monthlyExpenses, cur)}**${topCat ? ` (top: ${topCat[0]} at ${formatCurrency(topCat[1], cur)})` : ""}\n• Net Savings: **${formatCurrency(metrics.monthlyNetSavings, cur)}** (${metrics.savingsRate.toFixed(1)}% rate)\n• EMI Commitments: **${formatCurrency(metrics.totalMonthlyEmi, cur)}**\n\nTry asking: "How much did I spend today?", "How much on food this month?", "What are my upcoming EMIs?", or "How much can I save next month?"`,
    highlights: [
      { label: "Income", value: formatCurrency(metrics.monthlyIncome, cur), tone: "good" },
      { label: "Expenses", value: formatCurrency(metrics.monthlyExpenses, cur), tone: "warn" },
      { label: "Health Score", value: `${metrics.healthScore.score}/100`, tone: metrics.healthScore.score >= 65 ? "good" : "warn" },
    ],
  };
}
