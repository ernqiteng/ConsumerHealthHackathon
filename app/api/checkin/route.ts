import { streamText, tool, stepCountIs, convertToModelMessages, type UIMessage, type SystemModelMessage } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { CHECKIN_SYSTEM_PROMPT } from "@/lib/engine/checkin-prompt";
import { buildHistoryBlock } from "@/lib/engine/checkin";
import { languageLabel } from "@/lib/languages";

export const runtime = "nodejs";

export async function POST(req: Request) {
  // useChat's DefaultChatTransport sends UIMessages (parts arrays), which
  // streamText doesn't accept directly — convert to ModelMessages first.
  const {
    messages,
    patientId,
    language,
  }: { messages: UIMessage[]; patientId: string; language?: string } = await req.json();
  const historyBlock = await buildHistoryBlock(patientId);

  const system: SystemModelMessage[] = [
    { role: "system", content: CHECKIN_SYSTEM_PROMPT },
    {
      role: "system",
      content: historyBlock,
      providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } },
    },
  ];

  // Optional per-patient language preference — the barrier categories, the
  // rules, and the demo pace are unchanged; only the words Kuno says differ.
  const languageName = language ? languageLabel(language) : null;
  if (languageName && language !== "en") {
    system.push({
      role: "system",
      content:
        `Respond to the patient only in ${languageName} — every message you send them, start to finish. ` +
        `Keep the same tone, brevity (max two short sentences), and rules as above; only the language changes. ` +
        `Tool call arguments (evidence, note) are for internal review, never shown to the patient — write those in English regardless.`,
    });
  }

  const result = streamText({
    model: anthropic("claude-sonnet-5"),
    system,
    messages: await convertToModelMessages(messages),
    tools: {
      classify_barrier: tool({
        description: "Record the root cause of the missed dose once you're confident.",
        inputSchema: z.object({
          barrier: z.enum(["routine", "access", "side_effect", "reluctance"]),
          evidence: z.string(),
        }),
        execute: async ({ barrier, evidence }) => {
          return { recorded: true, barrier, evidence };
        },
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
          return { handed_back: true, reason };
        },
      }),
    },
    stopWhen: stepCountIs(3),
  });

  return result.toUIMessageStreamResponse();
}
