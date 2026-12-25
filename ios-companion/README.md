# HisaabKitab for iOS (iPhone & iPad)

You have **three ways** to run HisaabKitab on your iPhone:

---

## Option 1: Instant Install as an iPhone App (Zero Mac / Zero Xcode Needed — Recommended Today!)

HisaabKitab ships with a real `180×180` `apple-touch-icon.png`, `192×192` / `512×512` PNG icons, Dynamic Island & Home Indicator safe areas, no auto-zoom inputs, and full-screen standalone mode:

1. Open your HisaabKitab link in **Safari** on your iPhone:
   - Local Wi-Fi (while server runs): `http://192.168.0.104:3000`
   - Worldwide HTTPS (after deploying to Vercel): `https://your-app.vercel.app`
2. Tap the **Share** button (square with arrow pointing up).
3. Scroll down and tap **Add to Home Screen** → **Add**.
4. Launch **HisaabKitab** from your Home Screen — it opens full-screen like a native iPhone app!

### Automatic Expense Detection on iPhone (Apple Shortcuts)
1. Open **HisaabKitab → Settings → Integrations & Pairing**, generate an **iOS Shortcuts** pairing token.
2. Open Apple **Shortcuts → Automation → + → Create Automation**.
3. Pick **Transaction** (for Apple Pay / Wallet) or **Message** (filter for `debited`, `credited`, or `UPI`).
4. Set **Run Immediately**, add action **Get Contents of URL**:
   - `POST https://your-app.vercel.app/api/transactions/ingest`
   - Header `Content-Type`: `application/json`
   - Header `Authorization`: `Bearer YOUR_PAIRING_TOKEN`
   - JSON Body: `{"platform":"ios","sourceApp":"Apple Shortcut","rawText":"[Shortcut Input]"}`

---

## Option 2: Get a Real Installable `.ipa` File (No Mac Needed — Free Cloud Build!)

This repository includes an automated **GitHub Actions macOS workflow** ([`.github/workflows/build-ios.yml`](../.github/workflows/build-ios.yml)) and **XcodeGen spec** ([`project.yml`](./project.yml)) that compiles a real `HisaabKitab.ipa` binary in the cloud:

1. Push this project folder to a **GitHub** repository.
2. On GitHub, open the **Actions** tab → select **Build iOS App (.ipa)** → click **Run workflow**.
   - *(Tip: Paste your deployed Vercel HTTPS URL into `server_url` so the iPhone app works from anywhere!)*
3. Wait ~2–3 minutes, then download the **`HisaabKitab-iOS-IPA`** artifact and unzip it to get **`HisaabKitab.ipa`**.
4. Install `HisaabKitab.ipa` onto your iPhone from **Windows** using either:
   - **Sideloadly** (https://sideloadly.io): Plug in iPhone via USB → drag `HisaabKitab.ipa` into Sideloadly → enter your Apple ID → click **Start**.
   - **AltStore** (https://altstore.io): Install AltServer on Windows → open `HisaabKitab.ipa` on your iPhone to install and auto-refresh.
5. On your iPhone: **Settings → General → VPN & Device Management** → tap your Apple ID → **Trust**.
   - *(For a permanent App Store / TestFlight build without 7-day re-signing, open `ios-companion/` on a Mac with Xcode + an Apple Developer account.)*

### Manual Xcode Build (If You Have a Mac)
1. Copy the `ios-companion/` folder to a Mac with **Xcode 15+**.
2. Install XcodeGen (`brew install xcodegen`) and run `xcodegen generate` inside `ios-companion/`.
3. Open `HisaabKitab.xcodeproj`, choose your Signing Team, and press **Run** on your iPhone (or archive to **TestFlight / App Store**).

---

## Option 3: App Store Binary via Capacitor

`capacitor.config.ts` is already pre-configured at the project root:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios
npx cap add ios
npx cap sync ios
npx cap open ios
```
