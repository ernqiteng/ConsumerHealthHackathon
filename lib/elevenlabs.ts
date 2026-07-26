const ELEVENLABS_BASE = "https://api.elevenlabs.io/v1";

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

function headers() {
  return {
    "xi-api-key": requireEnv("ELEVENLABS_API_KEY"),
    "Content-Type": "application/json",
  };
}

export type TranscriptTurn = {
  role: "agent" | "user" | string;
  message: string;
  time_in_call_secs?: number;
};

export async function placeOutboundCall(opts: {
  toNumber: string; // E.164, e.g. "+447700900000"
  dynamicVariables: Record<string, string>;
}): Promise<{ conversationId: string; callSid: string | null }> {
  const res = await fetch(`${ELEVENLABS_BASE}/convai/twilio/outbound-call`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      agent_id: requireEnv("ELEVENLABS_AGENT_ID"),
      agent_phone_number_id: requireEnv("ELEVENLABS_PHONE_NUMBER_ID"),
      to_number: opts.toNumber,
      conversation_initiation_client_data: {
        dynamic_variables: opts.dynamicVariables,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`ElevenLabs outbound call failed (${res.status}): ${await res.text()}`);
  }

  const data = await res.json();
  // Field name should be confirmed against a real response the first time this runs —
  // see ai.md Step 4/5. Both spellings are accepted defensively.
  const conversationId = data.conversation_id ?? data.conversationId;
  if (!conversationId) {
    throw new Error(`No conversation id in response: ${JSON.stringify(data)}`);
  }
  // ElevenLabs' docs list callSid in the schema, but this hasn't been
  // empirically confirmed against our own account's actual response yet
  // (live-transcript-plan.md Phase 4) — log the raw keys so that's visible
  // the next time a real call is placed, rather than failing silently.
  const callSid = data.callSid ?? data.call_sid ?? null;
  if (!callSid) {
    console.warn(`[elevenlabs] no callSid in outbound-call response. Raw keys: ${Object.keys(data).join(", ")}`);
  }
  return { conversationId, callSid };
}

export async function getConversation(conversationId: string): Promise<{
  status: string;
  transcript: TranscriptTurn[];
}> {
  const res = await fetch(`${ELEVENLABS_BASE}/convai/conversations/${conversationId}`, {
    headers: headers(),
  });
  if (!res.ok) {
    throw new Error(`ElevenLabs get conversation failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return {
    status: data.status,
    transcript: (data.transcript ?? []).map((t: any) => ({
      role: t.role,
      message: t.message,
      time_in_call_secs: t.time_in_call_secs,
    })),
  };
}

export async function waitForCompletion(
  conversationId: string,
  { intervalMs = 4000, timeoutMs = 5 * 60 * 1000 } = {},
): Promise<{ status: string; transcript: TranscriptTurn[] }> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const result = await getConversation(conversationId);
    if (result.status === "done" || result.status === "failed") return result;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Call ${conversationId} did not finish within ${timeoutMs}ms`);
}

export function formatTranscript(turns: TranscriptTurn[]): string {
  // Real calls include tool-call-only turns (e.g. checking pacing) with
  // message: null — found via a live call using check_pacing_window. Skip
  // them; they're not something a patient reading "what was said" needs to
  // see, and rendering them literally produces a confusing "Kuno: null" line.
  return turns
    .filter((t) => t.message)
    .map((t) => `${t.role === "agent" ? "Kuno" : "Receptionist"}: ${t.message}`)
    .join("\n");
}
