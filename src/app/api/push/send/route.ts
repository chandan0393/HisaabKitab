import { NextRequest, NextResponse } from "next/server";
import webpush from "web-push";
import { z } from "zod";

const PushSendSchema = z.object({
  subscription: z.object({
    endpoint: z.string().url(),
    keys: z.object({ p256dh: z.string(), auth: z.string() }),
  }),
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(280),
  url: z.string().optional().default("/"),
});

export async function POST(req: NextRequest) {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@hisaabkitab.app";

  if (!pub || !priv) {
    return NextResponse.json(
      { ok: false, error: "Web Push VAPID keys are not configured on the server." },
      { status: 501 }
    );
  }

  try {
    const parsed = PushSendSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid push request" }, { status: 400 });
    }
    webpush.setVapidDetails(subject, pub, priv);
    await webpush.sendNotification(
      parsed.data.subscription,
      JSON.stringify({
        title: parsed.data.title,
        body: parsed.data.body,
        url: parsed.data.url,
      })
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Push dispatch failed" },
      { status: 500 }
    );
  }
}
