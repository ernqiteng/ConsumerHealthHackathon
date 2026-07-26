// Optional, best-effort live-transcript relay hookup (see
// live-transcript-plan.md). Attaches a Twilio media-stream fork to an
// already-placed call so relay/server.mjs can transcribe it live via
// Deepgram. Deliberately opt-in (LIVE_TRANSCRIPT_WSS_URL unset = no-op) and
// fire-and-forget — this must never affect call placement, timing, or the
// action row beyond the live_transcript column the relay writes to
// separately. Every failure here is caught and logged, never thrown.

const TWILIO_BASE = "https://api.twilio.com/2010-04-01";

function twilioAuthHeader(): string {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) throw new Error("TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN not set");
  return `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`;
}

// Twilio only accepts a stream attach once the call is actually answered —
// confirmed empirically (live-transcript-plan.md Phase 0c polled to
// "in-progress" before attaching). A call still ringing, or one that's
// already ended before anyone picks up, both just mean no fork happens —
// the reveal-at-completion fallback (already shipped) covers it either way.
async function waitForCallAnswered(callSid: string, sid: string, auth: string, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await fetch(`${TWILIO_BASE}/Accounts/${sid}/Calls/${callSid}.json`, {
      headers: { Authorization: auth },
    });
    if (res.ok) {
      const { status } = await res.json();
      if (status === "in-progress") return true;
      if (status === "completed" || status === "failed" || status === "busy" || status === "no-answer" || status === "canceled") {
        return false;
      }
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}

export async function startLiveTranscriptFork(opts: { callSid: string | null; actionId: string }): Promise<void> {
  const wssUrl = process.env.LIVE_TRANSCRIPT_WSS_URL;
  if (!wssUrl) {
    console.log("[liveTranscriptFork] LIVE_TRANSCRIPT_WSS_URL unset — skipping (feature disabled)");
    return;
  }
  if (!opts.callSid) {
    console.warn(`[liveTranscriptFork] no callSid for action ${opts.actionId} — skipping (see elevenlabs.ts warning above)`);
    return;
  }

  try {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    if (!sid) return;
    const auth = twilioAuthHeader();

    console.log(`[liveTranscriptFork] waiting for ${opts.callSid} to be answered...`);
    const answered = await waitForCallAnswered(opts.callSid, sid, auth, 45_000);
    if (!answered) {
      console.log(`[liveTranscriptFork] ${opts.callSid} never reached in-progress within 45s — skipping`);
      return;
    }
    console.log(`[liveTranscriptFork] ${opts.callSid} answered — attaching stream`);

    const body = new URLSearchParams({ Url: wssUrl, Track: "both_tracks" });
    body.append("Parameter1.Name", "action_id");
    body.append("Parameter1.Value", opts.actionId);

    const res = await fetch(`${TWILIO_BASE}/Accounts/${sid}/Calls/${opts.callSid}/Streams.json`, {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!res.ok) {
      console.warn(`[liveTranscriptFork] stream attach failed (${res.status}): ${await res.text()}`);
    } else {
      console.log(`[liveTranscriptFork] stream attach succeeded for action ${opts.actionId}`);
    }
  } catch (err) {
    console.warn("[liveTranscriptFork] failed, continuing without live transcript:", err);
  }
}
