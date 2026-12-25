import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ExpenseCategory, PaymentMethod } from "@/types/finance";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const CURRENCY_LOCALES: Record<string, string> = {
  INR: "en-IN",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
};

export function currencySymbol(currency: string = "INR"): string {
  return CURRENCY_SYMBOLS[currency] || "₹";
}

export function formatCurrency(
  amount: number,
  currency: string = "INR",
  options?: { compact?: boolean; decimals?: number; sign?: boolean }
): string {
  const locale = CURRENCY_LOCALES[currency] || "en-IN";
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const signPrefix =
    safe < 0 ? "-" : options?.sign && safe > 0 ? "+" : "";

  if (options?.compact) {
    if (currency === "INR") {
      if (abs >= 1_00_00_000) return `${signPrefix}₹${(abs / 1_00_00_000).toFixed(2)}Cr`;
      if (abs >= 1_00_000) return `${signPrefix}₹${(abs / 1_00_000).toFixed(2)}L`;
      if (abs >= 1_000) return `${signPrefix}₹${(abs / 1_000).toFixed(1)}k`;
    } else {
      const sym = currencySymbol(currency);
      if (abs >= 1_000_000) return `${signPrefix}${sym}${(abs / 1_000_000).toFixed(2)}M`;
      if (abs >= 1_000) return `${signPrefix}${sym}${(abs / 1_000).toFixed(1)}k`;
    }
  }

  const formatted = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: options?.decimals ?? (Number.isInteger(safe) ? 0 : 2),
    maximumFractionDigits: options?.decimals ?? 2,
  }).format(abs);

  return `${signPrefix}${formatted}`;
}

export function currentMonthKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthKeyFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return currentMonthKey();
  return currentMonthKey(d);
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatShortDate(iso);
}

export function makeId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const CATEGORY_COLORS: Record<string, string> = {
  "Food & Dining": "#F97316",
  Groceries: "#10B981",
  Shopping: "#EC4899",
  "Travel & Transportation": "#06B6D4",
  Entertainment: "#8B5CF6",
  "Medical & Healthcare": "#EF4444",
  "Rent & Utilities": "#6366F1",
  Education: "#3B82F6",
  "EMI & Loans": "#F43F5E",
  Investments: "#14B8A6",
  "Personal Care": "#D946EF",
  Other: "#64748B",
  "Monthly Salary": "#10B981",
  Freelancing: "#0EA5E9",
  "Business Income": "#6366F1",
  Interest: "#14B8A6",
  Cashback: "#F59E0B",
  Bonuses: "#22C55E",
  "Other Income": "#84CC16",
  Transfer: "#94A3B8",
  Uncategorized: "#F59E0B",
};

export function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category] || "#6366F1";
}

export const PAYMENT_METHOD_COLORS: Record<PaymentMethod, string> = {
  "Google Pay": "#4285F4",
  PhonePe: "#5F259F",
  Paytm: "#00BAF2",
  "BHIM UPI": "#F58220",
  "Credit Card": "#F43F5E",
  "Debit Card": "#0EA5E9",
  "Internet Banking": "#6366F1",
  Cash: "#10B981",
  "Auto-Debit / NACH": "#8B5CF6",
  Other: "#64748B",
};

export const CATEGORY_EMOJI: Record<ExpenseCategory | string, string> = {
  "Food & Dining": "🍽️",
  Groceries: "🛒",
  Shopping: "🛍️",
  "Travel & Transportation": "🚗",
  Entertainment: "🎬",
  "Medical & Healthcare": "🏥",
  "Rent & Utilities": "🏠",
  Education: "📚",
  "EMI & Loans": "🏦",
  Investments: "📈",
  "Personal Care": "✨",
  Other: "📌",
  "Monthly Salary": "💼",
  Freelancing: "💻",
  "Business Income": "🏢",
  Interest: "💰",
  Cashback: "🎁",
  Bonuses: "🎉",
  "Other Income": "➕",
  Transfer: "🔄",
  Uncategorized: "❓",
};

/** Safe SHA-256 hash using Web Crypto (works in browser & Node 18+) */
export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Generate a cryptographically random device pairing token */
export function generatePairingToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const b64 = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `hk_live_${b64}`;
}
