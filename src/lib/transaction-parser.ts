import type { ExpenseCategory, IncomeSource, PaymentMethod, Transaction } from "@/types/finance";

/**
 * Scrub sensitive banking fragments (OTPs, CVVs, PINs, passwords)
 * before storing any raw notification/SMS preview.
 */
export function scrubSensitiveText(raw: string): string {
  return raw
    .replace(/\b(otp|one[\s-]?time[\s-]?password|mpin|upi[\s-]?pin|pin|cvv|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, "$1 [REDACTED]")
    .replace(/\b\d{12,16}\b/g, (m) => `XXXX${m.slice(-4)}`)
    .trim()
    .slice(0, 280);
}

/** Returns true if a notification/SMS is purely an OTP or security alert — skip ingestion! */
export function isOtpOrSecurityMessage(raw: string): boolean {
  const lower = raw.toLowerCase();
  const hasOtp = /\b(otp|one time password|verification code|login code|do not share|never share.*pin|cvv)\b/.test(lower);
  const hasMoney = /(?:rs\.?|inr|₹)\s*[\d,]+(?:\.\d{1,2})?/i.test(raw);
  const hasDebitCredit = /\b(debited|credited|paid|sent|spent|received|purchase|txn)\b/i.test(lower);
  return hasOtp && !(hasMoney && hasDebitCredit);
}

const MERCHANT_CATEGORY_RULES: { keywords: RegExp; category: ExpenseCategory; label?: string }[] = [
  { keywords: /\b(swiggy|zomato|mcdonald|kfc|domino|pizza|starbucks|cafe|coffee|restaurant|dining|burger|biryani|chai|bakery|barbeque|subway|haldiram|food)\b/i, category: "Food & Dining" },
  { keywords: /\b(blinkit|zepto|instamart|bigbasket|dmart|reliance fresh|grocer|supermarket|vegetables|milk|dairy|more mega|nature'?s basket|spencer)\b/i, category: "Groceries" },
  { keywords: /\b(amazon|flipkart|myntra|ajio|meesho|nykaa|croma|tatacliq|uniqlo|zara|h&m|decathlon|ikea|apple store|shopping|mall|lifestyle|westside)\b/i, category: "Shopping" },
  { keywords: /\b(uber|ola|rapido|irctc|makemytrip|goibibo|indigo|air india|vistara|metro|petrol|diesel|fuel|hpcl|bpcl|iocl|shell|fastag|toll|redbus|flight|train|cab|auto|parking)\b/i, category: "Travel & Transportation" },
  { keywords: /\b(netflix|spotify|prime video|hotstar|jiohotstar|bookmyshow|pvr|inox|youtube|gaming|steam|playstation|xbox|sony liv|zee5|apple music|cinema|movie)\b/i, category: "Entertainment" },
  { keywords: /\b(apollo|pharmeasy|1mg|netmeds|medplus|hospital|clinic|doctor|pharmacy|lab|diagnostic|dental|health|medical|practo|cult\.?fit)\b/i, category: "Medical & Healthcare" },
  { keywords: /\b(rent|nobroker|electricity|bescom|tata power|adani|mseb|water bill|broadband|jiofiber|airtel|act fibernet|gas|indane|bharatgas|piped gas|maintenance|society|recharge|mobile bill|vi prepaid)\b/i, category: "Rent & Utilities" },
  { keywords: /\b(udemy|coursera|school|college|tuition|fees|university|books|kindle|byju|unacademy|exam|education|certification)\b/i, category: "Education" },
  { keywords: /\b(emi|loan|bajaj finserv|hdfc bank loan|sbi loan|icici loan|nach|ecs|home loan|car loan|auto debit.*loan)\b/i, category: "EMI & Loans" },
  { keywords: /\b(zerodha|groww|upstox|kuvera|coin|mutual fund|sip|nippon|sbi mf|hdfc mf|icici pru|axis mf|ppf|nps|smallcase|etf|indmoney|angel one|stocks?)\b/i, category: "Investments" },
  { keywords: /\b(salon|urban company|barber|spa|gym|fitness|skincare|cosmetic|haircut|grooming|sephora|mamaearth|minimalist)\b/i, category: "Personal Care" },
];

export function suggestCategory(
  merchant: string,
  description: string = "",
  type: "expense" | "income" = "expense",
  history: Transaction[] = []
): ExpenseCategory | IncomeSource {
  const combined = `${merchant} ${description}`.trim();
  const lowerMerchant = merchant.trim().toLowerCase();

  if (type === "income") {
    if (/\b(salary|payroll|sal cr|neft.*salary)\b/i.test(combined)) return "Monthly Salary";
    if (/\b(cashback|reward|refund|scratch card)\b/i.test(combined)) return "Cashback";
    if (/\b(interest|int\.? pd|fd int|savings int|dividend)\b/i.test(combined)) return "Interest";
    if (/\b(bonus|incentive|appraisal)\b/i.test(combined)) return "Bonuses";
    if (/\b(freelanc|upwork|fiverr|consulting|invoice|stripe)\b/i.test(combined)) return "Freelancing";
    if (/\b(business|client|razorpay|settlement|sales)\b/i.test(combined)) return "Business Income";
    return "Other Income";
  }

  // Learn from the user's own previous categorizations first!
  if (lowerMerchant.length >= 3 && history.length > 0) {
    const matchCounts = new Map<string, number>();
    for (const tx of history) {
      if (
        tx.type === "expense" &&
        tx.status === "confirmed" &&
        tx.category !== "Uncategorized" &&
        tx.merchant.toLowerCase().includes(lowerMerchant)
      ) {
        matchCounts.set(tx.category, (matchCounts.get(tx.category) || 0) + 1);
      }
    }
    let bestCat = "";
    let bestCount = 0;
    for (const [cat, count] of matchCounts) {
      if (count > bestCount) {
        bestCat = cat;
        bestCount = count;
      }
    }
    if (bestCat) return bestCat as ExpenseCategory;
  }

  // Rule-based Indian & global merchant detection
  for (const rule of MERCHANT_CATEGORY_RULES) {
    if (rule.keywords.test(combined)) return rule.category;
  }

  return "Other";
}

export interface ParsedTransactionDraft {
  amount: number;
  type: "expense" | "income";
  merchant: string;
  paymentMethod: PaymentMethod;
  suggestedCategory: ExpenseCategory | IncomeSource;
  externalRef?: string;
  accountLast4?: string;
  date: string;
  dedupeHash: string;
  rawPreview: string;
  confidence: "high" | "medium" | "low";
  skipped?: boolean;
  skipReason?: string;
}

export function computeDedupeHash(
  amount: number,
  type: string,
  merchant: string,
  dateIso: string,
  externalRef?: string
): string {
  if (externalRef && externalRef.length >= 6) {
    return `ref:${externalRef.toUpperCase()}`;
  }
  const day = dateIso.slice(0, 10);
  const normMerchant = merchant.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 18);
  return `tx:${type}:${amount.toFixed(2)}:${day}:${normMerchant}`;
}

export function detectPaymentMethod(text: string, sourceApp?: string): PaymentMethod {
  const combined = `${sourceApp || ""} ${text}`.toLowerCase();
  if (/google pay|gpay|com\.google\.android\.apps\.nbu\.paisa|tez/.test(combined)) return "Google Pay";
  if (/phonepe|com\.phonepe/.test(combined)) return "PhonePe";
  if (/paytm|net\.one97\.paytm/.test(combined)) return "Paytm";
  if (/bhim|in\.org\.npci\.upiapp/.test(combined)) return "BHIM UPI";
  if (/credit\s*card|cc\s*ending|card\s*xx/.test(combined)) return "Credit Card";
  if (/debit\s*card|pos\s*txn|atm/.test(combined)) return "Debit Card";
  if (/nach|ecs|auto[\s-]?debit|mandate/.test(combined)) return "Auto-Debit / NACH";
  if (/net\s*banking|imps|neft|rtgs|internet\s*banking/.test(combined)) return "Internet Banking";
  if (/upi/.test(combined)) return "Google Pay";
  return "Other";
}

/**
 * Parses Indian UPI / GPay / PhonePe / Paytm / BHIM / Bank SMS / Card alert notifications
 * into a structured transaction draft with merchant detection and category suggestion.
 */
export function parseTransactionText(
  rawText: string,
  options?: { sourceApp?: string; timestamp?: string; history?: Transaction[] }
): ParsedTransactionDraft | null {
  const text = rawText.trim();
  if (!text) return null;

  if (isOtpOrSecurityMessage(text)) {
    return {
      amount: 0,
      type: "expense",
      merchant: "",
      paymentMethod: "Other",
      suggestedCategory: "Other",
      date: options?.timestamp || new Date().toISOString(),
      dedupeHash: "",
      rawPreview: scrubSensitiveText(text),
      confidence: "low",
      skipped: true,
      skipReason: "OTP / security message ignored for your privacy.",
    };
  }

  // Extract amount (₹450, Rs. 1,250.50, INR 450, "Paid 450 to ...")
  const amountPatterns = [
    /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /\b(?:paid|sent|spent|debited|credited|received)\s+(?:by\s+)?(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s*(?:debited|credited|paid|sent|received)/i,
  ];
  let amount = 0;
  for (const pat of amountPatterns) {
    const m = text.match(pat);
    if (m?.[1]) {
      const val = parseFloat(m[1].replace(/,/g, ""));
      if (Number.isFinite(val) && val > 0 && val < 10_00_00_000) {
        amount = val;
        break;
      }
    }
  }
  if (!amount) return null;

  // Detect debit vs credit
  const isIncome =
    /\b(credited|received|deposited|salary|cashback|refund|you got|paid you)\b/i.test(text) &&
    !/\b(debited|paid to|sent to|spent|purchase|withdrawn|you paid)\b/i.test(text);
  const type: "expense" | "income" = isIncome ? "income" : "expense";

  // Extract merchant / counterparty
  const merchantPatterns = [
    /\b(?:paid\s+to|sent\s+to|transfer\s+to|to)\s+([A-Za-z0-9&'.\- ]{2,36}?)(?=\s+(?:on|via|using|from|ref|utr|upi|at|for|avl|bal|\.|,|$))/i,
    /\b(?:at)\s+([A-Za-z0-9&'.\- ]{2,36}?)(?=\s+(?:on|via|using|from|ref|utr|upi|avl|bal|\.|,|$))/i,
    /\b(?:from)\s+([A-Za-z0-9&'.\- ]{2,36}?)(?=\s+(?:on|via|using|ref|utr|upi|avl|bal|towards|\.|,|$))/i,
    /\bInfo:\s*(?:UPI\/[A-Z0-9]+\/)?([A-Za-z0-9&'.\- ]{2,32})/i,
  ];
  let merchant = "";
  for (const pat of merchantPatterns) {
    const m = text.match(pat);
    if (m?.[1]) {
      const cleaned = m[1].replace(/\s+/g, " ").trim();
      if (
        cleaned.length >= 2 &&
        !/^(rs|inr|your|a\/c|acct|account|bank|card|upi)$/i.test(cleaned)
      ) {
        merchant = cleaned
          .split(" ")
          .map((w) => (w.length > 2 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
          .join(" ");
        break;
      }
    }
  }
  if (!merchant) merchant = isIncome ? "Incoming Transfer" : "Unknown Merchant";

  // Extract UPI Ref / UTR
  const refMatch = text.match(/\b(?:upi\s*ref(?:\s*no\.?)?|utr|ref(?:\s*no\.?)?|txn\s*id)[:.\s#-]*([A-Za-z0-9]{8,22})/i);
  const externalRef = refMatch?.[1];

  // Extract last 4 digits of account / card
  const accMatch = text.match(/\b(?:a\/c|acct|account|card)\s*(?:no\.?)?\s*(?:ending\s*(?:with|in)?|xx+|\*+)\s*(\d{3,4})\b/i);
  const accountLast4 = accMatch?.[1];

  const paymentMethod = detectPaymentMethod(text, options?.sourceApp);
  const suggested = suggestCategory(merchant, text, type, options?.history || []);
  const date = options?.timestamp || new Date().toISOString();
  const dedupeHash = computeDedupeHash(amount, type, merchant, date, externalRef);
  const confidence =
    merchant !== "Unknown Merchant" && (externalRef || paymentMethod !== "Other")
      ? "high"
      : merchant !== "Unknown Merchant" || paymentMethod !== "Other"
      ? "medium"
      : "low";

  return {
    amount,
    type,
    merchant,
    paymentMethod,
    suggestedCategory: suggested,
    externalRef,
    accountLast4,
    date,
    dedupeHash,
    rawPreview: scrubSensitiveText(text),
    confidence,
  };
}

/** Detect potential duplicates against existing transactions (same ref OR same amount+type within 24h) */
export function findDuplicateTransaction(
  candidate: { amount: number; type: string; merchant: string; date: string; externalRef?: string; dedupeHash?: string },
  existing: Transaction[]
): Transaction | undefined {
  const cTime = new Date(candidate.date).getTime();
  const cHash = candidate.dedupeHash || computeDedupeHash(candidate.amount, candidate.type, candidate.merchant, candidate.date, candidate.externalRef);

  return existing.find((tx) => {
    if (tx.status === "duplicate") return false;
    if (candidate.externalRef && tx.externalRef && candidate.externalRef.toUpperCase() === tx.externalRef.toUpperCase()) {
      return true;
    }
    if (tx.dedupeHash && tx.dedupeHash === cHash) return true;
    if (tx.type === candidate.type && Math.abs(tx.amount - candidate.amount) < 0.01) {
      const tTime = new Date(tx.date).getTime();
      const diffHours = Math.abs(cTime - tTime) / (1000 * 60 * 60);
      const sameMerchant =
        tx.merchant.toLowerCase().trim() === candidate.merchant.toLowerCase().trim() ||
        !candidate.merchant ||
        candidate.merchant === "Unknown Merchant";
      if (diffHours <= 24 && sameMerchant) return true;
    }
    return false;
  });
}

/** Detect recurring transactions (merchants appearing >= 2 times with similar amount ~25-35 days or 6-8 days apart) */
export interface RecurringPattern {
  merchant: string;
  category: string;
  averageAmount: number;
  interval: "weekly" | "monthly";
  occurrences: number;
  lastDate: string;
  nextExpectedDate: string;
  paymentMethod: PaymentMethod;
}

export function detectRecurringPatterns(transactions: Transaction[]): RecurringPattern[] {
  const groups = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    if (tx.type !== "expense" || tx.status === "duplicate") continue;
    const key = tx.merchant.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (key.length < 3) continue;
    const arr = groups.get(key) || [];
    arr.push(tx);
    groups.set(key, arr);
  }

  const patterns: RecurringPattern[] = [];
  for (const [, list] of groups) {
    const sorted = [...list].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const explicitRecurring = sorted.some((t) => t.isRecurring);
    if (sorted.length < 2 && !explicitRecurring) continue;

    const avg = sorted.reduce((s, t) => s + t.amount, 0) / sorted.length;
    const varianceOk = sorted.every((t) => Math.abs(t.amount - avg) <= avg * 0.2);
    if (!varianceOk && !explicitRecurring) continue;

    let interval: "weekly" | "monthly" = "monthly";
    if (sorted.length >= 2) {
      const diffs: number[] = [];
      for (let i = 1; i < sorted.length; i++) {
        diffs.push((new Date(sorted[i].date).getTime() - new Date(sorted[i - 1].date).getTime()) / (1000 * 60 * 60 * 24));
      }
      const avgDiff = diffs.reduce((a, b) => a + b, 0) / diffs.length;
      if (avgDiff >= 5 && avgDiff <= 10) interval = "weekly";
      else if ((avgDiff >= 24 && avgDiff <= 38) || explicitRecurring) interval = "monthly";
      else if (!explicitRecurring) continue;
    }

    const last = sorted[sorted.length - 1];
    const nextDate = new Date(last.date);
    nextDate.setDate(nextDate.getDate() + (interval === "weekly" ? 7 : 30));

    patterns.push({
      merchant: last.merchant,
      category: last.category,
      averageAmount: Math.round(avg),
      interval,
      occurrences: sorted.length,
      lastDate: last.date,
      nextExpectedDate: nextDate.toISOString(),
      paymentMethod: last.paymentMethod,
    });
  }

  return patterns.sort((a, b) => b.averageAmount - a.averageAmount);
}

/**
 * Splits a multi-message SMS inbox paste (separated by blank lines or repeated
 * bank SMS headers) and returns every valid debit/credit draft, ignoring OTPs.
 */
export function parseMultipleTransactionMessages(
  bulkText: string,
  history: Transaction[] = []
): { drafts: ParsedTransactionDraft[]; skippedOtp: number } {
  const chunks = bulkText
    .split(/\n\s*\n+|(?=^\s*(?:Dear Customer|Alert|Your A\/c|INR\s|Rs\.?\s|Paid\s|Sent\s|Debited|Credited))/gim)
    .map((c) => c.trim())
    .filter((c) => c.length >= 8);

  const drafts: ParsedTransactionDraft[] = [];
  let skippedOtp = 0;

  for (const chunk of chunks) {
    const parsed = parseTransactionText(chunk, { history });
    if (!parsed) continue;
    if (parsed.skipped) {
      skippedOtp++;
      continue;
    }
    drafts.push(parsed);
  }

  return { drafts, skippedOtp };
}
