// Runs every minute (via Supabase Cron). Detects missed-dose patterns and
// raises a `proposed` action — self-contained, no call into Next.js.
// B's engine enriches call_brief/summary with Haiku labeling later, when
// the dashboard picks the action up.
import { createClient } from "npm:@supabase/supabase-js@2";

const MISS_THRESHOLD = 3;
const WINDOW_DAYS = 5;

Deno.serve(async () => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: patient, error: patientError } = await supabase
    .from("patients")
    .select("id")
    .limit(1)
    .single();

  if (patientError || !patient) {
    return Response.json({ triggered: false, reason: "no patient found" });
  }

  const now = new Date();
  const windowStart = new Date(now.getTime() - WINDOW_DAYS * 86_400_000);

  // Missed = scheduled in the past (already due) and never taken.
  const { data: missed, error: missedError } = await supabase
    .from("medication_logs")
    .select("medication")
    .eq("patient_id", patient.id)
    .eq("taken", false)
    .lt("scheduled_time", now.toISOString())
    .gt("scheduled_time", windowStart.toISOString());

  if (missedError) {
    return Response.json({ triggered: false, error: missedError.message }, { status: 500 });
  }

  const counts: Record<string, number> = {};
  for (const row of missed ?? []) {
    counts[row.medication] = (counts[row.medication] ?? 0) + 1;
  }

  const triggeredEntry = Object.entries(counts).find(([, count]) => count >= MISS_THRESHOLD);
  if (!triggeredEntry) {
    return Response.json({ triggered: false });
  }
  const [medication, missedCount] = triggeredEntry;

  // Idempotency guard: skip if an open action already exists. Cron fires
  // every minute — without this check it would create a new action every tick.
  const { data: openActions, error: openError } = await supabase
    .from("actions")
    .select("id")
    .eq("patient_id", patient.id)
    .eq("type", "prescription_chase")
    .in("status", ["proposed", "scheduled"]);

  if (openError) {
    return Response.json({ triggered: false, error: openError.message }, { status: 500 });
  }
  if (openActions && openActions.length > 0) {
    return Response.json({ triggered: true, skipped: "open action already exists", existing: openActions[0].id });
  }

  const { data: inserted, error: insertError } = await supabase
    .from("actions")
    .insert({
      patient_id: patient.id,
      type: "prescription_chase",
      status: "proposed",
      call_brief:
        `Patient has missed ${missedCount} of the last ${WINDOW_DAYS} scheduled doses of ${medication}. ` +
        `Confirm the repeat prescription is authorised and identify the barrier to taking it.`,
    })
    .select()
    .single();

  if (insertError) {
    return Response.json({ triggered: false, error: insertError.message }, { status: 500 });
  }

  return Response.json({ triggered: true, action_id: inserted.id, medication, missed_count: missedCount });
});
