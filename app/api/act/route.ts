import { supabaseAdmin } from "@/lib/supabase/admin";
import { draftCallBrief, runAction } from "@/lib/engine/act";
import type { ActionType } from "@/lib/types";

export const runtime = "nodejs";

// draftCallBrief's requestKind vocabulary doesn't match ActionType 1:1 —
// only these two action types correspond to an actual phone call.
const REQUEST_KIND: Partial<Record<ActionType, "prescription_authorisation" | "appointment_booking">> = {
  prescription_chase: "prescription_authorisation",
  appointment_booking: "appointment_booking",
};

// Called once the patient has consented ("Yes, make the call"). Drafts the
// call brief, checks pacing, and places the real outbound call via
// lib/engine/act.ts.
export async function POST(req: Request) {
  const { patientId, providerId, type, medication, urgencySignal, flareSummary } = await req.json();

  const requestKind = REQUEST_KIND[type as ActionType];
  if (!patientId || !providerId || !requestKind) {
    return Response.json(
      { error: "patientId, providerId, and a callable type (prescription_chase | appointment_booking) are required" },
      { status: 400 },
    );
  }

  const [{ data: patient, error: patientError }, { data: provider, error: providerError }] = await Promise.all([
    supabaseAdmin.from("patients").select("name, date_of_birth").eq("id", patientId).single(),
    supabaseAdmin.from("providers").select("phone_number").eq("id", providerId).single(),
  ]);
  if (patientError || !patient) {
    return Response.json({ error: "patient not found" }, { status: 404 });
  }
  if (providerError || !provider) {
    return Response.json({ error: "provider not found" }, { status: 404 });
  }

  const brief = await draftCallBrief({
    patientName: patient.name,
    dateOfBirth: patient.date_of_birth ?? undefined,
    medication,
    requestKind,
    urgencySignal,
    flareSummary,
  });

  const { actionId, conversationId } = await runAction({
    patientId,
    type: type as ActionType,
    providerPhone: provider.phone_number,
    brief,
  });

  return Response.json({ actionId, conversationId });
}
