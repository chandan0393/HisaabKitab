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
  "Food & Dining": "#16A36A",
  Groceries: "#2D8A6E",
  Shopping: "#3B4A54",
  "Travel & Transportation": "#4E6E81",
  Entertainment: "#6B7280",
  "Medical & Healthcare": "#C95A5A",
  "Rent & Utilities": "#1F2937",
  Education: "#5B6F82",
  "EMI & Loans": "#8A5A44",
  Investments: "#0D7C56",
  "Personal Care": "#7A828C",
  Other: "#9CA3AF",
  "Monthly Salary": "#16A36A",
  Freelancing: "#22B87A",
  "Business Income": "#0D7C56",
  Interest: "#3D8C72",
  Cashback: "#C88A14",
  Bonuses: "#16A36A",
  "Other Income": "#5B9E82",
  Transfer: "#94A3B8",
  Uncategorized: "#C88A14",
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

/**
 * Pure-JS SHA-256 fallback for insecure HTTP origins (e.g. LAN http://192.168.x.x:3000)
 * where browsers disable window.crypto.subtle.
 */
function sha256Fallback(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const W = new Uint32Array(64);

  for (let i = 0; i < paddedLen; i += 64) {
    for (let t = 0; t < 16; t++) W[t] = view.getUint32(i + t * 4, false);
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
      const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, "0"))
    .join("");
}

/** Safe SHA-256 hash using Web Crypto (HTTPS/localhost) with pure-JS fallback (LAN HTTP) */
export async function sha256Hex(input: string): Promise<string> {
  if (typeof globalThis !== "undefined" && globalThis.crypto?.subtle) {
    try {
      const data = new TextEncoder().encode(input);
      const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      // fall through to JS fallback
    }
  }
  return sha256Fallback(input);
}

/** Generate a cryptographically random device pairing token */
export function generatePairingToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof globalThis !== "undefined" && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const b64 = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `hk_live_${b64}`;
}
