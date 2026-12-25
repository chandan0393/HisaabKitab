"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Palette,
  ShieldCheck,
  Smartphone,
  Copy,
  KeyRound,
  Trash2,
  Download,
  Upload,
  Sparkles,
  LogOut,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { useFinance } from "@/components/providers/FinanceProvider";
import { Badge } from "@/components/ui/Primitives";
import { decryptBackupJson, encryptBackupJson } from "@/lib/crypto-backup";
import type { AccentColor, AppState } from "@/types/finance";

const ACCENTS: { id: AccentColor; label: string; hex: string }[] = [
  { id: "emerald", label: "Emerald", hex: "#16A36A" },
  { id: "indigo", label: "Cobalt", hex: "#3D5AF1" },
  { id: "violet", label: "Violet", hex: "#7C4DFF" },
  { id: "sky", label: "Sky", hex: "#0284C7" },
  { id: "amber", label: "Amber", hex: "#C88A14" },
];

export function SettingsView() {
  const {
    state,
    supabaseEnabled,
    updateSettings,
    setPinLock,
    lockSessionNow,
    createPairedDevice,
    revokePairedDevice,
    loadSampleData,
    clearSampleData,
    resetAllData,
    restoreFullState,
    signOut,
    pushToast,
  } = useFinance();

  const [pinInput, setPinInput] = useState("");
  const [backupPwd, setBackupPwd] = useState("");
  const [restorePwd, setRestorePwd] = useState("");
  const [deviceName, setDeviceName] = useState("My Android Phone");
  const [devicePlatform, setDevicePlatform] = useState<"android" | "ios">("android");
  const [lastRawToken, setLastRawToken] = useState<string | null>(null);
  const [health, setHealth] = useState<{ supabase: boolean; gemini: boolean; webPush: boolean } | null>(null);
  const restoreFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setHealth(d.integrations))
      .catch(() => {});
  }, []);

  const copyText = (text: string, label = "Copied to clipboard") => {
    navigator.clipboard.writeText(text).then(() => pushToast(label, undefined, "success")).catch(() => {});
  };

  const handleCreateDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    const { rawToken } = await createPairedDevice(deviceName, devicePlatform);
    setLastRawToken(rawToken);
  };

  const handleEncryptedExport = async () => {
    if (backupPwd.length < 6) {
      pushToast("Password too short", "Use at least 6 characters to encrypt your backup.", "warning");
      return;
    }
    const encrypted = await encryptBackupJson(
      {
        accounts: state.accounts,
        transactions: state.transactions,
        budgets: state.budgets,
        goals: state.goals,
        loans: state.loans,
        investments: state.investments,
        notifications: state.notifications,
        settings: state.settings,
      },
      backupPwd
    );
    const blob = new Blob([encrypted], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `finora-encrypted-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupPwd("");
    pushToast("Encrypted backup downloaded", "AES-256-GCM protected with your password.", "success");
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = await decryptBackupJson<Partial<AppState>>(text, restorePwd);
      restoreFullState(restored);
      setRestorePwd("");
    } catch (err) {
      pushToast("Restore failed", err instanceof Error ? err.message : "Wrong password or invalid file.", "danger");
    } finally {
      e.target.value = "";
    }
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "https://your-app.vercel.app";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
          Settings, Integrations & Security
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Manage your account, appearance, Android/iOS detection pairing, encrypted backups, and privacy controls.
        </p>
      </div>

      {/* Prominent Account & Log Out Card */}
      <div className="hk-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0F2D22] text-sm font-extrabold text-[#F7F7F4]">
            {(state.profile?.name || "U")[0].toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                {state.profile?.name || "Account"}
              </p>
              <Badge tone={state.profile?.provider === "supabase" ? "success" : "neutral"}>
                {state.profile?.provider === "supabase" ? "Cloud Synced" : "Local Vault"}
              </Badge>
            </div>
            <p className="text-xs text-[var(--text-muted)] truncate">{state.profile?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Log out of Finora? Your saved account and data remain safely stored so you can log back in anytime.")) {
              signOut();
            }
          }}
          className="hk-btn-secondary shrink-0 text-xs text-[var(--danger)] border-[var(--danger)]/30 hover:bg-[var(--danger-soft)]"
        >
          <LogOut className="h-4 w-4" /> Log Out
        </button>
      </div>

      {/* Live Backend Status */}
      <div className="hk-card p-5">
        <h2 className="text-sm font-bold text-[var(--text-primary)] mb-3">Connected Services Status</h2>
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 p-3 flex items-center justify-between">
            <span>Supabase Cloud DB</span>
            <Badge tone={health?.supabase || supabaseEnabled ? "success" : "warning"}>
              {health?.supabase || supabaseEnabled ? "Connected" : "Local Mode"}
            </Badge>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 p-3 flex items-center justify-between">
            <span>Gemini AI Enhancement</span>
            <Badge tone={health?.gemini ? "success" : "neutral"}>
              {health?.gemini ? "Active" : "Local Engine"}
            </Badge>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 p-3 flex items-center justify-between">
            <span>Web Push (VAPID)</span>
            <Badge tone={health?.webPush ? "success" : "neutral"}>
              {health?.webPush ? "Configured" : "Browser Only"}
            </Badge>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Appearance */}
        <div className="hk-card p-5 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Palette className="h-4 w-4 text-[var(--accent)]" /> Appearance & Preferences
          </h2>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">Theme</label>
            <div className="grid grid-cols-3 gap-2">
              {(["light", "dark", "system"] as const).map((th) => (
                <button
                  key={th}
                  type="button"
                  onClick={() => updateSettings({ theme: th })}
                  className={`rounded-xl py-2 text-xs font-bold capitalize border transition cursor-pointer ${
                    state.settings.theme === th
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 text-[var(--text-secondary)]"
                  }`}
                >
                  {th}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">Accent Color</label>
            <div className="flex flex-wrap gap-2">
              {ACCENTS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => updateSettings({ accentColor: a.id })}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    state.settings.accentColor === a.id
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                      : "border-[var(--border-subtle)]"
                  }`}
                >
                  <span className="h-3 w-3 rounded-full" style={{ background: a.hex }} />
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">Display Currency</label>
            <select
              className="hk-input"
              value={state.settings.currency}
              onChange={(e) => updateSettings({ currency: e.target.value as typeof state.settings.currency })}
            >
              <option value="INR">INR (₹ — Indian Lakh/Crore format)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
        </div>

        {/* Security & Privacy */}
        <div className="hk-card p-5 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-500" /> Security & Privacy
          </h2>

          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3 text-xs text-emerald-700 dark:text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              <strong>Strict Privacy Pledge:</strong> Finora never stores UPI PINs, OTPs, CVVs, or banking passwords, and never initiates payments automatically.
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Auto Session Timeout</label>
              <select
                className="hk-input"
                value={state.settings.sessionTimeoutMinutes}
                onChange={(e) => updateSettings({ sessionTimeoutMinutes: Number(e.target.value) })}
              >
                <option value={5}>5 minutes</option>
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour</option>
                <option value={0}>Never</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                App PIN Lock ({state.settings.pinLockHash ? "Active" : "Off"})
              </label>
              <div className="flex gap-1.5">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="4–6 digit PIN"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
                  className="hk-input"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (pinInput.length >= 4) {
                      setPinLock(pinInput);
                      setPinInput("");
                    } else pushToast("Enter at least 4 digits", undefined, "warning");
                  }}
                  className="hk-btn-secondary shrink-0 text-xs"
                >
                  Set
                </button>
              </div>
            </div>
          </div>

          {state.settings.pinLockHash && (
            <div className="flex gap-2">
              <button type="button" onClick={lockSessionNow} className="hk-btn-secondary text-xs">
                <Lock className="h-3.5 w-3.5" /> Lock Now
              </button>
              <button type="button" onClick={() => setPinLock(null)} className="hk-btn-secondary text-xs text-rose-500">
                Disable PIN
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-xs">
            <span className="text-[var(--text-muted)]">Signed in as <strong>{state.profile?.email}</strong></span>
            <button type="button" onClick={signOut} className="inline-flex items-center gap-1.5 font-semibold text-rose-500 hover:underline cursor-pointer">
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </div>

      {/* Android Companion & iOS Shortcuts Integration */}
      <div className="hk-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-[var(--accent)]" />
          <div>
            <h2 className="text-base font-bold">Automatic Transaction Detection Pairing (Android & iOS)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Generate a secure pairing token for the included Android Companion App (<code>/android-companion</code>) or Apple iOS Shortcuts Automation.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateDevice} className="flex flex-wrap gap-2.5 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Device Name</label>
            <input className="hk-input" value={deviceName} onChange={(e) => setDeviceName(e.target.value)} />
          </div>
          <div className="w-40">
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Platform</label>
            <select className="hk-input" value={devicePlatform} onChange={(e) => setDevicePlatform(e.target.value as "android" | "ios")}>
              <option value="android">Android App</option>
              <option value="ios">iOS Shortcuts</option>
            </select>
          </div>
          <button type="submit" className="hk-btn-primary">
            <KeyRound className="h-4 w-4" /> Generate Token
          </button>
        </form>

        {lastRawToken && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-2 text-xs">
            <p className="font-bold text-amber-600 dark:text-amber-300">
              Copy this token now — only its SHA-256 hash is stored!
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-xl bg-[var(--bg-surface)] px-3 py-2 font-mono text-[11px] break-all">
                {lastRawToken}
              </code>
              <button type="button" onClick={() => copyText(lastRawToken, "Pairing token copied!")} className="hk-btn-secondary text-xs shrink-0">
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Webhook Endpoint: <code>{origin}/api/transactions/ingest</code>
            </p>
          </div>
        )}

        {state.pairedDevices.length > 0 && (
          <div className="space-y-2">
            {state.pairedDevices.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 px-4 py-2.5 text-xs">
                <div>
                  <p className="font-bold text-[var(--text-primary)]">{d.name} ({d.platform.toUpperCase()})</p>
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">{d.tokenPreview}</p>
                </div>
                <button type="button" onClick={() => revokePairedDevice(d.id)} className="text-rose-500 font-semibold hover:underline cursor-pointer">
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/40 p-3.5 text-xs space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="font-bold text-[var(--text-primary)]">iPhone (iOS) — Home Screen App & Apple Shortcuts</span>
            <button
              type="button"
              onClick={() =>
                copyText(
                  JSON.stringify(
                    {
                      platform: "ios",
                      sourceApp: "Apple Shortcut",
                      rawText: "SHORTCUT_INPUT_TEXT",
                    },
                    null,
                    2
                  ),
                  "Apple Shortcut JSON body copied!"
                )
              }
              className="text-[var(--accent)] font-semibold hover:underline cursor-pointer inline-flex items-center gap-1"
            >
              <Copy className="h-3 w-3" /> Copy JSON Body
            </button>
          </div>
          <ol className="list-decimal list-inside space-y-1 text-[11px] text-[var(--text-secondary)]">
            <li>Open this app in <strong>Safari</strong> on iPhone → tap <strong>Share → Add to Home Screen</strong> for a full-screen iOS app with our native icon.</li>
            <li>For automatic transaction logging, open <strong>Shortcuts → Automation → New</strong> (choose <em>Transaction</em> for Apple Pay or <em>Message</em> for bank SMS).</li>
            <li>Add <strong>Get Contents of URL</strong> → <code>POST</code> to <code>{origin}/api/transactions/ingest</code> with header <code>Authorization: Bearer {lastRawToken || "YOUR_TOKEN"}</code>.</li>
            <li>For a native Face ID + AppIntent iOS binary, open <code>/ios-companion</code> in Xcode (or wrap with <code>capacitor.config.ts</code>).</li>
          </ol>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/40 p-3.5 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[var(--text-primary)]">Quick cURL Test (Webhook)</span>
            <button
              type="button"
              onClick={() =>
                copyText(
                  `curl -X POST "${origin}/api/transactions/ingest" -H "Content-Type: application/json" -H "Authorization: Bearer ${lastRawToken || "YOUR_TOKEN"}" -d '{"platform":"android","sourceApp":"Google Pay","rawText":"Paid Rs.450 to Swiggy using Google Pay. UPI Ref: 436998877665"}'`
                )
              }
              className="text-[var(--accent)] font-semibold hover:underline cursor-pointer inline-flex items-center gap-1"
            >
              <Copy className="h-3 w-3" /> Copy cURL
            </button>
          </div>
        </div>
      </div>

      {/* Encrypted Backup & Restore + Data Controls */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="hk-card p-5 space-y-4">
          <h2 className="text-base font-bold">Encrypted Backup & Restore (AES-256-GCM)</h2>
          <div className="flex gap-2">
            <input
              type="password"
              value={backupPwd}
              onChange={(e) => setBackupPwd(e.target.value)}
              placeholder="Set backup password (6+ chars)"
              className="hk-input"
            />
            <button type="button" onClick={handleEncryptedExport} className="hk-btn-primary shrink-0 text-xs">
              <Download className="h-4 w-4" /> Backup
            </button>
          </div>
          <div className="flex gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <input
              type="password"
              value={restorePwd}
              onChange={(e) => setRestorePwd(e.target.value)}
              placeholder="Backup password to restore"
              className="hk-input"
            />
            <input ref={restoreFileRef} type="file" accept=".json" className="hidden" onChange={handleRestore} />
            <button type="button" onClick={() => restoreFileRef.current?.click()} className="hk-btn-secondary shrink-0 text-xs">
              <Upload className="h-4 w-4" /> Restore
            </button>
          </div>
        </div>

        <div className="hk-card p-5 space-y-4">
          <h2 className="text-base font-bold">Workspace Data Controls</h2>
          <div className="flex flex-wrap gap-2.5">
            {!state.settings.sampleDataActive ? (
              <button type="button" onClick={loadSampleData} className="hk-btn-secondary text-xs">
                <Sparkles className="h-4 w-4 text-amber-400" /> Load Sample Data
              </button>
            ) : (
              <button type="button" onClick={clearSampleData} className="hk-btn-secondary text-xs text-amber-500">
                <Trash2 className="h-4 w-4" /> Clear Sample Data Only
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Delete ALL financial records from this workspace? This cannot be undone unless you have a backup.")) {
                  resetAllData();
                }
              }}
              className="hk-btn-secondary text-xs text-rose-500"
            >
              <Trash2 className="h-4 w-4" /> Reset All Data
            </button>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Sample data is always clearly tagged with a <strong>Sample</strong> badge and never mixed silently into a real production account.
          </p>
        </div>
      </div>
    </div>
  );
}
