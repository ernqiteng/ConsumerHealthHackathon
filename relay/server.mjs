// Real Twilio-facing side of the live-transcript relay. Run with:
//   node --env-file=../.env.local server.mjs
// See live-transcript-plan.md — this is deliberately NOT part of the Next.js
// app or its Vercel deploy; it's a standalone process (demo laptop + tunnel,
// or a small always-on host later).
import { WebSocketServer } from "ws";
import { CallSession } from "./call-session.mjs";
import { createTranscriptWriter } from "./transcript-writer.mjs";

const PORT = process.env.RELAY_PORT || 8788;

function requireEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set (relay needs its own copy of the root .env.local)`);
  return v;
}

const forCall = createTranscriptWriter({
  supabaseUrl: requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseServiceRoleKey: requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
});
const deepgramApiKey = requireEnv("DEEPGRAM_API_KEY");

const wss = new WebSocketServer({ port: PORT });
console.log(`[relay] listening on :${PORT}`);

wss.on("connection", (ws) => {
  let session = null;
  let writer = null;

  ws.on("message", (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }

    if (msg.event === "start") {
      const actionId = msg.start?.customParameters?.action_id;
      if (!actionId) {
        console.error("[relay] start event missing action_id — ignoring this stream");
        return;
      }
      console.log(`[relay] stream started for action ${actionId} (callSid ${msg.start?.callSid})`);
      writer = forCall(actionId);
      session = new CallSession({
        actionId,
        deepgramApiKey,
        onLine: (line) => {
          console.log(`[relay] ${actionId}:`, line);
          writer.appendLine(line);
        },
      });
    } else if (msg.event === "media" && session) {
      session.pushMedia(msg.media.track, msg.media.payload);
    } else if (msg.event === "stop") {
      console.log("[relay] stop event received");
      session?.close();
    }
  });

  ws.on("close", () => {
    console.log("[relay] websocket closed");
    session?.close();
  });
});
