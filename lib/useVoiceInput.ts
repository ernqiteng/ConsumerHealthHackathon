"use client";

import { useEffect, useRef, useState } from "react";

// BCP-47 locale tags the Web Speech API expects — matches lib/languages.ts's
// CHECKIN_LANGUAGES codes.
const RECOGNITION_LOCALE: Record<string, string> = {
  en: "en-US",
  zh: "zh-CN",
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
 * Speech-to-text for "Talk with Kuno" mode — tap to start listening, speak
 * (pauses to think are fine, the mic stays open through them), tap again to
 * finish; the accumulated text is then handed to `onResult`. Interim
 * (in-progress) text is exposed separately so the UI can show live captions
 * while listening, same spirit as useReadAloud's word-by-word highlight.
 */
export function useVoiceInput(language: string) {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [interimText, setInterimText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  // Mirrors interimText for onend's closure — state updates from onresult
  // aren't visible there since it's the same handler instance for the
  // whole turn, not re-created on each render.
  const interimTextRef = useRef("");

  useEffect(() => {
    setIsSupported(getSpeechRecognitionCtor() !== null);
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  // Final transcript chunks accumulated across the whole turn — with
  // `continuous`, onresult fires repeatedly as the patient keeps talking
  // through pauses, so this has to survive multiple events rather than
  // reading off a single one.
  const finalTextRef = useRef("");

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
    finalTextRef.current = "";

    const recognition = new Recognition();
    recognition.lang = RECOGNITION_LOCALE[language] ?? "en-US";
    recognition.interimResults = true;
    // `continuous = false` made Chrome auto-stop (and fire a "final" result)
    // after its own brief silence heuristic — a patient pausing mid-sentence
    // to think got cut off and their partial sentence was sent as if it were
    // the whole reply. `continuous = true` keeps the mic open through pauses;
    // the turn only ends, and onResult only fires, when the patient
    // explicitly taps the mic again (see stop() above / handleMicToggle).
    recognition.continuous = true;

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) finalTextRef.current += result[0].transcript;
        else interim += result[0].transcript;
      }
      interimTextRef.current = interim;
      setInterimText(interim);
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
      // Falls back to whatever's still sitting in interimText — the last
      // words spoken before stop(), which the recognizer hadn't marked
      // "final" yet — so tapping stop right after finishing a sentence
      // doesn't drop it.
      const heard = (finalTextRef.current + interimTextRef.current).trim();
      interimTextRef.current = "";
      setInterimText("");
      if (heard) onResult(heard);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  return { isListening, isSupported, interimText, error, start, stop };
}
