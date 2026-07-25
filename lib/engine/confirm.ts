import Anthropic from "@anthropic-ai/sdk";
import { supabaseAdmin } from "../supabase/admin";
import { getConversation, formatTranscript, type TranscriptTurn } from "../elevenlabs";

const client = new Anthropic();

// Split from confirmAction() so the summarization + DB-write logic is
// testable against a synthetic transcript, without needing a real completed
// ElevenLabs conversation (which doesn't exist yet — see the parked
// Twilio/ElevenLabs call issue).
export async function summarizeAndConfirm(actionId: string, transcript: TranscriptTurn[]) {
  const transcriptText = formatTranscript(transcript);

  // Guard the degenerate case explicitly rather than sending an empty
  // transcript to Haiku — found via real testing: an empty transcript
  // (e.g. the call never actually connected) produced a confused
  // meta-response ("I don't see a transcript included...") instead of a
  // coherent summary. A real completed call always has turns; this is only
  // a fallback for the genuinely-nothing-happened case.
  let summary: string;
  if (!transcriptText.trim()) {
    summary = "Kuno placed the call, but no conversation was recorded — please check the call status.";
  } else {
    const response = await client.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 300,
      messages: [
        {
          role: "user",
          content: `Write one short, plain-language paragraph summarizing what happened on this call, for a patient to read. No jargon. Start with "Kuno called...".\n\nTranscript:\n${transcriptText}`,
        },
      ],
    });
    const textBlock = response.content.find((b) => b.type === "text");
    summary = textBlock?.type === "text" ? textBlock.text : "Call completed.";
  }

  // Guard against a real race: overlapping polls (LiveCallView's poll() isn't
  // awaited before the next setInterval tick fires) or the poll and the
  // post-call webhook both landing around the same time can both reach here
  // for the same action while status is still "calling". Haiku's summary
  // isn't deterministic, so without this guard the second write silently
  // overwrites the first with different wording. Only the write that finds
  // status still "calling" actually commits — everyone else's update matches
  // zero rows and no-ops, so whichever call wins is permanent.
  const { error } = await supabaseAdmin
    .from("actions")
    .update({
      status: "completed",
      confirmation_transcript: transcriptText,
      summary,
    })
    .eq("id", actionId)
    .eq("status", "calling");
  if (error) throw error;

  return { summary, transcriptText };
}

// The real entry point once calls actually work — fetches the transcript
// from ElevenLabs, then hands off to summarizeAndConfirm.
export async function confirmAction(actionId: string, conversationId: string) {
  const { transcript } = await getConversation(conversationId);
  return summarizeAndConfirm(actionId, transcript);
}
