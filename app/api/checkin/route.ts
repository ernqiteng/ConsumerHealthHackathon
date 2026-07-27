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

  // Per-patient language preference — the barrier categories, the rules,
  // and the demo pace are unchanged; only the words Kuno says differ. This
  // has to fire for English too, not just non-English: earlier turns in the
  // same conversation may already be in Chinese (default lang is "zh"), and
  // without an explicit instruction the model just mirrors that prior
  // context instead of actually switching when the patient changes languages
  // mid-conversation.
  const languageName = languageLabel(language ?? "en") ?? "English";
  system.push({
    role: "system",
    content:
      `Respond to the patient only in ${languageName} — every message you send them, start to finish, ` +
      `regardless of what language earlier turns in this conversation were in. ` +
      `Keep the same tone, brevity (max two short sentences), and rules as above; only the language changes. ` +
      `Tool call arguments (evidence, note) are for internal review, never shown to the patient — write those in English regardless.`,
  });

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
      // Fires only after the patient has explicitly agreed, in their own
      // follow-up message, to Kuno's spoken "should I call them?" — this is
      // what the UI waits for before showing the call-confirmation screen,
      // so classify_barrier alone (which fires on the patient's first
      // message) can no longer skip straight past that consent step.
      confirm_call: tool({
        description:
          "Call this once, only after the patient has explicitly agreed to Kuno calling the practice on their behalf.",
        inputSchema: z.object({}),
        execute: async () => {
          return { confirmed: true };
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
