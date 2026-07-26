// Hand-written playback script for screen 3 (call log), sourced verbatim from
// calls.md's "Receptionist" section. Used only behind NEXT_PUBLIC_MOCK_SCREENS.
// See p2&3.md Phase 0 — deleted once Phase 6 wires the live transcript back in.

export type MockCallTurn = {
  speaker: "kuno" | "receptionist";
  text: string;
  // Marks the pacing-negotiation turn so screen 3 can badge it inline back to
  // the protected-rest-day concept (p2&3.md Phase 4).
  pacingHighlight?: boolean;
};

export const MOCK_CALL_SCRIPT: MockCallTurn[] = [
  {
    speaker: "kuno",
    text: "Hi, I'm calling on behalf of one of your patients — her repeat prescription is being blocked and needs a medication review booked. Could you help with that?",
  },
  {
    speaker: "receptionist",
    text: "Of course, I can help with that. Can I take the patient's full name and date of birth first?",
  },
  {
    speaker: "kuno",
    text: "Yes — Amara Chen, date of birth 14th of March, 1994.",
  },
  {
    speaker: "receptionist",
    text: "Thank you. And which medication is this in relation to?",
  },
  {
    speaker: "kuno",
    text: "Hydroxychloroquine — it's for her lupus, and it's a long-term repeat.",
  },
  {
    speaker: "receptionist",
    text: "Got it — so that's Amara Chen, hydroxychloroquine, flagged for a medication review before the repeat can be reissued. Let me see what we've got... I've got Wednesday at 11am, would that work?",
  },
  {
    speaker: "kuno",
    text: "Actually, Wednesday's a protected rest day on her end — she's managing a flare and needs that day clear. Do you have anything Thursday instead?",
    pacingHighlight: true,
  },
  {
    speaker: "receptionist",
    text: "Let me check... yes, Thursday 2:15pm is free.",
  },
  {
    speaker: "kuno",
    text: "That works well, thank you — I'll confirm that with her now.",
  },
];
