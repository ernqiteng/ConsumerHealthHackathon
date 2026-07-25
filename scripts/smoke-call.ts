// Run with: npx tsx --env-file=.env.local scripts/smoke-call.ts
import { placeOutboundCall, waitForCompletion, formatTranscript } from "../lib/elevenlabs";

async function main() {
  const { conversationId } = await placeOutboundCall({
    toNumber: process.env.DEMO_RECEIVING_NUMBER!,
    dynamicVariables: { patient_name: "Test Patient", call_goal: "smoke test" },
  });
  console.log("Placed call:", conversationId);
  const result = await waitForCompletion(conversationId);
  console.log("Status:", result.status);
  console.log(formatTranscript(result.transcript));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
