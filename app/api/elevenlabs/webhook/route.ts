import { createHmac, timingSafeEqual } from "crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { confirmAction } from "@/lib/engine/confirm";

export const runtime = "nodejs";

// ⚠️ UNVERIFIED: the exact header name and HMAC scheme below follow a common
// "timestamp.body -> HMAC-SHA256" pattern used by several webhook providers,
// but this has NOT been confirmed against ElevenLabs' real webhook delivery
// (no safe way to verify without creating a live webhook subscription and
// receiving a real delivery, which wasn't done — see ai.md Step 17). Treat
// this as a starting point to verify against ElevenLabs' actual docs before
// trusting it in the demo. Polling (lib/elevenlabs.ts's waitForCompletion,
// proven working in Step 5) is the primary, already-verified path — this
// webhook is a latency optimization on top of it, not a replacement.
function verifySignature(rawBody: string, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((kv) => kv.split("=") as [string, string]),
  );
  const timestamp = parts.t;
  const providedHash = parts.v0;
  if (!timestamp || !providedHash) return false;

  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const expectedBuf = Buffer.from(expected);
  const providedBuf = Buffer.from(providedHash);
  if (expectedBuf.length !== providedBuf.length) return false;
  return timingSafeEqual(expectedBuf, providedBuf);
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
  // — fine for local/dev testing, NOT fine for the deployed demo. Set it
  // once the real secret + header scheme are confirmed against ElevenLabs'
  // dashboard/docs.

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response("invalid JSON", { status: 400 });
  }

  // Field name (conversation_id) matches what GET /v1/convai/conversations/
  // returns (confirmed in Step 5) — the webhook payload's own field name for
  // this is not independently confirmed, but this is the most likely shape.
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
