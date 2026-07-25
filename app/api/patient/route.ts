import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Single-patient demo (see description.md's non-goals — no auth/multi-patient
// support). Returns the real seeded IDs the dashboard needs to call /api/act,
// since the frontend previously only had fixed fake UUIDs from lib/mocks.ts.
export async function GET() {
  const [{ data: patient, error: patientError }, { data: provider, error: providerError }] = await Promise.all([
    supabaseAdmin.from("patients").select("id, name").limit(1).single(),
    supabaseAdmin.from("providers").select("id, name").eq("type", "gp_practice").limit(1).single(),
  ]);

  if (patientError || !patient) {
    return Response.json({ error: "no patient found — has supabase/seed.sql been run?" }, { status: 404 });
  }
  if (providerError || !provider) {
    return Response.json({ error: "no gp_practice provider found — has supabase/seed.sql been run?" }, { status: 404 });
  }

  return Response.json({
    patientId: patient.id,
    patientName: patient.name,
    providerId: provider.id,
    providerName: provider.name,
  });
}
