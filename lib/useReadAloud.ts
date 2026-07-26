"use client";

import { useEffect, useRef, useState } from "react";

const PREFERRED_VOICE_KEYWORDS = ["natural", "online", "premium", "enhanced", "google"];

function getVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    const existing = window.speechSynthesis.getVoices();
    if (existing.length > 0) {
      resolve(existing);
      return;
    }

    const handleVoicesChanged = () => {
      window.speechSynthesis.removeEventListener("voiceschanged", handleVoicesChanged);
      window.clearTimeout(fallbackTimer);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener("voiceschanged", handleVoicesChanged);

    // Some browsers never fire voiceschanged (or already missed it) — don't hang forever.
    const fallbackTimer = window.setTimeout(() => {
      window.speechSynthesis.removeEventListener("voiceschanged", handleVoicesChanged);
      resolve(window.speechSynthesis.getVoices());
    }, 300);
  });
}

function pickBestVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const englishVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith("en"));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  const preferred = pool.find((voice) =>
    PREFERRED_VOICE_KEYWORDS.some((keyword) => voice.name.toLowerCase().includes(keyword))
  );
  if (preferred) return preferred;

  const nonDefaultLocal = pool.find((voice) => voice.localService && !voice.default);
  if (nonDefaultLocal) return nonDefaultLocal;

  return pool[0];
}

function wordStartIndexes(text: string): number[] {
  let offset = 0;
  return text.split(" ").map((word) => {
    const start = offset;
    offset += word.length + 1;
    return start;
  });
}

/**
 * Speaks `leadIn` (if given) followed by `body` as one utterance, but only
 * tracks activeWordIndex within `body` — so a heading can be read aloud for
 * full context without being part of the word-by-word highlight.
 */
export function useReadAloud(body: string, leadIn?: string) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [activeWordIndex, setActiveWordIndex] = useState<number | null>(null);
  const wordStartsRef = useRef<number[]>([]);
  const leadInOffsetRef = useRef(0);

  useEffect(() => {
    setIsSupported("speechSynthesis" in window);
    return () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    leadInOffsetRef.current = leadIn ? leadIn.length + 1 : 0;
    wordStartsRef.current = wordStartIndexes(body);
  }, [body, leadIn]);

  const stop = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setActiveWordIndex(null);
  };

  const toggle = async () => {
    if (isSpeaking) {
      stop();
      return;
    }

    window.speechSynthesis.cancel();
    const fullText = leadIn ? `${leadIn} ${body}` : body;
    const utterance = new SpeechSynthesisUtterance(fullText);
    const voice = pickBestVoice(await getVoices());
    if (voice) utterance.voice = voice;
    utterance.rate = 0.95;

    utterance.onboundary = (event) => {
      const offset = leadInOffsetRef.current;
      if (event.charIndex < offset) {
        setActiveWordIndex(null);
        return;
      }

      const starts = wordStartsRef.current;
      let index = 0;
      for (let i = 0; i < starts.length; i++) {
        if (offset + starts[i] <= event.charIndex) index = i;
        else break;
      }
      setActiveWordIndex(index);
    };
    utterance.onend = () => {
      setIsSpeaking(false);
      setActiveWordIndex(null);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setActiveWordIndex(null);
    };

    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
  };

  return { isSpeaking, isSupported, activeWordIndex, toggle, stop };
}
