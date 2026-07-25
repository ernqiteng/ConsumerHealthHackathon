// Run with:
//   1. npx next dev   (in one terminal — NOT --env-file, see Step 16 notes)
//   2. npx tsx --env-file=.env.local scripts/test-webhook-signature.ts   (in another)
//
// Tests signature verification specifically, now that ELEVENLABS_WEBHOOK_SECRET
// is set. Confirms: valid signature -> passes through to business logic,
// missing signature -> 401, wrong signature -> 401, tampered body -> 401.
import { createHmac } from "crypto";

const BASE_URL = "http://localhost:3000";
if (!process.env.ELEVENLABS_WEBHOOK_SECRET) {
  throw new Error("ELEVENLABS_WEBHOOK_SECRET not set — run with --env-file=.env.local");
}
const SECRET: string = process.env.ELEVENLABS_WEBHOOK_SECRET;

let failures = 0;
const fail = (msg: string) => {
  console.error("FAILED:", msg);
  failures++;
};
const ok = (msg: string) => console.log("  PASS —", msg);

function sign(body: string, secret: string, timestamp = Math.floor(Date.now() / 1000).toString()) {
  const hash = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v0=${hash}`;
}

async function main() {
  const body = JSON.stringify({ conversation_id: "conv_does_not_exist" });

  console.log("--- Case 1: no signature header -> 401 ---");
  const r1 = await fetch(`${BASE_URL}/api/elevenlabs/webhook`, { method: "POST", body });
  console.log("  status:", r1.status);
  if (r1.status !== 401) fail(`expected 401, got ${r1.status}`);
  else ok("401 with no signature header");

  console.log("\n--- Case 2: wrong secret -> 401 ---");
  const r2 = await fetch(`${BASE_URL}/api/elevenlabs/webhook`, {
    method: "POST",
    headers: { "elevenlabs-signature": sign(body, "wrong-secret") },
    body,
  });
  console.log("  status:", r2.status);
  if (r2.status !== 401) fail(`expected 401, got ${r2.status}`);
  else ok("401 with wrong secret");

  console.log("\n--- Case 3: tampered body -> 401 ---");
  const validSig = sign(body, SECRET);
  const r3 = await fetch(`${BASE_URL}/api/elevenlabs/webhook`, {
    method: "POST",
    headers: { "elevenlabs-signature": validSig },
    body: JSON.stringify({ conversation_id: "conv_tampered_after_signing" }),
  });
  console.log("  status:", r3.status);
  if (r3.status !== 401) fail(`expected 401, got ${r3.status}`);
  else ok("401 on tampered body (signature no longer matches)");

  console.log("\n--- Case 4: valid signature -> passes verification, reaches business logic (404, unknown conversation) ---");
  const r4 = await fetch(`${BASE_URL}/api/elevenlabs/webhook`, {
    method: "POST",
    headers: { "elevenlabs-signature": sign(body, SECRET) },
    body,
  });
  console.log("  status:", r4.status, await r4.text());
  if (r4.status !== 404) fail(`expected 404 (valid sig, unknown conversation_id), got ${r4.status}`);
  else ok("valid signature passes verification and reaches the real 404 business-logic path");

  console.log("\n--- Case 5: multiple v0 values, one valid -> passes ---");
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const validHash = createHmac("sha256", SECRET).update(`${timestamp}.${body}`).digest("hex");
  const multiSigHeader = `t=${timestamp},v0=deadbeef,v0=${validHash}`;
  const r5 = await fetch(`${BASE_URL}/api/elevenlabs/webhook`, {
    method: "POST",
    headers: { "elevenlabs-signature": multiSigHeader },
    body,
  });
  console.log("  status:", r5.status);
  if (r5.status !== 404) fail(`expected 404 (second v0 valid), got ${r5.status}`);
  else ok("accepts header with multiple v0 values when one matches");

  if (failures > 0) throw new Error(`${failures} check(s) failed — see FAILED lines above`);
  console.log("\nALL PASS");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
