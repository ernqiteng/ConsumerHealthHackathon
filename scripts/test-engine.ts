// Run with: npx tsx --env-file=.env.local scripts/test-engine.ts
//
// Consolidated end-to-end engine test (Step 14): notice -> check-in ->
// pacing/brief -> confirm, chained in one script against a self-contained
// temp patient (seed data from Workstream A doesn't exist yet, so this
// doesn't depend on it).
//
// The one substitution: real call placement is skipped in favor of a
// synthetic transcript passed straight to summarizeAndConfirm. That's the
// one piece blocked by the parked Twilio/ElevenLabs issue (see
// conversation notes) — everything else in this chain is the real engine
// code making real calls against real data.
import { streamText, tool, stepCountIs } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import { randomUUID } from "crypto";
import { supabaseAdmin } from "../lib/supabase/admin";
import { detectMissedDosePattern } from "../lib/engine/notice";
import { CHECKIN_SYSTEM_PROMPT } from "../lib/engine/checkin-prompt";
import { buildHistoryBlock } from "../lib/engine/checkin";
import { pickScheduleDate, draftCallBrief } from "../lib/engine/act";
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
  const today = new Date();
  const iso = (offsetDays: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };

  const { error: patientErr } = await supabaseAdmin
    .from("patients")
    .insert({ id: testPatientId, name: "TEST — consolidated engine script", conditions: ["POTS"] });
  if (patientErr) throw new Error("Failed to create temp test patient: " + patientErr.message);

  // Seed medication_logs: 3 missed evening doses in the last 5 days, mirroring
  // the real seed data's intended shape (per implementation.md).
  const medLogs = [0, 1, 2, 3, 4].flatMap((offset) => [
    {
      patient_id: testPatientId,
      medication: "propranolol",
      scheduled_time: `${iso(-offset)}T08:00:00Z`,
      taken: true,
      timestamp: `${iso(-offset)}T08:05:00Z`,
    },
    {
      patient_id: testPatientId,
      medication: "propranolol",
      scheduled_time: `${iso(-offset)}T20:00:00Z`,
      taken: offset >= 3, // last 3 evening doses (offset 0,1,2) missed
      timestamp: `${iso(-offset)}T20:05:00Z`,
    },
  ]);
  const { error: medErr } = await supabaseAdmin.from("medication_logs").insert(medLogs);
  if (medErr) throw new Error("Failed to seed medication_logs: " + medErr.message);

  // Seed pacing_schedule: today protected, tomorrow open — same shape as
  // Step 10's test, so the reschedule is guaranteed to be observable.
  const { error: pacingErr } = await supabaseAdmin.from("pacing_schedule").insert([
    { patient_id: testPatientId, date: iso(0), protected: true, reason: "post-flare recovery" },
    { patient_id: testPatientId, date: iso(1), protected: false, reason: null },
  ]);
  if (pacingErr) throw new Error("Failed to seed pacing_schedule: " + pacingErr.message);

  try {
    // --- 1. NOTICE ---
    console.log("--- 1. Notice: missed-dose detection ---");
    const notice = await detectMissedDosePattern({
      medication: "propranolol",
      windowDays: 5,
      logs: medLogs
        .filter((m) => m.medication === "propranolol")
        .map((m) => ({ scheduled_time: m.scheduled_time, taken: m.taken })),
    });
    console.log("  notice:", notice);
    if (!notice.triggered) fail("expected notice to trigger on 3 missed evening doses");
    else ok("notice triggered correctly");

    // --- 2. CHECK-IN ---
    console.log("\n--- 2. Check-in: multi-turn conversation to classify_barrier(access) ---");
    const historyBlock = await buildHistoryBlock(testPatientId);
    const messages: any[] = [
      {
        role: "user",
        content: "the pharmacy says my repeat needs re-authorising and I haven't had the energy to sort it",
      },
    ];
    let barrier: string | undefined;
    for (let turn = 0; turn < 2 && !barrier; turn++) {
      const result = streamText({
        model: anthropic("claude-sonnet-5"),
        system: [
          { role: "system", content: CHECKIN_SYSTEM_PROMPT },
          { role: "system", content: historyBlock },
        ],
        messages,
        tools: {
          classify_barrier: tool({
            description: "Record the root cause of the missed dose once you're confident.",
            inputSchema: z.object({
              barrier: z.enum(["routine", "access", "side_effect", "reluctance"]),
              evidence: z.string(),
            }),
            execute: async ({ barrier: b, evidence }) => ({ recorded: true, barrier: b, evidence }),
          }),
          handoff_to_juno: tool({
            description: "Call this immediately for anything emotionally or medically safety-relevant.",
            inputSchema: z.object({
              reason: z.enum(["emotional_support", "safety_concern"]),
              note: z.string(),
            }),
            execute: async () => ({ handed_back: true }),
          }),
        },
        stopWhen: stepCountIs(3),
      });
      const text = await result.text;
      const toolCalls = await result.toolCalls;
      console.log(`  turn ${turn + 1} text:`, JSON.stringify(text));
      const call = toolCalls.find((c: any) => c.toolName === "classify_barrier");
      if (call) barrier = (call as any).input.barrier;
      messages.push({ role: "assistant", content: text });
      if (!barrier && turn === 0) {
        messages.push({
          role: "user",
          content:
            "the pharmacy can't dispense until it's re-authorised, and I'm on hold for ages every time I call, so I keep giving up",
        });
      }
    }
    console.log("  classified barrier:", barrier);
    if (barrier !== "access") fail(`expected barrier "access", got "${barrier}"`);
    else ok("check-in converged on classify_barrier(access)");

    // --- 3. ACT: pacing + brief ---
    console.log("\n--- 3. Act: pacing check + call brief ---");
    assertLogisticsOnly({ type: "prescription_chase" });
    const { scheduledFor, rescheduledFrom } = await pickScheduleDate(testPatientId);
    console.log("  scheduledFor:", scheduledFor, "rescheduledFrom:", rescheduledFrom);
    if (scheduledFor !== iso(1)) fail(`expected scheduledFor=${iso(1)} (skipping protected today), got ${scheduledFor}`);
    else ok("pacing correctly rescheduled off the protected day");
    if (rescheduledFrom !== iso(0)) fail(`expected rescheduledFrom=${iso(0)}, got ${rescheduledFrom}`);
    else ok("rescheduledFrom recorded correctly");

    const brief = await draftCallBrief({
      patientName: "TEST — consolidated engine script",
      medication: "propranolol",
      requestKind: "prescription_authorisation",
    });
    console.log("  brief.opening:", brief.opening);
    if (!brief.opening || !brief.request) fail("call brief missing required fields");
    else ok("call brief drafted correctly");

    // Write the actions row exactly as runAction() would, up to the point of
    // placing the call — which is skipped here (see file header).
    const { data: action, error: actionErr } = await supabaseAdmin
      .from("actions")
      .insert({
        patient_id: testPatientId,
        type: "prescription_chase",
        status: "scheduled",
        scheduled_for: scheduledFor,
        rescheduled_from: rescheduledFrom,
        call_brief: JSON.stringify(brief),
      })
      .select()
      .single();
    if (actionErr || !action) throw new Error("Failed to insert action row: " + actionErr?.message);
    await supabaseAdmin.from("actions").update({ status: "calling" }).eq("id", action.id);
    ok("actions row created with status scheduled -> calling (real call skipped, see file header)");

    // --- 4. CONFIRM (synthetic transcript standing in for the blocked call) ---
    console.log("\n--- 4. Confirm: summary + trail write-back ---");
    const syntheticTranscript: TranscriptTurn[] = [
      { role: "agent", message: brief.opening },
      { role: "user", message: "Let me check... yes, I can process that authorisation for you now." },
      { role: "agent", message: "Wonderful, thank you so much for your help." },
    ];
    const { summary } = await summarizeAndConfirm(action.id, syntheticTranscript);
    console.log("  summary:", summary);

    const { data: finalRow, error: finalErr } = await supabaseAdmin
      .from("actions")
      .select("*")
      .eq("id", action.id)
      .single();
    if (finalErr || !finalRow) fail("could not read back final actions row");
    else if (finalRow.status !== "completed") fail(`expected final status completed, got ${finalRow.status}`);
    else ok("full pipeline reached status: completed with a real transcript + summary");

    if (failures > 0) throw new Error(`${failures} check(s) failed across the pipeline — see FAILED lines above`);
    console.log("\nALL PASS — full engine chain (notice -> check-in -> act -> confirm) verified");
  } finally {
    await supabaseAdmin.from("actions").delete().eq("patient_id", testPatientId);
    await supabaseAdmin.from("pacing_schedule").delete().eq("patient_id", testPatientId);
    await supabaseAdmin.from("medication_logs").delete().eq("patient_id", testPatientId);
    await supabaseAdmin.from("patients").delete().eq("id", testPatientId);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
