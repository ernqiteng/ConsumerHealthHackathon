// Run with: npx tsx --env-file=.env.local scripts/test-supabase-connection.ts
import { supabaseAdmin } from "../lib/supabase/admin";

const TABLES = [
  "patients",
  "symptom_logs",
  "medication_logs",
  "flares",
  "pacing_schedule",
  "providers",
  "actions",
] as const;

async function main() {
  for (const table of TABLES) {
    const { error, count } = await supabaseAdmin.from(table).select("*", { count: "exact", head: true });
    if (error) {
      console.log(`${table}: MISSING or ERROR — ${error.message}`);
    } else {
      console.log(`${table}: OK (${count} rows)`);
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
