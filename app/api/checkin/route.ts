import { streamText, tool, stepCountIs, convertToModelMessages, type UIMessage } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { CHECKIN_SYSTEM_PROMPT } from "@/lib/engine/checkin-prompt";
import { buildHistoryBlock } from "@/lib/engine/checkin";
import { resolveProposedAction } from "@/lib/engine/resolveNotice";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const { messages, patientId, proposedActionId } = await req.json();
  const historyBlock = await buildHistoryBlock(patientId);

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
    // useChat sends UIMessage[] (parts-based); streamText needs ModelMessage[].
    messages: await convertToModelMessages(messages as UIMessage[]),
    tools: {
      classify_barrier: tool({
        description: "Record the root cause of the missed dose once you're confident.",
        inputSchema: z.object({
          barrier: z.enum(["routine", "access", "side_effect", "reluctance"]),
          evidence: z.string(),
        }),
        execute: async ({ barrier, evidence }) => {
          // Only the access barrier leads onward to a call — every other
          // barrier ends here, so the originating notice is resolved now.
          // For access, resolution happens in /api/act once the patient
          // actually consents to the call; if they never do, the proposed
          // row correctly remains.
          const resolved = barrier !== "access";
          if (resolved) await resolveProposedAction(proposedActionId);
          return { recorded: true, barrier, evidence, resolved };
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
          await resolveProposedAction(proposedActionId);
          return { handed_back: true, reason };
        },
      }),
    },
    stopWhen: stepCountIs(3),
  });

  return result.toUIMessageStreamResponse();
}
