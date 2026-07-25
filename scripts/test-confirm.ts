// Run with: npx tsx --env-file=.env.local scripts/test-confirm.ts
//
// Tests summarizeAndConfirm() against a synthetic transcript — deliberately
// not confirmAction(), which needs a real completed ElevenLabs conversation
// (blocked, see the parked Twilio/ElevenLabs call issue).
import { randomUUID } from "crypto";
import { supabaseAdmin } from "../lib/supabase/admin";
import { summarizeAndConfirm } from "../lib/engine/confirm";
import type { TranscriptTurn } from "../lib/elevenlabs";

const SYNTHETIC_TRANSCRIPT: TranscriptTurn[] = [
  { role: "agent", message: "Hello, this is Juno, calling on behalf of Maya Chen regarding a repeat prescription." },
  { role: "user", message: "Yes, one moment, let me pull up her file." },
  {
    role: "agent",
    message:
      "Thank you. I'd like to request that the practice authorise Maya Chen's repeat prescription for propranolol before her current supply runs out.",
  },
  { role: "user", message: "I can see that here — it's been approved and sent to her usual pharmacy this morning." },
  { role: "agent", message: "That's great to hear, thank you so much for confirming. Have a good day." },
];

async function main() {
  const testPatientId = randomUUID();
  const { error: patientErr } = await supabaseAdmin
    .from("patients")
    .insert({ id: testPatientId, name: "TEST — confirm script", conditions: ["test"] });
  if (patientErr) throw new Error("Failed to create temp test patient: " + patientErr.message);

  const { data: action, error: actionErr } = await supabaseAdmin
    .from("actions")
    .insert({
      patient_id: testPatientId,
      type: "prescription_chase",
      status: "calling",
      scheduled_for: new Date().toISOString().slice(0, 10),
    })
    .select()
    .single();
  if (actionErr || !action) throw new Error("Failed to create temp test action: " + actionErr?.message);

  let failures = 0;
  const fail = (msg: string) => {
    console.error("FAILED:", msg);
    failures++;
  };

  try {
    const { summary, transcriptText } = await summarizeAndConfirm(action.id, SYNTHETIC_TRANSCRIPT);
    console.log("Summary:", JSON.stringify(summary));
    console.log("Transcript text:\n" + transcriptText);

    if (!summary.toLowerCase().startsWith("kuno called")) {
      fail(`expected summary to start with "Kuno called...", got: "${summary}"`);
    } else {
      console.log("PASS — summary starts with the expected framing");
    }
    if (!transcriptText.includes("Kuno:") || !transcriptText.includes("Receptionist:")) {
      fail("expected formatted transcript to attribute both sides (Kuno: / Receptionist:)");
    } else {
      console.log("PASS — transcript correctly attributes both speakers");
    }

    const { data: row, error: selectErr } = await supabaseAdmin
      .from("actions")
      .select("*")
      .eq("id", action.id)
      .single();
    if (selectErr || !row) {
      fail("could not read back the actions row after confirm");
    } else {
      if (row.status !== "completed") fail(`expected status completed, got ${row.status}`);
      else console.log("PASS — actions.status updated to completed");
      if (row.confirmation_transcript !== transcriptText) fail("confirmation_transcript in DB doesn't match");
      else console.log("PASS — confirmation_transcript persisted correctly");
      if (row.summary !== summary) fail("summary in DB doesn't match returned summary");
      else console.log("PASS — summary persisted correctly");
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
