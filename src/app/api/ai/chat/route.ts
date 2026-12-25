import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const ChatSchema = z.object({
  question: z.string().min(1).max(600),
  contextSummary: z.string().max(4000),
  fallbackAnswer: z.string().max(2500),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ChatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid chat request" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        ok: true,
        sourceEngine: "local-analytics",
        answer: parsed.data.fallbackAnswer,
      });
    }

    const prompt = [
      "You are HisaabKitab, a concise, practical personal finance assistant.",
      "CRITICAL RULE: Answer STRICTLY using the verified financial snapshot provided below.",
      "Never fabricate, invent, or guess numbers that are not present in the snapshot.",
      "Keep replies clear, supportive, and under 140 words. Format amounts cleanly in INR/user currency.",
      "",
      "USER FINANCIAL SNAPSHOT (VERIFIED REAL DATA):",
      parsed.data.contextSummary,
      "",
      `USER QUESTION: ${parsed.data.question}`,
    ].join("\n");

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 320 },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json({
        ok: true,
        sourceEngine: "local-analytics",
        answer: parsed.data.fallbackAnswer,
      });
    }

    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || parsed.data.fallbackAnswer;

    return NextResponse.json({
      ok: true,
      sourceEngine: "gemini",
      answer: text,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Assistant unavailable" }, { status: 500 });
  }
}
