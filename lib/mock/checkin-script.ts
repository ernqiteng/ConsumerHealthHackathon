// Hand-written playback script for screen 2 (check-in chat), sourced verbatim
// from calls.md. Used only behind NEXT_PUBLIC_MOCK_SCREENS so the bubble UI
// can be built and checked against the real script without hitting Claude.
// See p2&3.md Phase 0 — deleted once Phase 3/6 wire the live path back in.

export type MockCheckinTurn = {
  speaker: "kuno" | "patient";
  text: string;
  caption?: string;
};

// Default demo language — Chinese (calls.md's "User" script).
export const MOCK_CHECKIN_ZH: MockCheckinTurn[] = [
  {
    speaker: "kuno",
    text: "你为什么这两天没有吃药呢?",
    caption: "Why did you miss your dose the last two days?",
  },
  {
    speaker: "patient",
    text: "我试着在网上订购,但网站说我需要先做一次“用药复查”。它没说清楚该怎么处理,而且我今天真的没有精力打电话给诊所。",
    caption:
      "I tried to order it online, but it said I need a “medication review.” It didn't say how to sort it, and I don't have the energy to call them today.",
  },
  {
    speaker: "kuno",
    text: "我明白——这真的不是你的错。很多人都会遇到这种情况,诊所常常没有说清楚接下来该怎么办。",
    caption:
      "I understand — that's really not on you. This happens to a lot of people, and practices often don't explain how to move it forward.",
  },
  {
    speaker: "kuno",
    text: "你希望我现在替你打电话给诊所,办好之后马上告诉你吗?",
    caption:
      "Would you like me to call them for you now, and let you know as soon as it's sorted?",
  },
  {
    speaker: "patient",
    text: "好的,麻烦你了。",
    caption: "Please, go ahead.",
  },
  {
    speaker: "kuno",
    text: "好的——我现在就打电话。",
    caption: "Okay — calling them now.",
  },
];

// English-only fallback for when the patient's selected language is English —
// no caption needed since there's nothing to translate.
export const MOCK_CHECKIN_EN: MockCheckinTurn[] = [
  { speaker: "kuno", text: "Why did you miss your dose the last two days?" },
  {
    speaker: "patient",
    text:
      "I tried to order it online, but it said I need a “medication review.” It didn't say how to sort it, and I don't have the energy to call them today.",
  },
  {
    speaker: "kuno",
    text:
      "I understand — that's really not on you. This happens to a lot of people, and practices often don't explain how to move it forward.",
  },
  {
    speaker: "kuno",
    text: "Would you like me to call them for you now, and let you know as soon as it's sorted?",
  },
  { speaker: "patient", text: "Please, go ahead." },
  { speaker: "kuno", text: "Okay — calling them now." },
];

export function mockCheckinScript(language: string): MockCheckinTurn[] {
  return language === "en" ? MOCK_CHECKIN_EN : MOCK_CHECKIN_ZH;
}
