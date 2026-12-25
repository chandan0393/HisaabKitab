# iOS Automatic Transaction Detection Guide

Because Apple iOS strictly restricts background access to third-party app notifications (such as Google Pay, PhonePe, Paytm, or SMS inbox), a normal web app or iOS app **cannot** silently read notifications from other apps in the background.

HisaabKitab supports **three official, Apple-compliant methods** for iOS users:

## 1. Apple Shortcuts Automation (Instant Automatic Capture)
Use Apple's built-in **Shortcuts** app to trigger a secure webhook whenever you receive a bank transaction SMS/Email or tap with Apple Wallet:

1. Open **HisaabKitab → Settings → Integrations & Pairing** and generate an **iOS Shortcuts** pairing token.
2. On your iPhone, open **Shortcuts → Automation → New Automation**.
3. Choose either:
   - **Transaction** (for Apple Pay / Wallet payments), OR
   - **Message** (filter sender/text containing `debited` or `credited` or `UPI`).
4. Set to **Run Immediately** (no extra confirmation tap needed).
5. Add action: **Get Contents of URL**:
   - **URL**: `https://YOUR_DEPLOYED_DOMAIN/api/transactions/ingest`
   - **Method**: `POST`
   - **Headers**:
     - `Content-Type`: `application/json`
     - `Authorization`: `Bearer YOUR_PAIRING_TOKEN`
   - **Request Body (JSON)**:
     ```json
     {
       "platform": "ios",
       "sourceApp": "iOS Shortcut",
       "rawText": "[Shortcut Input / Message Content]"
     }
     ```
6. HisaabKitab automatically scrubs OTPs/PINs, detects amount/merchant/payment app, checks duplicates, and creates a pending categorization alert!

## 2. Smart SMS / Alert Paste (Zero Setup)
Open HisaabKitab on iPhone Safari (or install it to Home Screen as a PWA) → **Transactions → Auto-Detect Lab** → paste any copied payment SMS or UPI alert.

## 3. CSV / Excel Bank Statement Import
Export your monthly statement from your bank's mobile app or net banking portal (`.csv`, `.xlsx`, `.xls`) and upload it under **Transactions → Import CSV/Excel**. Duplicate transactions are detected and skipped automatically.
