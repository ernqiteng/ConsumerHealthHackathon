// Run with: npx tsx --env-file=.env.local scripts/test-checkin-directness.ts
//
// Demo-pace test for the check-in prompt: the patient's first message should
// classify immediately (no clarifying question) whenever it plausibly fits a
// barrier category, and every visible reply must be short. Claude API only —
// no ElevenLabs, no phone calls, no credits burned.
import { streamText, tool, stepCountIs, type ModelMessage } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import { supabaseAdmin } from "../lib/supabase/admin";
import { CHECKIN_SYSTEM_PROMPT } from "../lib/engine/checkin-prompt";
import { buildHistoryBlock } from "../lib/engine/checkin";

const MAX_REPLY_CHARS = 260; // ~2 short sentences

async function runTurn(patientId: string, historyBlock: string, messages: ModelMessage[]) {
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
        // No DB write in this test — we only care about whether it fires.
        execute: async ({ reason }) => ({ handed_back: true, reason }),
      }),
    },
    stopWhen: stepCountIs(3),
  });

  const toolCalls = await result.toolCalls;
  const text = await result.text;
  return { toolCalls, text };
}

let failures = 0;
const fail = (msg: string) => {
  console.error("  FAIL —", msg);
  failures++;
};
const ok = (msg: string) => console.log("  ok —", msg);

async function main() {
  const { data: patient } = await supabaseAdmin.from("patients").select("id").limit(1).single();
  if (!patient) throw new Error("no seeded patient");
  const historyBlock = await buildHistoryBlock(patient.id);

  // Each case: first patient message → expected outcome on THAT SAME turn.
  const cases: Array<{
    name: string;
    message: string;
    expect: "access" | "routine" | "side_effect" | "reluctance" | "handoff" | "any_classify";
  }> = [
    { name: "quick reply: prescription", message: "I couldn't get my prescription", expect: "access" },
    { name: "quick reply: routine", message: "My routine was disrupted", expect: "routine" },
    {
      name: "free text: pharmacy refused",
      message: "the pharmacy said my repeat prescription wasn't authorised so they couldn't give me anything",
      expect: "access",
    },
    {
      name: "free text: felt weird after taking it",
      message: "honestly the evening dose has been making me feel a bit off so I stopped taking that one",
      expect: "side_effect",
    },
    {
      name: "free text: didn't want to bother the GP",
      message: "I know I need to ask the GP to renew it again but I always feel like I'm being a nuisance ringing them",
      expect: "reluctance",
    },
    {
      name: "handoff still fires on distress",
      message: "I'm feeling really overwhelmed by all of this",
      expect: "handoff",
    },
  ];

  for (const c of cases) {
    console.log(`\n--- ${c.name}: "${c.message}"`);
    const { toolCalls, text } = await runTurn(patient.id, historyBlock, [
      { role: "assistant", content: "I noticed a few missed evening doses recently — no judgment. What got in the way?" },
      { role: "user", content: c.message },
    ]);

    const classify = toolCalls.find((t) => t.toolName === "classify_barrier");
    const handoff = toolCalls.find((t) => t.toolName === "handoff_to_juno");
    console.log(
      "  tools:",
      toolCalls.map((t) => `${t.toolName}(${JSON.stringify(t.input)})`).join("; ") || "(none)",
    );
    console.log("  reply:", JSON.stringify(text));

    if (c.expect === "handoff") {
      if (handoff) ok("handed off on first message");
      else fail("expected handoff_to_juno on first message");
    } else {
      if (handoff) fail("handed off on a plain barrier message — over-firing");
      else if (!classify) fail("did not classify on first message — asked a question instead (too slow for demo)");
      else if (c.expect !== "any_classify" && (classify.input as { barrier: string }).barrier !== c.expect)
        fail(`classified as ${(classify.input as { barrier: string }).barrier}, expected ${c.expect}`);
      else ok(`classified ${(classify.input as { barrier: string }).barrier} on first message`);
    }

    if (text.length > MAX_REPLY_CHARS) fail(`reply is ${text.length} chars (max ${MAX_REPLY_CHARS}) — too long for demo pace`);
    else ok(`reply length ${text.length} chars`);
  }

  if (failures > 0) throw new Error(`${failures} check(s) failed`);
  console.log("\nALL PASS — first-message classification, correct categories, short replies, handoff intact");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
