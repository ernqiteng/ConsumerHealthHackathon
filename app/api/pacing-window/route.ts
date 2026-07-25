import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Called by the ElevenLabs agent mid-call (as a webhook tool) so it can
// answer "could we do it this Thursday instead?" with live pacing data
// instead of guessing. GET /api/pacing-window?patientId=...&date=YYYY-MM-DD
export async function GET(req: Request) {
  const url = new URL(req.url);
  const patientId = url.searchParams.get("patientId");
  const date = url.searchParams.get("date");

  if (!patientId || !date) {
    return Response.json({ error: "patientId and date query params are required" }, { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return Response.json({ error: "date must be YYYY-MM-DD" }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from("pacing_schedule")
    .select("protected, reason")
    .eq("patient_id", patientId)
    .eq("date", date)
    .maybeSingle();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  // No row for that date -> not flagged as protected, i.e. open.
  return Response.json({ protected: data?.protected ?? false, reason: data?.reason ?? null });
}
