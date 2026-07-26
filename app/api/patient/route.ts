import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Single-patient demo (see description.md's non-goals — no auth/multi-patient
// support). Returns the real seeded IDs and context the dashboard needs:
// patient identity for the header, provider for /api/act, and the medication
// with recent missed doses (derived from the logs, not hardcoded).
export async function GET() {
  const [{ data: patient, error: patientError }, { data: provider, error: providerError }] = await Promise.all([
    supabaseAdmin.from("patients").select("id, name, conditions, date_of_birth").limit(1).single(),
    supabaseAdmin.from("providers").select("id, name").eq("type", "gp_practice").limit(1).single(),
  ]);

  if (patientError || !patient) {
    return Response.json({ error: "no patient found — has supabase/seed.sql been run?" }, { status: 404 });
  }
  if (providerError || !provider) {
    return Response.json({ error: "no gp_practice provider found — has supabase/seed.sql been run?" }, { status: 404 });
  }

  const { data: missed } = await supabaseAdmin
    .from("medication_logs")
    .select("medication")
    .eq("patient_id", patient.id)
    .eq("taken", false)
    .order("scheduled_time", { ascending: false })
    .limit(1)
    .maybeSingle();

  return Response.json({
    patientId: patient.id,
    patientName: patient.name,
    conditions: patient.conditions ?? [],
    dateOfBirth: patient.date_of_birth ?? null,
    medication: missed?.medication ?? null,
    providerId: provider.id,
    providerName: provider.name,
  });
}
