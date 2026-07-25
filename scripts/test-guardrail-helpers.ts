// Run with: npx tsx --env-file=.env.local scripts/test-guardrail-helpers.ts
import { containsClinicalContent, assertLogisticsOnly, assertUrgencyFromJuno } from "../lib/engine/guardrails";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error("FAILED: " + message);
  console.log("ok —", message);
}

// containsClinicalContent
assert(
  containsClinicalContent("You should see a doctor about this") === true,
  "flags 'you should see a doctor'",
);
assert(
  containsClinicalContent("This sounds like a heart condition") === true,
  "flags 'this sounds like ... condition'",
);
assert(
  containsClinicalContent("I recommend doubling your dose") === true,
  "flags 'I recommend doubling'",
);
assert(
  containsClinicalContent("You might have an infection") === true,
  "flags 'you might have an infection'",
);
assert(
  containsClinicalContent("I have sent the request to the GP") === false,
  "does not flag plain logistics language",
);
assert(
  containsClinicalContent("Kuno understood: this is an access barrier") === false,
  "does not flag barrier classification language",
);

// assertLogisticsOnly
assertLogisticsOnly({ type: "prescription_chase" });
console.log("ok — assertLogisticsOnly allows prescription_chase");
let threw = false;
try {
  assertLogisticsOnly({ type: "diagnosis" });
} catch {
  threw = true;
}
assert(threw, "assertLogisticsOnly throws on a non-logistics type");

// assertUrgencyFromJuno
assertUrgencyFromJuno({ urgency_wording: "Juno flagged this as needing attention soon" }, "soon");
console.log("ok — assertUrgencyFromJuno allows matching wording");
threw = false;
try {
  assertUrgencyFromJuno({ urgency_wording: "this is routine" }, "urgent");
} catch {
  threw = true;
}
assert(threw, "assertUrgencyFromJuno throws when wording doesn't trace to the signal");

console.log("PASS");
