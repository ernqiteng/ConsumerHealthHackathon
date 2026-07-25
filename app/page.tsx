import { supabaseAdmin } from "@/lib/supabase/admin";
import Dashboard from "@/components/Dashboard";
import type { Action, PacingDay, Patient, Provider } from "@/lib/types";

// Initial data comes from Supabase at request time — never prerender a
// build-time snapshot of a live patient dashboard.
export const dynamic = "force-dynamic";

export default async function Home() {
  // Single-patient demo (see description.md's non-goals — no auth/multi-patient).
  const { data: patient, error: patientError } = await supabaseAdmin
    .from("patients")
    .select("*")
    .limit(1)
    .single();
  if (patientError || !patient) {
    throw new Error("No patient found — has supabase/seed.sql been run?");
  }

  const today = new Date().toISOString().slice(0, 10);
  const [providerRes, pacingRes, actionsRes] = await Promise.all([
    supabaseAdmin.from("providers").select("*").eq("type", "gp_practice").limit(1).single(),
    supabaseAdmin
      .from("pacing_schedule")
      .select("*")
      .eq("patient_id", patient.id)
      .gte("date", today)
      .order("date", { ascending: true })
      .limit(7),
    supabaseAdmin
      .from("actions")
      .select("*")
      .eq("patient_id", patient.id)
      .order("created_at", { ascending: false }),
  ]);
  if (providerRes.error || !providerRes.data) {
    throw new Error("No gp_practice provider found — has supabase/seed.sql been run?");
  }

  return (
    <Dashboard
      patient={patient as Patient}
      provider={providerRes.data as Provider}
      pacing={(pacingRes.data ?? []) as PacingDay[]}
      initialActions={(actionsRes.data ?? []) as Action[]}
    />
  );
}
