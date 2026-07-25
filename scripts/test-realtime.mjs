// Run with: node --env-file=.env.local scripts/test-realtime.mjs
//
// Proves the dashboard's Realtime path end-to-end: subscribes with the SAME
// anon client + channel options the browser uses (Dashboard.tsx), then issues
// a harmless no-op update via the service role and checks the event arrives.
// The failure mode this catches is silent: socket connects fine, zero events
// (actions missing from the supabase_realtime publication, or RLS blocking
// the anon role's visibility).
import { createClient } from "@supabase/supabase-js";

const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const { data: anyAction, error: pickError } = await admin
  .from("actions")
  .select("id, patient_id, summary")
  .limit(1)
  .single();
if (pickError || !anyAction) {
  console.error("No actions row to probe with — seed the DB first.");
  process.exit(1);
}

let received = false;
const channel = anon
  .channel("actions-feed-probe")
  .on(
    "postgres_changes",
    { event: "*", schema: "public", table: "actions", filter: `patient_id=eq.${anyAction.patient_id}` },
    (payload) => {
      received = true;
      console.log("EVENT RECEIVED:", payload.eventType, payload.new?.id ?? payload.old?.id);
    },
  )
  .subscribe(async (status) => {
    console.log("channel status:", status);
    if (status === "SUBSCRIBED") {
      // Must be a GENUINE change — Realtime skips no-op updates (verified
      // empirically: rewriting a column with its own value emits nothing).
      // Append a marker, then revert; both updates should emit events.
      const marker = (anyAction.summary ?? "") + " ·probe";
      const { error } = await admin.from("actions").update({ summary: marker }).eq("id", anyAction.id);
      if (error) return console.error("update error:", error.message);
      console.log("marker update issued on", anyAction.id);
      setTimeout(async () => {
        await admin.from("actions").update({ summary: anyAction.summary }).eq("id", anyAction.id);
        console.log("reverted");
      }, 2500);
    }
  });

setTimeout(async () => {
  console.log(received ? "REALTIME_OK" : "REALTIME_SILENT_FAILURE — socket up but no events; check publication + RLS");
  await anon.removeChannel(channel);
  process.exit(received ? 0 : 1);
}, 8000);
