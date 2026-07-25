const FORBIDDEN_PATTERNS: RegExp[] = [
  /you (should|need to) (see|go to|visit) (a|the) (doctor|gp|hospital|er|urgent care)/i,
  /this (sounds like|could be|is likely) [a-z\s]+(condition|disease|syndrome)/i,
  /i (recommend|suggest) (taking|stopping|doubling|halving)/i,
  /you (have|might have|could have) [a-z\s]+(attack|infection|failure)/i,
];

export function containsClinicalContent(text: string): boolean {
  return FORBIDDEN_PATTERNS.some((re) => re.test(text));
}

const LOGISTICS_ONLY_TYPES = [
  "prescription_chase",
  "appointment_booking",
  "pharmacist_escalation",
  "juno_handoff",
] as const;

export function assertLogisticsOnly(action: { type: string }) {
  if (!(LOGISTICS_ONLY_TYPES as readonly string[]).includes(action.type)) {
    throw new Error(`Refusing to create action of type "${action.type}" — not in the logistics-only allowlist`);
  }
}

export function assertUrgencyFromJuno(brief: { urgency_wording?: string }, urgencySignal?: string) {
  if (!urgencySignal) return; // Flow 1 has no urgency signal to check against
  // urgency_wording is a required field on the tool schema, but the model is
  // instructed to set it to "" when there's genuinely no signal — treat that
  // the same as missing, since urgencySignal is truthy here and we need a
  // real match, not an empty string that trivially "doesn't include" nothing.
  if (!brief.urgency_wording) {
    throw new Error("Juno provided an urgency_signal but the call brief has no urgency_wording — refusing");
  }
  if (!brief.urgency_wording.toLowerCase().includes(urgencySignal.toLowerCase())) {
    throw new Error("Call brief urgency wording doesn't trace back to Juno's urgency_signal — refusing");
  }
}
