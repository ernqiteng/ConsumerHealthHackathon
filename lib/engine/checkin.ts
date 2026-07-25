import { supabaseAdmin } from "../supabase/admin";

export async function buildHistoryBlock(patientId: string): Promise<string> {
  const [{ data: symptoms }, { data: meds }] = await Promise.all([
    supabaseAdmin.from("symptom_logs").select("*").eq("patient_id", patientId).order("timestamp"),
    supabaseAdmin.from("medication_logs").select("*").eq("patient_id", patientId).order("scheduled_time"),
  ]);

  // IMPORTANT: no Date.now(), no random ordering, nothing that changes between
  // calls with the same patientId — this block must be byte-identical across
  // turns of the same conversation or prompt caching silently does nothing.
  const symptomLines = (symptoms ?? [])
    .map((s) => `${s.timestamp} — ${s.symptom} (severity ${s.severity})${s.notes ? `: ${s.notes}` : ""}`)
    .join("\n");
  const medLines = (meds ?? [])
    .map((m) => `${m.scheduled_time} — ${m.medication} — ${m.taken ? "taken" : "missed"}`)
    .join("\n");

  return `Patient's recent symptom timeline:\n${symptomLines || "(no data yet)"}\n\nPatient's recent medication log:\n${medLines || "(no data yet)"}`;
}
