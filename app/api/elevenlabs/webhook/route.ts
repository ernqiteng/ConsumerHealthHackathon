import { createHmac, timingSafeEqual } from "crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { confirmAction } from "@/lib/engine/confirm";

export const runtime = "nodejs";

// Confirmed against a live webhook (docs/ai.md Step 17): header is
// `ElevenLabs-Signature: t=<timestamp>,v0=<hex>`, signed string is
// `${timestamp}.${rawBody}`, HMAC-SHA256, hex-encoded, timing-safe compare.
// A header can in principle carry more than one v0= (secret rotation) —
// accept if ANY of them match, not just the last one parsed.
function verifySignature(rawBody: string, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader) return false;

  let timestamp: string | undefined;
  const providedHashes: string[] = [];
  for (const part of signatureHeader.split(",")) {
    const [key, value] = part.split("=");
    if (key === "t") timestamp = value;
    else if (key === "v0") providedHashes.push(value);
  }
  if (!timestamp || providedHashes.length === 0) return false;

  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const expectedBuf = Buffer.from(expected);
  return providedHashes.some((hash) => {
    const providedBuf = Buffer.from(hash);
    return expectedBuf.length === providedBuf.length && timingSafeEqual(expectedBuf, providedBuf);
  });
}

export async function POST(req: Request) {
  const rawBody = await req.text();

  const secret = process.env.ELEVENLABS_WEBHOOK_SECRET;
  if (secret) {
    const signatureHeader = req.headers.get("elevenlabs-signature");
    if (!verifySignature(rawBody, signatureHeader, secret)) {
      return new Response("invalid signature", { status: 401 });
    }
  }
  // If ELEVENLABS_WEBHOOK_SECRET isn't set, verification is skipped entirely
  // — fine for local/dev testing, NOT fine for the deployed demo.

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response("invalid JSON", { status: 400 });
  }

  const conversationId: string | undefined = payload.conversation_id ?? payload.data?.conversation_id;
  if (!conversationId) {
    return new Response("no conversation_id in payload", { status: 400 });
  }

  // Look up the action by conversation_id (stored by runAction()) rather
  // than trusting the webhook payload to carry our internal action_id —
  // cleaner, and doesn't depend on an unverified payload field.
  const { data: action, error } = await supabaseAdmin
    .from("actions")
    .select("id")
    .eq("conversation_id", conversationId)
    .single();
  if (error || !action) {
    return new Response(`no action found for conversation_id ${conversationId}`, { status: 404 });
  }

  await confirmAction(action.id, conversationId);
  return new Response("ok", { status: 200 });
}
