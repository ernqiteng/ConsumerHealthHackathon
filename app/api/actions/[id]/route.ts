import { supabaseAdmin } from "@/lib/supabase/admin";
import { getConversation, formatTranscript } from "@/lib/elevenlabs";
import { confirmAction } from "@/lib/engine/confirm";

export const runtime = "nodejs";

const SELECT_FIELDS =
  "status, call_brief, confirmation_transcript, summary, conversation_id, live_transcript";

// Polled by LiveCallView while a call is in flight, so the UI reflects the
// real action row instead of a canned transcript on a timer. Polling
// ElevenLabs directly here is the primary completion path (proven in Step 5);
// the post-call webhook on the deployed app is a latency optimization on top.
// While the call is still in progress, the response also carries
// live_transcript — ElevenLabs' partial transcript so far — so the UI can
// stream the conversation as it happens instead of a blank waiting panel.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { data, error } = await supabaseAdmin.from("actions").select(SELECT_FIELDS).eq("id", id).single();
  if (error || !data) {
    return Response.json({ error: "action not found" }, { status: 404 });
  }

  if (data.status !== "calling" || !data.conversation_id) {
    return Response.json(data);
  }

  const conversation = await getConversation(data.conversation_id);
  if (conversation.status !== "done" && conversation.status !== "failed") {
    // Still ringing / in progress on ElevenLabs' side. ElevenLabs itself
    // never populates this mid-call (confirmed repeatedly by real-call
    // testing — see live-transcript-plan.md), so in practice this is always
    // empty; if that ever changes, prefer it since it's the authoritative
    // source. Otherwise fall back to the DB column the live-transcript relay
    // writes to (see relay/), which is genuinely live. Either way this is
    // best-effort — an empty result here just means the UI shows its
    // reveal-at-completion fallback, exactly as it always has.
    const elevenLabsLive = formatTranscript(conversation.transcript ?? []);
    return Response.json({
      ...data,
      live_transcript: elevenLabsLive || data.live_transcript || "",
    });
  }

  await confirmAction(id, data.conversation_id);

  const { data: updated, error: refetchError } = await supabaseAdmin
    .from("actions")
    .select(SELECT_FIELDS)
    .eq("id", id)
    .single();
  if (refetchError || !updated) {
    return Response.json({ error: "action not found after confirm" }, { status: 404 });
  }

  return Response.json(updated);
}
