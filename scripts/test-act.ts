// Run with: npx tsx --env-file=.env.local scripts/test-act.ts
//
// Tests pickScheduleDate and draftCallBrief in isolation — deliberately does
// NOT call runAction(), since that invokes placeOutboundCall() for real and
// the ElevenLabs/Twilio outbound-call path is currently broken (parked,
// see conversation notes — stream_sid never populates, "No answer" on
// ElevenLabs' side despite Twilio completing the call cleanly).
import { randomUUID } from "crypto";
import { supabaseAdmin } from "../lib/supabase/admin";
import { pickScheduleDate, draftCallBrief } from "../lib/engine/act";

async function main() {
  const testPatientId = randomUUID();
  const { error: patientErr } = await supabaseAdmin
    .from("patients")
    .insert({ id: testPatientId, name: "TEST — act script", conditions: ["test"] });
  if (patientErr) throw new Error("Failed to create temp test patient: " + patientErr.message);

  const today = new Date();
  const iso = (offsetDays: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };

  // Seed pacing rows: today and day+1 protected, day+2 open.
  // This should force scheduledFor -> day+2, rescheduledFrom -> today.
  const { error: pacingErr } = await supabaseAdmin.from("pacing_schedule").insert([
    { patient_id: testPatientId, date: iso(0), protected: true, reason: "post-flare recovery" },
    { patient_id: testPatientId, date: iso(1), protected: true, reason: "low HRV" },
    { patient_id: testPatientId, date: iso(2), protected: false, reason: null },
  ]);
  if (pacingErr) throw new Error("Failed to seed pacing_schedule: " + pacingErr.message);

  let failures = 0;
  const fail = (msg: string) => {
    console.error("FAILED:", msg);
    failures++;
  };

  try {
    console.log("--- pickScheduleDate: reschedules around protected days ---");
    const result = await pickScheduleDate(testPatientId);
    console.log("  result:", result);
    if (result.scheduledFor !== iso(2)) {
      fail(`expected scheduledFor=${iso(2)} (first open day), got ${result.scheduledFor}`);
    } else {
      console.log("  PASS — scheduled on the first open day, skipping both protected days");
    }
    if (result.rescheduledFrom !== iso(0)) {
      fail(`expected rescheduledFrom=${iso(0)} (today), got ${result.rescheduledFrom}`);
    } else {
      console.log("  PASS — rescheduledFrom correctly records the original (protected) date");
    }

    console.log("\n--- draftCallBrief: urgency wording traces to Juno's signal ---");
    const brief = await draftCallBrief({
      patientName: "Maya Chen",
      medication: "propranolol",
      requestKind: "prescription_authorisation",
    });
    console.log("  brief:", JSON.stringify(brief, null, 2));
    if (!brief.opening || !brief.request || !brief.boundaries) {
      fail("brief is missing required fields");
    } else {
      console.log("  PASS — brief has all required fields");
    }

    console.log("\n--- draftCallBrief: guardrail rejects a mismatched urgency wording ---");
    // assertUrgencyFromJuno is exercised inside draftCallBrief itself against
    // whatever Sonnet actually produces, which we don't fully control — so
    // separately prove the guardrail catches a deliberately wrong brief.
    const { assertUrgencyFromJuno } = await import("../lib/engine/guardrails");
    let threw = false;
    try {
      assertUrgencyFromJuno({ urgency_wording: "this is routine" }, "urgent");
    } catch {
      threw = true;
    }
    if (!threw) {
      fail("assertUrgencyFromJuno did not throw on a mismatched urgency wording");
    } else {
      console.log("  PASS — mismatched urgency wording is rejected");
    }

    console.log("\n--- draftCallBrief: real urgency signal flows through correctly ---");
    const flareBrief = await draftCallBrief({
      patientName: "Maya Chen",
      requestKind: "appointment_booking",
      urgencySignal: "soon",
      flareSummary: "Resting HR +12bpm and orthostatic symptom severity trending up over 10 days",
    });
    console.log("  brief:", JSON.stringify(flareBrief, null, 2));
    if (!flareBrief.urgency_wording.toLowerCase().includes("soon")) {
      fail(`expected urgency_wording to contain "soon", got: ${flareBrief.urgency_wording}`);
    } else {
      console.log('  PASS — urgency_wording traces back to Juno\'s "soon" signal');
    }

    if (failures > 0) throw new Error(`${failures} check(s) failed — see FAILED lines above`);
    console.log("\nALL PASS");
  } finally {
    await supabaseAdmin.from("pacing_schedule").delete().eq("patient_id", testPatientId);
    await supabaseAdmin.from("actions").delete().eq("patient_id", testPatientId);
    await supabaseAdmin.from("patients").delete().eq("id", testPatientId);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
