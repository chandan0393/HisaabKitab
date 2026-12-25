import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sha256Hex } from "@/lib/format";
import { parseTransactionText, scrubSensitiveText, computeDedupeHash } from "@/lib/transaction-parser";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const IngestSchema = z.object({
  rawText: z.string().max(1000).optional(),
  sourceApp: z.string().max(120).optional(),
  platform: z.enum(["android", "ios", "web"]).optional().default("android"),
  amount: z.number().positive().max(100_000_000).optional(),
  type: z.enum(["expense", "income"]).optional(),
  merchant: z.string().max(120).optional(),
  paymentMethod: z.string().max(60).optional(),
  externalRef: z.string().max(80).optional(),
  timestamp: z.string().optional(),
});

/**
 * POST /api/transactions/ingest
 * Secure endpoint for the Android Companion App (NotificationListenerService / SMS receiver)
 * and Apple iOS Shortcuts Automations.
 *
 * Authentication: Authorization: Bearer <pairing_token>
 * Privacy: Automatically ignores OTP/security messages & scrubs PIN/CVV/card numbers.
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    const body = await req.json();
    const parsedBody = IngestSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid payload", issues: parsedBody.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsedBody.data;
    const timestamp = input.timestamp || new Date().toISOString();

    // Parse raw text notification/SMS if provided, otherwise use structured fields
    let draft = input.rawText
      ? parseTransactionText(input.rawText, { sourceApp: input.sourceApp, timestamp })
      : null;

    if (draft?.skipped) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: draft.skipReason,
      });
    }

    if (!draft && input.amount && input.merchant) {
      const txType = input.type || "expense";
      const safePreview = input.rawText ? scrubSensitiveText(input.rawText) : "";
      draft = {
        amount: input.amount,
        type: txType,
        merchant: input.merchant.trim(),
        paymentMethod: (input.paymentMethod || "Google Pay") as ReturnType<typeof parseTransactionText> extends infer R ? (R extends { paymentMethod: infer P } ? P : never) : never,
        suggestedCategory: txType === "income" ? "Other Income" : "Other",
        externalRef: input.externalRef,
        date: timestamp,
        dedupeHash: computeDedupeHash(input.amount, txType, input.merchant, timestamp, input.externalRef),
        rawPreview: safePreview || `${input.merchant} - ₹${input.amount}`,
        confidence: "high",
      };
    }

    if (!draft) {
      return NextResponse.json(
        { ok: false, error: "Could not extract a valid transaction amount from payload." },
        { status: 422 }
      );
    }

    // If Supabase admin client is configured, verify device token & persist to PostgreSQL
    const admin = createSupabaseAdminClient();
    if (admin) {
      if (!token) {
        return NextResponse.json(
          { ok: false, error: "Missing Authorization: Bearer <device_pairing_token>" },
          { status: 401 }
        );
      }

      const tokenHash = await sha256Hex(token);
      const { data: device, error: deviceErr } = await admin
        .from("paired_devices")
        .select("id, user_id, is_active")
        .eq("token_hash", tokenHash)
        .maybeSingle();

      if (deviceErr || !device || !device.is_active) {
        return NextResponse.json(
          { ok: false, error: "Invalid or revoked device pairing token." },
          { status: 401 }
        );
      }

      // Duplicate check in DB
      const { data: existingDup } = await admin
        .from("transactions")
        .select("id")
        .eq("user_id", device.user_id)
        .eq("dedupe_hash", draft.dedupeHash)
        .limit(1)
        .maybeSingle();

      const sourceMap = {
        android: "android_notification",
        ios: "ios_shortcut",
        web: "sms_parsed",
      } as const;

      const { data: inserted, error: insertErr } = await admin
        .from("transactions")
        .insert({
          user_id: device.user_id,
          type: draft.type,
          amount: draft.amount,
          category: draft.type === "income" ? draft.suggestedCategory : "Uncategorized",
          merchant: draft.merchant,
          description: `Detected via ${draft.paymentMethod}`,
          payment_method: draft.paymentMethod,
          date: draft.date,
          source: sourceMap[input.platform],
          status: existingDup ? "duplicate" : "pending_categorization",
          external_ref: draft.externalRef || null,
          dedupe_hash: draft.dedupeHash,
          raw_preview: draft.rawPreview,
        })
        .select("id")
        .single();

      if (insertErr) {
        return NextResponse.json({ ok: false, error: insertErr.message }, { status: 500 });
      }

      if (!existingDup && inserted?.id) {
        await admin.from("notifications").insert({
          user_id: device.user_id,
          type: "new_transaction",
          title: "New transaction detected!",
          message: `₹${draft.amount.toLocaleString("en-IN")} ${draft.type === "income" ? "received from" : "paid to"} ${draft.merchant} via ${draft.paymentMethod}. Tap to categorize.`,
          severity: draft.type === "income" ? "success" : "warning",
          transaction_id: inserted.id,
        });
      }

      await admin
        .from("paired_devices")
        .update({ last_seen_at: new Date().toISOString() })
        .eq("id", device.id);

      return NextResponse.json({
        ok: true,
        storedInCloud: true,
        duplicate: Boolean(existingDup),
        transactionId: inserted?.id,
        transaction: draft,
      });
    }

    // Local preview mode (when Supabase keys aren't configured yet):
    // Return parsed & scrubbed transaction draft so the caller/tester can verify integration!
    return NextResponse.json({
      ok: true,
      storedInCloud: false,
      mode: "local-preview",
      message:
        "Transaction parsed cleanly. Configure Supabase environment variables to persist webhook events directly to cloud PostgreSQL.",
      transaction: draft,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Ingestion error" },
      { status: 500 }
    );
  }
}
