// Run with: npx tsx --env-file=.env.local scripts/test-notice.ts
import { detectMissedDosePattern } from "../lib/engine/notice";

async function main() {
  const missed = await detectMissedDosePattern({
    medication: "propranolol",
    windowDays: 5,
    logs: [
      { scheduled_time: "2026-07-20T08:00:00Z", taken: true },
      { scheduled_time: "2026-07-20T20:00:00Z", taken: false },
      { scheduled_time: "2026-07-21T08:00:00Z", taken: true },
      { scheduled_time: "2026-07-21T20:00:00Z", taken: false },
      { scheduled_time: "2026-07-22T08:00:00Z", taken: true },
      { scheduled_time: "2026-07-22T20:00:00Z", taken: false },
    ],
  });
  console.log("Missed-dose case:", missed);
  if (!missed.triggered) throw new Error("Expected triggered:true for 3 misses");

  const adherent = await detectMissedDosePattern({
    medication: "midodrine",
    windowDays: 5,
    logs: [
      { scheduled_time: "2026-07-20T08:00:00Z", taken: true },
      { scheduled_time: "2026-07-21T08:00:00Z", taken: true },
      { scheduled_time: "2026-07-22T08:00:00Z", taken: true },
    ],
  });
  console.log("Adherent case:", adherent);
  if (adherent.triggered) throw new Error("Expected triggered:false for full adherence");

  console.log("PASS");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
