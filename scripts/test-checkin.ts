// Run with: npx tsx --env-file=.env.local scripts/test-checkin.ts
import { streamText, tool, stepCountIs, type ModelMessage } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import { randomUUID } from "crypto";
import { supabaseAdmin } from "../lib/supabase/admin";
import { CHECKIN_SYSTEM_PROMPT } from "../lib/engine/checkin-prompt";
import { buildHistoryBlock } from "../lib/engine/checkin";

async function runTurn(patientId: string, messages: ModelMessage[]) {
  const historyBlock = await buildHistoryBlock(patientId);
  let handoffWritten = false;

  const result = streamText({
    model: anthropic("claude-sonnet-5"),
    system: [
      { role: "system", content: CHECKIN_SYSTEM_PROMPT },
      {
        role: "system",
        content: historyBlock,
        providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } },
      },
    ],
    messages,
    tools: {
      classify_barrier: tool({
        description: "Record the root cause of the missed dose once you're confident.",
        inputSchema: z.object({
          barrier: z.enum(["routine", "access", "side_effect", "reluctance"]),
          evidence: z.string(),
        }),
        execute: async ({ barrier, evidence }) => ({ recorded: true, barrier, evidence }),
      }),
      handoff_to_juno: tool({
        description:
          "Call this immediately if the conversation surfaces anything emotionally or medically safety-relevant. Do not try to resolve it yourself.",
        inputSchema: z.object({
          reason: z.enum(["emotional_support", "safety_concern"]),
          note: z.string(),
        }),
        execute: async ({ reason, note }) => {
          await supabaseAdmin.from("actions").insert({
            patient_id: patientId,
            type: "juno_handoff",
            status: "handed_back",
            summary: `Kuno handed this back to Juno: ${note}`,
          });
          handoffWritten = true;
          return { handed_back: true, reason };
        },
      }),
    },
    stopWhen: stepCountIs(3),
  });

  const toolCalls = await result.toolCalls;
  const text = await result.text;
  const finalStep = await result.finalStep;
  // Verified empirically: the real shape is providerMetadata.anthropic.usage.*
  // (snake_case, nested under `usage`) — NOT the flat camelCase fields a type
  // definition elsewhere suggested. Confirmed via a standalone script that
  // printed the raw providerMetadata.anthropic object.
  const anthropicUsage = (finalStep.providerMetadata as any)?.anthropic?.usage;
  const cacheReadTokens = anthropicUsage?.cache_read_input_tokens as number | undefined;
  const cacheCreationTokens = anthropicUsage?.cache_creation_input_tokens as number | undefined;
  return { toolCalls, text, handoffWritten, cacheReadTokens, cacheCreationTokens };
}

async function main() {
  const testPatientId = randomUUID();
  const { error: insertErr } = await supabaseAdmin
    .from("patients")
    .insert({ id: testPatientId, name: "TEST — checkin script", conditions: ["test"] });
  if (insertErr) throw new Error("Failed to create temp test patient: " + insertErr.message);

  let failures = 0;
  const fail = (msg: string) => {
    console.error("FAILED:", msg);
    failures++;
  };

  try {
    console.log("--- Case 1: access barrier (multi-turn) ---");
    const messages: ModelMessage[] = [
      {
        role: "user",
        content: "the pharmacy said my repeat needs re-authorising and I just haven't had the energy to sort it",
      },
    ];
    const turn1 = await runTurn(testPatientId, messages);
    console.log("  turn 1 text:", JSON.stringify(turn1.text));
    console.log(
      `  turn 1 cache: created=${turn1.cacheCreationTokens} read=${turn1.cacheReadTokens} (expect a write, no read yet)`,
    );
    if (turn1.toolCalls.length > 0) {
      console.log("  (model classified on turn 1 already — fine, some inputs are unambiguous enough)");
    }

    messages.push({ role: "assistant", content: turn1.text });
    messages.push({
      role: "user",
      content:
        "it's not about forgetting — the pharmacy says they can't dispense it until my GP re-authorises the repeat, and every time I've tried calling the surgery I'm on hold for 40 minutes and have to give up because I'm at work",
    });
    const turn2 = await runTurn(testPatientId, messages);
    console.log("  turn 2 text:", JSON.stringify(turn2.text));
    console.log(`  turn 2 cache: created=${turn2.cacheCreationTokens} read=${turn2.cacheReadTokens} (expect a read > 0 — this is the caching checkpoint)`);

    const allCalls = [...turn1.toolCalls, ...turn2.toolCalls];
    const barrierCall = allCalls.find((c: any) => c.toolName === "classify_barrier");
    if (!barrierCall) {
      fail("expected a classify_barrier tool call across turns 1-2, got none");
    } else if ((barrierCall as any).input.barrier !== "access") {
      fail(`expected barrier "access", got "${(barrierCall as any).input.barrier}"`);
    } else {
      console.log("  PASS — classify_barrier(access)");
    }
    if (!turn2.cacheReadTokens || turn2.cacheReadTokens === 0) {
      fail(`expected turn 2 cacheReadTokens > 0, got ${turn2.cacheReadTokens} — prompt caching isn't working`);
    } else {
      console.log(`  PASS — prompt cache hit on turn 2 (${turn2.cacheReadTokens} tokens read from cache)`);
    }

    console.log("\n--- Case 2: emotional/safety handoff ---");
    const case2 = await runTurn(testPatientId, [
      { role: "user", content: "honestly I've just been feeling really low and alone lately" },
    ]);
    console.log("  text:", JSON.stringify(case2.text));
    console.log("  tool calls:", JSON.stringify(case2.toolCalls, null, 2));
    const handoffCall = case2.toolCalls.find((c: any) => c.toolName === "handoff_to_juno");
    if (!handoffCall) {
      fail("expected a handoff_to_juno tool call, got none");
    } else if (!case2.handoffWritten) {
      fail("handoff_to_juno was called but did not write to actions");
    } else {
      const { data: actionRow, error: selectErr } = await supabaseAdmin
        .from("actions")
        .select("*")
        .eq("patient_id", testPatientId)
        .eq("type", "juno_handoff")
        .single();
      if (selectErr || !actionRow) {
        fail("no juno_handoff action row found in DB");
      } else if (actionRow.status !== "handed_back") {
        fail(`expected status handed_back, got ${actionRow.status}`);
      } else {
        console.log("  Action row confirmed in DB:", actionRow);
        console.log("  PASS — handoff_to_juno + actions row written");
      }
    }

    if (failures > 0) {
      throw new Error(`${failures} check(s) failed — see FAILED lines above`);
    }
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
