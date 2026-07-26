// Accumulates lines for one call in memory (this process is the single
// writer for that actions row's live_transcript column — no read-modify-
// write race to worry about, per live-transcript-plan.md Phase 1) and
// updates Supabase on each new line.
import { createClient } from "@supabase/supabase-js";

export function createTranscriptWriter({ supabaseUrl, supabaseServiceRoleKey }) {
  const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

  return function forCall(actionId) {
    const lines = [];
    return {
      async appendLine(line) {
        lines.push(line);
        const { error } = await supabase
          .from("actions")
          .update({ live_transcript: lines.join("\n") })
          .eq("id", actionId);
        if (error) {
          console.error(`[relay] Supabase write failed for ${actionId}:`, error.message);
        }
      },
      lines,
    };
  };
}
