import { supabaseAdmin } from "@/lib/supabase/admin";
import { getConversation } from "@/lib/elevenlabs";
import { confirmAction } from "@/lib/engine/confirm";

export const runtime = "nodejs";

const SELECT_FIELDS = "status, call_brief, confirmation_transcript, summary, conversation_id";

// Polled by LiveCallView while a call is in flight, so the UI reflects the
// real action row instead of a canned transcript on a timer.
//
// The post-call webhook (/api/elevenlabs/webhook) isn't registered yet (it
// needs a deployed URL) so nothing else flips "calling" -> "completed". Per
// the webhook route's own comment, polling ElevenLabs directly is the
// primary, already-verified path anyway — so this route does that itself: on
// each poll, if the action is still "calling", check ElevenLabs directly and
// run confirmAction() once the call has actually finished there.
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
    // Still ringing / in progress on ElevenLabs' side — nothing to update yet.
    return Response.json(data);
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
