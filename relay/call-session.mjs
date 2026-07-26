// One CallSession per Twilio Media Stream connection — owns two Deepgram
// live connections (one per audio track) and turns their final results into
// ordered "Kuno: ..." / "Receptionist: ..." lines.
//
// Track→speaker mapping confirmed empirically against a real captured call
// (relay/fixtures, not committed — see live-transcript-plan.md Phase 0c):
// Twilio's "inbound" track is audio *from* the far end (the receptionist),
// "outbound" is audio Twilio plays *to* them (Kuno's synthesized voice).
import WebSocket from "ws";

const DEEPGRAM_WS_BASE = "wss://api.deepgram.com/v1/listen";
const DEEPGRAM_PARAMS = "model=nova-2&encoding=mulaw&sample_rate=8000&channels=1&punctuate=true";

const TRACK_SPEAKER = { inbound: "Receptionist", outbound: "Kuno" };

function openDeepgramConnection(apiKey, onTranscript, label) {
  const ws = new WebSocket(`${DEEPGRAM_WS_BASE}?${DEEPGRAM_PARAMS}`, {
    headers: { Authorization: `Token ${apiKey}` },
  });
  ws.on("message", (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (msg.type !== "Results") return;
    const alt = msg.channel?.alternatives?.[0];
    const text = alt?.transcript?.trim();
    if (msg.is_final && text) onTranscript(text);
  });
  ws.on("error", (err) => {
    // Fail open: a dead Deepgram connection just means this speaker's lines
    // stop appearing live — the call itself, and the reveal-at-completion
    // fallback, are both completely unaffected.
    console.error(`[relay] Deepgram (${label}) error:`, err.message);
  });
  return ws;
}

export class CallSession {
  constructor({ actionId, deepgramApiKey, onLine }) {
    this.actionId = actionId;
    this.onLine = onLine;
    this.connections = {
      inbound: openDeepgramConnection(deepgramApiKey, (text) => this.#emit("inbound", text), "receptionist"),
      outbound: openDeepgramConnection(deepgramApiKey, (text) => this.#emit("outbound", text), "kuno"),
    };
  }

  #emit(track, text) {
    const speaker = TRACK_SPEAKER[track] ?? track;
    this.onLine(`${speaker}: ${text}`);
  }

  // `payload` is the base64 mulaw chunk straight off a Twilio "media" event.
  pushMedia(track, payloadBase64) {
    const conn = this.connections[track];
    if (!conn || conn.readyState !== WebSocket.OPEN) return;
    conn.send(Buffer.from(payloadBase64, "base64"));
  }

  close() {
    for (const conn of Object.values(this.connections)) {
      if (conn.readyState === WebSocket.OPEN || conn.readyState === WebSocket.CONNECTING) {
        try {
          conn.send(JSON.stringify({ type: "CloseStream" }));
        } catch {
          // already closing
        }
      }
      conn.close();
    }
  }
}
