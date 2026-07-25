import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Whole-week view for the dashboard's PacingStrip — one request instead of
// seven hits on /api/pacing-window (which stays single-date for the
// ElevenLabs mid-call tool). GET /api/pacing-week?patientId=...&start=YYYY-MM-DD
export async function GET(req: Request) {
  const url = new URL(req.url);
  const patientId = url.searchParams.get("patientId");
  const start = url.searchParams.get("start") ?? new Date().toISOString().slice(0, 10);

  if (!patientId) {
    return Response.json({ error: "patientId query param is required" }, { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) {
    return Response.json({ error: "start must be YYYY-MM-DD" }, { status: 400 });
  }

  const end = new Date(`${start}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 6);
  const endStr = end.toISOString().slice(0, 10);

  const [{ data: days, error: daysError }, { data: actions, error: actionsError }] = await Promise.all([
    supabaseAdmin
      .from("pacing_schedule")
      .select("*")
      .eq("patient_id", patientId)
      .gte("date", start)
      .lte("date", endStr)
      .order("date"),
    supabaseAdmin
      .from("actions")
      .select("*")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false }),
  ]);

  if (daysError || actionsError) {
    return Response.json({ error: daysError?.message ?? actionsError?.message }, { status: 500 });
  }

  return Response.json({ days: days ?? [], actions: actions ?? [], start, end: endStr });
}
