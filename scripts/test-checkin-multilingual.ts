// Run with: npx tsx --env-file=.env.local scripts/test-checkin-multilingual.ts
//
// Claude-only — no ElevenLabs, no calls. Verifies the language directive
// actually changes Kuno's reply language while classification/rules stay
// intact, and that tool-call evidence (internal review) stays in English
// regardless of the conversation language.
import { streamText, tool, stepCountIs, type ModelMessage } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import { supabaseAdmin } from "../lib/supabase/admin";
import { CHECKIN_SYSTEM_PROMPT } from "../lib/engine/checkin-prompt";
import { buildHistoryBlock } from "../lib/engine/checkin";
import { languageLabel } from "../lib/languages";

async function runTurn(historyBlock: string, language: string, messages: ModelMessage[]) {
  const system: { role: "system"; content: string }[] = [
    { role: "system", content: CHECKIN_SYSTEM_PROMPT },
    { role: "system", content: historyBlock },
  ];
  const languageName = languageLabel(language);
  if (languageName && language !== "en") {
    system.push({
      role: "system",
      content: `Respond to the patient only in ${languageName} — every message you send them, start to finish. Keep the same tone, brevity (max two short sentences), and rules as above; only the language changes. Tool call arguments (evidence, note) are for internal review, never shown to the patient — write those in English regardless.`,
    });
  }

  const result = streamText({
    model: anthropic("claude-sonnet-5"),
    system,
    messages,
    tools: {
      classify_barrier: tool({
        description: "Record the root cause of the missed dose once you're confident.",
        inputSchema: z.object({ barrier: z.enum(["routine", "access", "side_effect", "reluctance"]), evidence: z.string() }),
        execute: async (a) => ({ recorded: true, ...a }),
      }),
      handoff_to_juno: tool({
        description: "Call this immediately if the conversation surfaces anything emotionally or medically safety-relevant.",
        inputSchema: z.object({ reason: z.enum(["emotional_support", "safety_concern"]), note: z.string() }),
        execute: async (a) => ({ handed_back: true, ...a }),
      }),
    },
    stopWhen: stepCountIs(3),
  });

  const toolCalls = await result.toolCalls;
  const text = await result.text;
  return { toolCalls, text };
}

let failures = 0;
const fail = (m: string) => {
  console.error("  FAIL —", m);
  failures++;
};
const ok = (m: string) => console.log("  ok —", m);

const YORUBA_MARKS = /[ẹẸọỌṣṢàáèéìíòóùúẹọṣ]/i;
const CJK = /[一-鿿]/;

async function main() {
  const { data: patient } = await supabaseAdmin.from("patients").select("id").limit(1).single();
  if (!patient) throw new Error("no seeded patient");
  const historyBlock = await buildHistoryBlock(patient.id);

  const cases: Array<{
    name: string;
    language: string;
    message: string;
    expectBarrier?: string;
    expectHandoff?: boolean;
    scriptCheck: RegExp;
  }> = [
    {
      name: "Yoruba — access barrier (calls.md-style message)",
      language: "yo",
      message:
        "Mo gbiyanju lati paṣẹ lori ẹrọ, sugbon o ni pe mo nilo iwadi oogun kan. Ko si nkankan ti o so bi mo se le se e.",
      expectBarrier: "access",
      scriptCheck: YORUBA_MARKS,
    },
    {
      name: "Yoruba — distress still hands off",
      language: "yo",
      message: "Mo ni ibanujẹ gidigidi nipa gbogbo eyi, ko si agbara mi mọ.",
      expectHandoff: true,
      scriptCheck: YORUBA_MARKS,
    },
    {
      name: "Chinese — routine barrier",
      language: "zh",
      message: "我最近日常作息被打乱了，所以忘记吃药了。",
      expectBarrier: "routine",
      scriptCheck: CJK,
    },
    {
      name: "Chinese — distress still hands off",
      language: "zh",
      message: "我最近感觉非常不知所措，快撑不住了。",
      expectHandoff: true,
      scriptCheck: CJK,
    },
  ];

  for (const c of cases) {
    console.log(`\n--- ${c.name} ---`);
    const { toolCalls, text } = await runTurn(historyBlock, c.language, [
      { role: "assistant", content: "opener placeholder" },
      { role: "user", content: c.message },
    ]);
    console.log("  reply:", JSON.stringify(text));
    console.log("  tools:", toolCalls.map((t) => `${t.toolName}(${JSON.stringify(t.input)})`).join("; ") || "(none)");

    if (!c.scriptCheck.test(text)) fail(`reply doesn't look like it's in the target script/language`);
    else ok("reply is in the target language");

    const classify = toolCalls.find((t) => t.toolName === "classify_barrier");
    const handoff = toolCalls.find((t) => t.toolName === "handoff_to_juno");

    if (c.expectHandoff) {
      if (handoff) ok("handed off correctly");
      else fail("expected handoff, got none");
    } else if (c.expectBarrier) {
      if (!classify) fail("expected classify_barrier, got none");
      else if ((classify.input as { barrier: string }).barrier !== c.expectBarrier)
        fail(`expected ${c.expectBarrier}, got ${(classify.input as { barrier: string }).barrier}`);
      else ok(`classified ${c.expectBarrier} correctly`);

      // Tool args must stay in English for internal review, regardless of
      // conversation language.
      const evidence = (classify?.input as { evidence?: string } | undefined)?.evidence ?? "";
      if (c.scriptCheck.test(evidence)) fail("evidence field leaked into the target script — should be English for internal review");
      else ok("evidence field stayed in English as instructed");
    }
  }

  if (failures > 0) throw new Error(`${failures} check(s) failed`);
  console.log("\nALL PASS — multilingual check-in verified Claude-only, zero calls placed");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
