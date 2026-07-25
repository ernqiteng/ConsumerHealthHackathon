// Run with: npx tsx --env-file=.env.local scripts/test-flow2.ts
//
// Flow 2 (appointment handoff) end-to-end, proving reuse: this script
// imports zero new engine functions beyond what Flow 1 already uses in
// scripts/test-engine.ts. Same draftCallBrief, same actions-row shape,
// same summarizeAndConfirm. Only the inputs differ — a flare instead of a
// medication log, requestKind: "appointment_booking" instead of
// "prescription_authorisation".
import { randomUUID } from "crypto";
import { supabaseAdmin } from "../lib/supabase/admin";
import { flareToNotice } from "../lib/engine/notice";
import { draftCallBrief } from "../lib/engine/act";
import { assertLogisticsOnly } from "../lib/engine/guardrails";
import { summarizeAndConfirm } from "../lib/engine/confirm";
import type { TranscriptTurn } from "../lib/elevenlabs";

let failures = 0;
const fail = (msg: string) => {
  console.error("FAILED:", msg);
  failures++;
};
const ok = (msg: string) => console.log("  PASS —", msg);

async function main() {
  const testPatientId = randomUUID();
  const { error: patientErr } = await supabaseAdmin
    .from("patients")
    .insert({ id: testPatientId, name: "TEST — flow2 script", conditions: ["POTS"] });
  if (patientErr) throw new Error("Failed to create temp test patient: " + patientErr.message);

  // Seed a flare — this is Juno's own (mocked) output. Note the
  // urgency_signal is "urgent" here, deliberately different from Step 10's
  // "soon" test, so this run's assertions can't accidentally pass by reusing
  // a stale expected value from a different script.
  const { data: flare, error: flareErr } = await supabaseAdmin
    .from("flares")
    .insert({
      patient_id: testPatientId,
      detected_pattern: "Resting HR +15bpm and syncope episode reported in the last 48 hours",
      urgency_signal: "urgent",
      date_range: "last 2 days",
      summary: "Juno detected a significant flare with a syncope episode — flagged as urgent.",
    })
    .select()
    .single();
  if (flareErr || !flare) throw new Error("Failed to seed flare: " + flareErr?.message);

  try {
    // --- 1. NOTICE (Juno's own judgment, no Kuno model call) ---
    console.log("--- 1. Notice: read Juno's flare output ---");
    const notice = flareToNotice(flare);
    console.log("  notice:", notice);
    if (!notice.triggered) fail("expected flare notice to be triggered");
    else ok("flare notice read correctly, no model call involved");

    // --- 2. ACT: same draftCallBrief as Flow 1, different inputs ---
    console.log("\n--- 2. Act: call brief via the SAME draftCallBrief used by Flow 1 ---");
    assertLogisticsOnly({ type: "appointment_booking" });
    const brief = await draftCallBrief({
      patientName: "TEST — flow2 script",
      requestKind: "appointment_booking",
      urgencySignal: flare.urgency_signal,
      flareSummary: flare.summary,
    });
    console.log("  brief:", JSON.stringify(brief, null, 2));
    if (!brief.urgency_wording.toLowerCase().includes("urgent")) {
      fail(`expected urgency_wording to trace back to Juno's "urgent" signal, got: "${brief.urgency_wording}"`);
    } else {
      ok('urgency_wording traces back to flare.urgency_signal ("urgent") — relayed, not recomputed');
    }

    const { data: action, error: actionErr } = await supabaseAdmin
      .from("actions")
      .insert({
        patient_id: testPatientId,
        type: "appointment_booking",
        status: "calling", // pacing check omitted here — already proven generic in Step 10/14
        call_brief: JSON.stringify(brief),
      })
      .select()
      .single();
    if (actionErr || !action) throw new Error("Failed to insert action row: " + actionErr?.message);
    ok("actions row created with type: appointment_booking (real call skipped — parked)");

    // --- 3. CONFIRM: same summarizeAndConfirm as Flow 1 ---
    console.log("\n--- 3. Confirm: same trail behavior as Flow 1 ---");
    const syntheticTranscript: TranscriptTurn[] = [
      { role: "agent", message: brief.opening },
      { role: "user", message: "Given what you've described, I can get her in tomorrow at 10am — does that work?" },
      { role: "agent", message: "That should work well, thank you for fitting her in so quickly." },
    ];
    const { summary } = await summarizeAndConfirm(action.id, syntheticTranscript);
    console.log("  summary:", summary);

    const { data: finalRow, error: finalErr } = await supabaseAdmin
      .from("actions")
      .select("*")
      .eq("id", action.id)
      .single();
    if (finalErr || !finalRow) {
      fail("could not read back final actions row");
    } else {
      if (finalRow.status !== "completed") fail(`expected status completed, got ${finalRow.status}`);
      else ok("reached status: completed — same shape as Flow 1's confirmation trail");
      if (!finalRow.confirmation_transcript || !finalRow.summary) fail("missing transcript or summary");
      else ok("transcript and summary both persisted, same as Flow 1");
    }

    if (failures > 0) throw new Error(`${failures} check(s) failed — see FAILED lines above`);
    console.log("\nALL PASS — Flow 2 verified via the same engine functions as Flow 1, no new pipeline");
  } finally {
    await supabaseAdmin.from("actions").delete().eq("patient_id", testPatientId);
    await supabaseAdmin.from("flares").delete().eq("patient_id", testPatientId);
    await supabaseAdmin.from("patients").delete().eq("id", testPatientId);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
