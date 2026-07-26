"use client";

import { useEffect, useRef, useState } from "react";

// BCP-47 locale tags the Web Speech API expects — matches lib/languages.ts's
// CHECKIN_LANGUAGES codes. Yoruba's browser STT support is unconfirmed (the
// same gap as ElevenLabs' TTS) — rather than assuming either way, the hook
// just surfaces whatever the browser itself reports via onerror.
const RECOGNITION_LOCALE: Record<string, string> = {
  en: "en-US",
  zh: "zh-CN",
  yo: "yo-NG",
};

function getSpeechRecognitionCtor(): (new () => SpeechRecognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as typeof window & {
    SpeechRecognition?: new () => SpeechRecognition;
    webkitSpeechRecognition?: new () => SpeechRecognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Speech-to-text for "Talk with Kuno" mode — tap to start listening, speak,
 * the recognized final text is handed to `onResult`. Interim (in-progress)
 * text is exposed separately so the UI can show live captions while
 * listening, same spirit as useReadAloud's word-by-word highlight.
 */
export function useVoiceInput(language: string) {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [interimText, setInterimText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    setIsSupported(getSpeechRecognitionCtor() !== null);
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const stop = () => {
    recognitionRef.current?.stop();
  };

  const start = (onResult: (text: string) => void) => {
    const Recognition = getSpeechRecognitionCtor();
    if (!Recognition) {
      setIsSupported(false);
      return;
    }

    setError(null);
    setInterimText("");

    const recognition = new Recognition();
    recognition.lang = RECOGNITION_LOCALE[language] ?? "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      let finalText = "";
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else interim += result[0].transcript;
      }
      if (finalText.trim()) {
        setInterimText("");
        onResult(finalText.trim());
      } else {
        setInterimText(interim);
      }
    };
    recognition.onerror = (event) => {
      setError(
        event.error === "language-not-supported"
          ? "Voice input isn't available for this language in your browser."
          : event.error === "not-allowed"
            ? "Microphone access was denied."
            : "Voice input couldn't start.",
      );
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  return { isListening, isSupported, interimText, error, start, stop };
}
