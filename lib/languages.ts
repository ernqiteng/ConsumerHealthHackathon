export const CHECKIN_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "yo", label: "Yorùbá" },
  { code: "zh", label: "中文" },
] as const;

export type CheckinLanguageCode = (typeof CHECKIN_LANGUAGES)[number]["code"];

export function languageLabel(code: string): string | null {
  return CHECKIN_LANGUAGES.find((l) => l.code === code)?.label ?? null;
}

// Kuno's opener is seeded (not generated) for an instant notice→chat
// transition — see AttentionCard. Translated per language so the very first
// line the patient sees isn't stuck in English while everything after it
// streams in their chosen language.
const CHECKIN_OPENERS: Record<string, string> = {
  en: "I noticed a few missed evening doses recently — no judgment. What got in the way?",
  yo: "Mo ṣàkíyèsí pé o ti ṣáìmu oògùn àṣálẹ́ rẹ ní àwọn ọjọ́ tó ṣẹ̀ṣẹ̀ kọjá — kò sí ẹ̀bi kankan. Kí ni ó ṣẹlẹ̀?",
  zh: "我注意到你最近有几次晚上忘记吃药——没有责怪的意思。发生了什么呢?",
};

export function checkinOpener(code: string): string {
  return CHECKIN_OPENERS[code] ?? CHECKIN_OPENERS.en;
}

// Quick-reply phrases are things the PATIENT says, not Kuno — translated so
// the whole visible exchange reads coherently in one language, not just
// Kuno's half of it. The free-text input placeholder/send label are UI
// chrome around that same conversation, translated for the same reason.
type CheckinUiStrings = {
  quickReplies: [string, string, string];
  inputPlaceholder: string;
  send: string;
};

const CHECKIN_UI: Record<string, CheckinUiStrings> = {
  en: {
    quickReplies: [
      "I couldn't get my prescription",
      "My routine was disrupted",
      "I'm feeling overwhelmed",
    ],
    inputPlaceholder: "Or type what happened…",
    send: "Send",
  },
  yo: {
    quickReplies: [
      "N kò rí oògùn mi gbà",
      "Ìlànà ojoojúmọ́ mi ti dàrú",
      "Ara mi ò yá rárá",
    ],
    inputPlaceholder: "Tàbí ẹ kọ ohun tó ṣẹlẹ̀…",
    send: "Fi ránṣẹ́",
  },
  zh: {
    quickReplies: ["我没能拿到处方", "我的日常安排被打乱了", "我感到很不知所措"],
    inputPlaceholder: "或输入发生了什么…",
    send: "发送",
  },
};

export function checkinUiStrings(code: string): CheckinUiStrings {
  return CHECKIN_UI[code] ?? CHECKIN_UI.en;
}
