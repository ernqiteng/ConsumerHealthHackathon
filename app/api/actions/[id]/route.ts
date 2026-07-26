import { supabaseAdmin } from "@/lib/supabase/admin";
import { getConversation, formatTranscript } from "@/lib/elevenlabs";
import { confirmAction } from "@/lib/engine/confirm";

export const runtime = "nodejs";

const SELECT_FIELDS = "status, call_brief, confirmation_transcript, summary, conversation_id";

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
    // Still ringing / in progress on ElevenLabs' side — pass along whatever
    // partial transcript exists so far (empty array while still ringing).
    return Response.json({
      ...data,
      live_transcript: formatTranscript(conversation.transcript ?? []),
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
