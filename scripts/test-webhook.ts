// Run with:
//   1. npx next dev   (in one terminal — NOT --env-file, see Step 16 notes)
//   2. npx tsx --env-file=.env.local scripts/test-webhook.ts   (in another)
//
// Tests the webhook route's business logic against a REAL (if contentless)
// ElevenLabs conversation ID from an earlier test call — exercises the full
// path: DB lookup by conversation_id, real getConversation() fetch, real
// Haiku summarization, DB write-back. Signature verification itself has its
// own dedicated test (scripts/test-webhook-signature.ts) — this script signs
// requests only so it isn't blocked by ELEVENLABS_WEBHOOK_SECRET now being set.
import { randomUUID, createHmac } from "crypto";
import { supabaseAdmin } from "../lib/supabase/admin";

const BASE_URL = "http://localhost:3000";
// A real conversation from an earlier test call (see conversation history) —
// exists in ElevenLabs but never connected, so its transcript is empty.
// That's fine: this test verifies the webhook's plumbing, not call content.
const REAL_CONVERSATION_ID = "conv_5601kyctps8xf9r8g0y13ca568e2";

const SECRET = process.env.ELEVENLABS_WEBHOOK_SECRET;
function signedHeaders(body: string): Record<string, string> {
  if (!SECRET) return {};
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const hash = createHmac("sha256", SECRET).update(`${timestamp}.${body}`).digest("hex");
  return { "elevenlabs-signature": `t=${timestamp},v0=${hash}` };
}

let failures = 0;
const fail = (msg: string) => {
  console.error("FAILED:", msg);
  failures++;
};
const ok = (msg: string) => console.log("  PASS —", msg);

async function main() {
  const testPatientId = randomUUID();
  await supabaseAdmin.from("patients").insert({ id: testPatientId, name: "TEST — webhook script", conditions: ["test"] });

  const { data: action, error: actionErr } = await supabaseAdmin
    .from("actions")
    .insert({
      patient_id: testPatientId,
      type: "prescription_chase",
      status: "calling",
      conversation_id: REAL_CONVERSATION_ID,
    })
    .select()
    .single();
  if (actionErr || !action) throw new Error("Failed to create temp action: " + actionErr?.message);

  try {
    console.log("--- Case 1: missing conversation_id -> 400 ---");
    const body1 = JSON.stringify({});
    const r1 = await fetch(`${BASE_URL}/api/elevenlabs/webhook`, {
      method: "POST",
      headers: signedHeaders(body1),
      body: body1,
    });
    console.log("  status:", r1.status);
    if (r1.status !== 400) fail(`expected 400, got ${r1.status}`);
    else ok("400 on missing conversation_id");

    console.log("\n--- Case 2: unknown conversation_id -> 404 ---");
    const body2 = JSON.stringify({ conversation_id: "conv_does_not_exist" });
    const r2 = await fetch(`${BASE_URL}/api/elevenlabs/webhook`, {
      method: "POST",
      headers: signedHeaders(body2),
      body: body2,
    });
    console.log("  status:", r2.status);
    if (r2.status !== 404) fail(`expected 404, got ${r2.status}`);
    else ok("404 on unknown conversation_id");

    console.log("\n--- Case 3: real conversation_id -> full path runs ---");
    const body3 = JSON.stringify({ conversation_id: REAL_CONVERSATION_ID });
    const r3 = await fetch(`${BASE_URL}/api/elevenlabs/webhook`, {
      method: "POST",
      headers: signedHeaders(body3),
      body: body3,
    });
    console.log("  status:", r3.status, await r3.text());
    if (r3.status !== 200) {
      fail(`expected 200, got ${r3.status}`);
    } else {
      ok("200 on real conversation_id");
      const { data: row } = await supabaseAdmin.from("actions").select("*").eq("id", action.id).single();
      console.log("  final row:", row);
      if (row?.status !== "completed") fail(`expected status completed, got ${row?.status}`);
      else ok("action correctly moved to status: completed via the webhook path");
    }

    if (failures > 0) throw new Error(`${failures} check(s) failed — see FAILED lines above`);
    console.log("\nALL PASS");
  } finally {
    await supabaseAdmin.from("actions").delete().eq("patient_id", testPatientId);
    await supabaseAdmin.from("patients").delete().eq("id", testPatientId);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
