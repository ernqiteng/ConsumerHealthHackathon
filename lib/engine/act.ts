import Anthropic from "@anthropic-ai/sdk";
import { supabaseAdmin } from "../supabase/admin";
import { placeOutboundCall } from "../elevenlabs";
import { assertLogisticsOnly, assertUrgencyFromJuno } from "./guardrails";
import type { ActionType } from "../types";

const client = new Anthropic();

// "1994-03-14" -> "14 March 1994" — how a person actually says a date of
// birth out loud, not the raw ISO string Supabase stores.
function formatDateOfBirth(iso: string | null | undefined): string {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export async function pickScheduleDate(
  patientId: string,
): Promise<{ scheduledFor: string; rescheduledFrom: string | null }> {
  const today = new Date().toISOString().slice(0, 10);
  const { data: pacing, error } = await supabaseAdmin
    .from("pacing_schedule")
    .select("date, protected")
    .eq("patient_id", patientId)
    .gte("date", today)
    .order("date", { ascending: true });
  if (error) throw error;

  const firstOpenDay = (pacing ?? []).find((d) => !d.protected)?.date ?? today;
  return {
    scheduledFor: firstOpenDay,
    rescheduledFrom: firstOpenDay !== today ? today : null,
  };
}

export async function draftCallBrief(input: {
  patientName: string;
  dateOfBirth?: string;
  medication?: string;
  requestKind: "prescription_authorisation" | "appointment_booking";
  urgencySignal?: "routine" | "soon" | "urgent";
  flareSummary?: string;
}) {
  const response = await client.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 800,
    tool_choice: { type: "tool", name: "draft_call_brief" },
    tools: [
      {
        name: "draft_call_brief",
        description:
          "Draft the context an ElevenLabs voice agent will use for a real outbound phone call. Logistics only. urgency_wording is always required: if the user message states an urgency signal from Juno's own detection, urgency_wording MUST be that exact word (never invent your own clinical urgency assessment). If the user message states no urgency signal (e.g. a routine prescription chase), set urgency_wording to an empty string \"\" — never a placeholder word like 'unknown' or 'n/a'.",
        strict: true,
        input_schema: {
          type: "object",
          properties: {
            opening: { type: "string" },
            request: { type: "string" },
            patient_context: { type: "string" },
            urgency_wording: { type: "string" },
            boundaries: { type: "string" },
          },
          required: ["opening", "request", "patient_context", "urgency_wording", "boundaries"],
          additionalProperties: false,
        },
      },
    ],
    messages: [
      {
        role: "user",
        content: [
          `The caller's name is Kuno — the opening must introduce it as "Kuno", never "Juno" (Juno is a separate product the patient uses; the two are easy to confuse).`,
          `Patient: ${input.patientName}`,
          input.dateOfBirth
            ? `Patient's date of birth: ${input.dateOfBirth}. patient_context must include the patient's full name and date of birth clearly, since UK receptionists routinely verify identity with both before discussing anything.`
            : null,
          input.medication ? `Medication: ${input.medication}` : null,
          `Call goal: ${
            input.requestKind === "prescription_authorisation"
              ? "Request the repeat-prescription authorisation from the GP practice before the patient runs out."
              : "Book an appointment for the patient."
          }`,
          input.urgencySignal
            ? `Urgency signal from Juno's own detection (use this word verbatim in urgency_wording, do not upgrade or downgrade it): ${input.urgencySignal}`
            : null,
          input.flareSummary ? `Flare summary from Juno: ${input.flareSummary}` : null,
          `boundaries must instruct the voice agent to say something like "I can't speak to that — that's between the patient and their clinician" if asked anything clinical.`,
        ]
          .filter(Boolean)
          .join("\n"),
      },
    ],
  });

  const block = response.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use") throw new Error("No call brief produced");
  const brief = block.input as Record<string, string>;

  // Don't rely on the model to produce a clean "" when there's no urgency
  // signal to trace — force it in code. The model has been observed
  // producing odd artifact strings here instead; since assertUrgencyFromJuno
  // never inspects this field when urgencySignal is absent, whatever the
  // model wrote is semantically unused anyway, so overriding it is strictly
  // safer than trusting free-form compliance for a field that isn't even
  // supposed to carry information in this branch.
  if (!input.urgencySignal) {
    brief.urgency_wording = "";
  }

  assertUrgencyFromJuno(brief as any, input.urgencySignal);
  return brief;
}

export async function runAction(opts: {
  patientId: string;
  type: ActionType;
  providerPhone: string;
  brief: Record<string, string>;
}) {
  const { data: patient } = await supabaseAdmin
    .from("patients")
    .select("name, date_of_birth")
    .eq("id", opts.patientId)
    .single();
  assertLogisticsOnly({ type: opts.type });

  const { scheduledFor, rescheduledFrom } = await pickScheduleDate(opts.patientId);

  const { data: action, error } = await supabaseAdmin
    .from("actions")
    .insert({
      patient_id: opts.patientId,
      type: opts.type,
      status: "scheduled",
      scheduled_for: scheduledFor,
      rescheduled_from: rescheduledFrom,
      call_brief: JSON.stringify(opts.brief),
    })
    .select()
    .single();
  if (error) throw error;

  await supabaseAdmin.from("actions").update({ status: "calling" }).eq("id", action.id);

  const { conversationId, callSid } = await placeOutboundCall({
    toNumber: opts.providerPhone,
    dynamicVariables: {
      opening: opts.brief.opening,
      request: opts.brief.request,
      patient_context: opts.brief.patient_context,
      urgency_wording: opts.brief.urgency_wording,
      boundaries: opts.brief.boundaries,
      // Raw, exact facts — not routed through Claude's drafted prose, so an
      // identity check ("what's the DOB?") gets a precise answer rather than
      // however patient_context happened to phrase it. patient_id is used by
      // the check_pacing_window tool's URL ({{patient_id}}), invisible to the
      // agent as a value it has to remember or copy correctly.
      patient_id: opts.patientId,
      patient_name: patient?.name ?? "",
      date_of_birth: formatDateOfBirth(patient?.date_of_birth),
    },
  });

  await supabaseAdmin.from("actions").update({ conversation_id: conversationId }).eq("id", action.id);

  // callSid is returned (not acted on here) so the caller — a route handler,
  // which has request scope — can schedule the optional live-transcript
  // relay hookup via next/server's after(). Keeping that out of this
  // framework-agnostic engine function is deliberate: runAction() is also
  // reachable from plain Node scripts with no request context to hook into.
  return { actionId: action.id, conversationId, callSid };
}
