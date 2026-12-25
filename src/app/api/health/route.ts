import { NextResponse } from "next/server";

export async function GET() {
  const supabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const gemini = Boolean(process.env.GEMINI_API_KEY);
  const webPush = Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
      process.env.VAPID_PRIVATE_KEY
  );

  return NextResponse.json({
    ok: true,
    app: "HisaabKitab",
    timestamp: new Date().toISOString(),
    integrations: {
      supabase,
      gemini,
      webPush,
      vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null,
    },
  });
}
