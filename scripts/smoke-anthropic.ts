// Run with: npx tsx --env-file=.env.local scripts/smoke-anthropic.ts
// (Do NOT use a dotenv import here — see note in ai.md Step 0/1: engine
// modules construct their client at module scope, and ESM import evaluation
// runs before any plain statement in this file, including a dotenv config()
// call. --env-file preloads env vars before any module evaluates, so it's
// the only reliable way to do this for standalone scripts.)
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

async function main() {
  const response = await client.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 32,
    messages: [{ role: "user", content: "Reply with exactly: OK" }],
  });
  const text = response.content.find((b) => b.type === "text");
  console.log("Model replied:", text?.type === "text" ? text.text : response.content);
}

main().catch((e) => {
  console.error("FAILED:", e);
  process.exit(1);
});
