import Anthropic from "@anthropic-ai/sdk";
import type { NoticeResult } from "../types";

const client = new Anthropic();

export async function detectMissedDosePattern(input: {
  medication: string;
  logs: { scheduled_time: string; taken: boolean }[];
  windowDays: number;
}): Promise<NoticeResult> {
  const response = await client.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 512,
    tool_choice: { type: "tool", name: "report_pattern" },
    tools: [
      {
        name: "report_pattern",
        description:
          "Report whether this medication log shows a missed-dose pattern worth a check-in. Triggered means 3 or more doses were missed within the given window.",
        strict: true,
        input_schema: {
          type: "object",
          properties: {
            triggered: { type: "boolean" },
            medication: { type: "string" },
            missed_count: { type: "integer" },
            window_days: { type: "integer" },
            summary: { type: "string" },
          },
          required: ["triggered", "medication", "missed_count", "window_days", "summary"],
          additionalProperties: false,
        },
      },
    ],
    messages: [
      {
        role: "user",
        content: [
          `Medication: ${input.medication}`,
          `Window: last ${input.windowDays} days`,
          `Logs:`,
          ...input.logs.map((l) => `${l.scheduled_time} — ${l.taken ? "taken" : "MISSED"}`),
        ].join("\n"),
      },
    ],
  });

  const block = response.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use") {
    throw new Error("No tool_use block returned: " + JSON.stringify(response.content));
  }
  const result = block.input as Omit<NoticeResult, "kind">;
  return { kind: "missed_doses", ...result };
}

export function flareToNotice(flare: {
  id: string;
  detected_pattern: string;
  summary: string;
}): NoticeResult {
  // No model call — urgency and pattern detection are Juno's job, already done.
  return { triggered: true, kind: "flare", flare_id: flare.id, summary: flare.summary };
}
