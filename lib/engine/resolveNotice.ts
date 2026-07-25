import { supabaseAdmin } from "../supabase/admin";

// Deletes the notice-scan-created "proposed" action row once the notice has
// actually been acted on (call placed, handed back to Juno, or classified as
// needing no action). Without this, the trail shows a dangling "Proposed"
// entry alongside the real resolved one.
//
// Delete rather than update: the status enum has no "superseded" value, and
// marking a chat-only resolution "completed" would read in the trail as a
// call that never happened.
export async function resolveProposedAction(proposedActionId?: string | null): Promise<void> {
  if (!proposedActionId) return;

  // The status guard means we only ever remove a row that is still just a
  // proposal — never one that has since been scheduled or acted on.
  const { error } = await supabaseAdmin
    .from("actions")
    .delete()
    .eq("id", proposedActionId)
    .eq("status", "proposed");

  // Cleanup must never break the primary flow (placing the call / handing off).
  if (error) {
    console.error(`resolveProposedAction: failed to delete proposed action ${proposedActionId}:`, error.message);
  }
}
