"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Plays Kuno's replies through ElevenLabs TTS (via /api/tts) — the
 * multilingual counterpart to useReadAloud's browser SpeechSynthesis, which
 * only reads English aloud. Used by "Talk with Kuno" voice mode for a
 * hands-free speak → listen loop.
 */
export function useElevenLabsSpeech() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string) =>
      new Promise<void>((resolve) => {
        stop();
        setError(null);

        fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        })
          .then((res) => {
            if (!res.ok) throw new Error(`TTS request failed (${res.status})`);
            return res.blob();
          })
          .then((blob) => {
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audioRef.current = audio;

            const finish = () => {
              setIsSpeaking(false);
              URL.revokeObjectURL(url);
              resolve();
            };
            audio.onended = finish;
            audio.onerror = () => {
              setError("Couldn't play Kuno's voice reply.");
              finish();
            };

            setIsSpeaking(true);
            audio.play().catch(() => {
              // Autoplay was blocked — happens if voice mode loads without a
              // prior tap/click to unlock audio. The mic button doubles as
              // the unlock gesture; the transcript text is still visible.
              setError("Tap the mic to enable Kuno's voice.");
              finish();
            });
          })
          .catch(() => {
            setError("Couldn't reach Kuno's voice.");
            setIsSpeaking(false);
            resolve();
          });
      }),
    [stop],
  );

  // Navigating away (e.g. the back-to-dashboard button) mid-reply shouldn't
  // leave Kuno's audio playing over the next screen.
  useEffect(() => stop, [stop]);

  return { speak, stop, isSpeaking, error };
}
