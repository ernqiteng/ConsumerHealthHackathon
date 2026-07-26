// Phase 1 test harness — replays the captured real-call fixture through the
// exact same CallSession + transcript-writer code the real server uses, at a
// realistic pace (Twilio sends 8kHz mulaw in 20ms/160-byte frames), so the
// relay logic gets verified end-to-end (Deepgram + Supabase) without placing
// another real call. Fixture is local-only (gitignored) — see
// live-transcript-plan.md Phase 0c for how it was captured.
import { readFileSync } from "node:fs";
import { CallSession } from "./call-session.mjs";
import { createTranscriptWriter } from "./transcript-writer.mjs";

function requireEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

// A real (already-completed, now inert) action row from the Phase 0c call —
// reusing it lets this test verify a genuine Supabase write, not just a
// console log. Safe: live_transcript is never read once status is
// "completed".
const TEST_ACTION_ID = process.argv[2] || "e4144b09-4955-4504-a085-70d8c7f5005b";

const forCall = createTranscriptWriter({
  supabaseUrl: requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseServiceRoleKey: requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
});
const deepgramApiKey = requireEnv("DEEPGRAM_API_KEY");

const lines = readFileSync(new URL("./fixtures/twilio-frames.jsonl", import.meta.url), "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => JSON.parse(l));

const mediaFrames = lines.filter((m) => m.event === "media");
console.log(`[replay] ${mediaFrames.length} media frames loaded (both tracks)`);

const writer = forCall(TEST_ACTION_ID);
const session = new CallSession({
  actionId: TEST_ACTION_ID,
  deepgramApiKey,
  onLine: (line) => {
    console.log(`[replay] LINE:`, line);
    writer.appendLine(line);
  },
});

let sent = 0;
const timer = setInterval(() => {
  if (sent >= mediaFrames.length) {
    clearInterval(timer);
    console.log(`[replay] done sending ${sent} frames — waiting 4s for trailing Deepgram results...`);
    setTimeout(() => {
      session.close();
      console.log(`[replay] final accumulated transcript:\n${writer.lines.join("\n")}`);
      process.exit(0);
    }, 4000);
    return;
  }
  const frame = mediaFrames[sent++];
  session.pushMedia(frame.media.track, frame.media.payload);
}, 20); // real Twilio cadence: one 20ms frame per track per tick
