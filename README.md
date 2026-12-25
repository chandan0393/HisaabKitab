# HisaabKitab — Smart Personal Finance & Expense Tracker

A modern, animated, mobile-first Personal Finance Management Web Application built with **Next.js 15 (App Router)**, **React 19**, **Tailwind CSS v4**, **Framer Motion**, **Recharts**, **Supabase / PostgreSQL (RLS)**, **Web Push PWA**, and a companion **Android Notification Listener app** (`/android-companion`).

---

## Highlights & Features

1. **Automatic Transaction Detection**
   - Real-time popup: *"New transaction detected!"* showing Amount, Payment Method, Merchant, Date/Time, UPI Ref, Smart Category suggestion, Notes, Tags, and Reimbursable toggle.
   - **Smart SMS / Notification Parser** supporting GPay, PhonePe, Paytm, BHIM UPI, Credit/Debit cards & Net Banking alerts (automatically ignores & redacts OTPs, PINs, and CVVs).
   - **Android Companion App (`/android-companion`)** using `NotificationListenerService` + HTTPS webhook ingestion.
   - **iOS Integration Guide (`docs/IOS_INTEGRATION.md`)** with Apple Shortcuts automation blueprint.
   - **CSV / Excel Statement Import**, automatic merchant & category suggestion (learns from your history!), duplicate detection, and recurring payment detection.
2. **Complete Dashboard** — Bank Balance, Cash Balance, Monthly Income, Expenses, Savings, Investments, Outstanding Loans, EMI Payments, Credit Card Dues, Budget Remaining, **Financial Health Score (0–100)**, interactive charts & widget customization.
3. **Expense & Income Management** — Split transactions into multiple categories, reimbursable tracking, tags, notes, receipt attachments, Daily/Weekly/Monthly/Yearly views, multi-faceted filters & search.
4. **Bank Accounts & Reconciliation** — Savings, Salary, Current, Cash Wallet, Credit Cards with explicit `Manual`, `Imported`, or `Connected` balance source badges, utilization bars & statement reconciliation.
5. **EMI & Loan Management** — Repayment progress bars, record EMI paid, closure date estimation, **Interactive Prepayment Calculator**, and full **Amortization Schedule**.
6. **Savings Goals** — Animated progress rings, required monthly savings calculation & confetti milestone celebrations (25/50/75/100%).
7. **Monthly Budget Planner** — Category limits, daily safe spend, suggested adjustments & automatic alerts at **50%, 75%, 90%, and 100%**.
8. **Investments Portfolio** — Mutual Funds/SIPs, Stocks, FDs, PPF/EPF, Gold/SGB, Bonds, Crypto & allocation breakdown.
9. **Financial Reports & Analytics** — MoM spending deltas, savings rate, EMI-to-income ratio, payment method stats, highest spending days & **PDF / Excel (`.xlsx`) / CSV exports**.
10. **Smart AI Financial Assistant** — Answers grounded strictly in your real financial records (zero hallucinations!), plus optional `GEMINI_API_KEY` enhancement.
11. **Notifications Center & Security** — All 9 alert types, customizable preferences, Web Push, PIN Lock, Auto Session Timeout, AES-256-GCM Encrypted Backup & Restore.

> **No Fake Data Policy:** Every new account starts completely empty. Sample data is only loaded when you explicitly click **Explore Sample Data** and is clearly badged as `Sample` with a 1-click **Clear Sample Data** button.

---

## Project Architecture

```text
HisaabKitab/
├── android-companion/           # Kotlin Android NotificationListenerService app
├── docs/IOS_INTEGRATION.md      # Apple Shortcuts & iOS alternatives guide
├── supabase/schema.sql          # PostgreSQL schema with strict Row Level Security
├── public/
│   ├── manifest.webmanifest     # PWA installable manifest
│   ├── sw.js                    # Offline shell & Web Push service worker
│   └── icon.svg
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── transactions/ingest/route.ts   # Android/iOS webhook ingestion
    │   │   ├── ai/chat/route.ts               # Real-data grounded AI endpoint
    │   │   ├── push/subscribe/route.ts        # Web Push registration
    │   │   ├── push/send/route.ts             # Web Push dispatch
    │   │   └── health/route.ts                # Integration status API
    │   ├── globals.css
    │   ├── layout.tsx
    │   └── page.tsx
    ├── components/
    │   ├── providers/FinanceProvider.tsx      # Unified state, auth & CRUD store
    │   ├── auth/                              # AuthScreen & PinLockScreen
    │   ├── modals/                            # DetectedTx, AddTx & Ctrl+K Palette
    │   ├── ui/Primitives.tsx                  # Reusable animated UI kit
    │   ├── views/                             # All 11 full-featured modules
    │   └── AppShell.tsx                       # Collapsible sidebar + Mobile nav
    ├── lib/
    │   ├── analytics.ts         # Health score, amortization, AI query engine
    │   ├── transaction-parser.ts# SMS/UPI parser, privacy scrubber, dedupe, recurring
    │   ├── export-utils.ts      # CSV, Excel (.xlsx) & PDF import/export
    │   ├── crypto-backup.ts     # AES-256-GCM encrypted backup & restore
    │   ├── sample-data.ts       # Optional clearly labeled sample dataset
    │   ├── format.ts            # INR/multi-currency formatting & crypto helpers
    │   └── supabase/            # Browser & Admin Supabase clients
    └── types/finance.ts
```

---

## Quick Start (Local Development)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app works immediately in **Local Vault Mode** (private per-user isolated storage on your device) even before configuring Supabase!

---

## Optional Cloud Setup (Supabase + Gemini AI + Web Push)

1. Copy `.env.example` to `.env.local`.
2. **Supabase (Auth + PostgreSQL + Cross-Device Sync)**:
   - Create a free project at [supabase.com](https://supabase.com).
   - Open **SQL Editor** and run the full contents of [`supabase/schema.sql`](./supabase/schema.sql).
   - Copy your `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into `.env.local`.
3. **Gemini AI (Optional)**:
   - Set `GEMINI_API_KEY` to enhance natural-language coaching. Without it, the built-in real-data analytical engine handles all queries accurately.
4. **Web Push (Optional)**:
   - Run `npx web-push generate-vapid-keys` and set `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`.

---

## Deploying to Vercel via GitHub

1. Push this repository to GitHub.
2. Import the repository in [vercel.com](https://vercel.com).
3. Add your environment variables from `.env.example` in **Project Settings → Environment Variables**.
4. Click **Deploy** — Vercel builds and hosts both the Next.js frontend and API routes automatically.

---

## Security & Privacy Commitments

- Zero storage of UPI PINs, OTPs, CVVs, or banking passwords.
- Never initiates bank transfers or payments automatically.
- Android device tokens are stored only as **SHA-256 hashes**.
- Supabase tables enforce `auth.uid() = user_id` Row Level Security.
- Optional PIN Lock, Auto Session Timeout, and AES-256-GCM password-encrypted backups.
