// Run with:
//   1. npx next dev   (in one terminal — NOT --env-file, see Step 16 notes)
//   2. npx tsx --env-file=.env.local scripts/test-webhook.ts   (in another)
//
// Tests the webhook route's business logic against a REAL (if contentless)
// ElevenLabs conversation ID from an earlier test call — exercises the full
// path: DB lookup by conversation_id, real getConversation() fetch, real
// Haiku summarization, DB write-back. Does NOT test signature verification
// (ELEVENLABS_WEBHOOK_SECRET is left unset for this test — see the route's
// own header comment on why that scheme is unverified).
import { randomUUID } from "crypto";
import { supabaseAdmin } from "../lib/supabase/admin";

const BASE_URL = "http://localhost:3000";
// A real conversation from an earlier test call (see conversation history) —
// exists in ElevenLabs but never connected, so its transcript is empty.
// That's fine: this test verifies the webhook's plumbing, not call content.
const REAL_CONVERSATION_ID = "conv_5601kyctps8xf9r8g0y13ca568e2";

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
    const r1 = await fetch(`${BASE_URL}/api/elevenlabs/webhook`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    console.log("  status:", r1.status);
    if (r1.status !== 400) fail(`expected 400, got ${r1.status}`);
    else ok("400 on missing conversation_id");

    console.log("\n--- Case 2: unknown conversation_id -> 404 ---");
    const r2 = await fetch(`${BASE_URL}/api/elevenlabs/webhook`, {
      method: "POST",
      body: JSON.stringify({ conversation_id: "conv_does_not_exist" }),
    });
    console.log("  status:", r2.status);
    if (r2.status !== 404) fail(`expected 404, got ${r2.status}`);
    else ok("404 on unknown conversation_id");

    console.log("\n--- Case 3: real conversation_id -> full path runs ---");
    const r3 = await fetch(`${BASE_URL}/api/elevenlabs/webhook`, {
      method: "POST",
      body: JSON.stringify({ conversation_id: REAL_CONVERSATION_ID }),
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
