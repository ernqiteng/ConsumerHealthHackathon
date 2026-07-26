"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type SubmitEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import Image from "next/image";
import { HeartHandshake, Mic, MicOff } from "lucide-react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isTextUIPart, isToolUIPart, getToolName, type UIMessage } from "ai";
import ReadAloudText from "@/components/ReadAloudText";
import TranscriptBubble from "@/components/TranscriptBubble";
import { checkinOpener, checkinUiStrings } from "@/lib/languages";
import { mockCheckinScript } from "@/lib/mock/checkin-script";
import { useVoiceInput } from "@/lib/useVoiceInput";

// Gate for the screens-2/3 mock playback path — see p2&3.md Phase 0. Never
// set to "1" in committed env files; local-only, for building/testing the UI
// without spending Claude/ElevenLabs calls.
const MOCK_MODE = process.env.NEXT_PUBLIC_MOCK_SCREENS === "1";

type PatientContext = {
  patientId: string;
  providerId: string;
  providerName: string;
  medication: string | null;
};

type CheckInState = "chat" | "access" | "handoff";

function CheckinPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const language = searchParams.get("lang") ?? "zh";
  // "Talk with Kuno" (voice) vs "Chat with Kuno" (typed) — same component,
  // same conversation, only the input method differs, per the UI brief.
  const voiceMode = searchParams.get("mode") === "voice";

  const [patient, setPatient] = useState<PatientContext | null>(null);
  const [state, setState] = useState<CheckInState>("chat");
  const [inputValue, setInputValue] = useState("");
  const [callError, setCallError] = useState<string | null>(null);
  const [placingCall, setPlacingCall] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/patient")
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((data) => {
        if (!cancelled) {
          setPatient({
            patientId: data.patientId,
            providerId: data.providerId,
            providerName: data.providerName,
            medication: data.medication ?? null,
          });
        }
      })
      .catch(() => {
        // Leave patient null — the call button stays disabled.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const medicationLabel = patient?.medication ?? "your prescription";
  const ui = checkinUiStrings(language);
  // The read-aloud voice picker prefers English system voices — reading
  // Yoruba/Chinese chat text through it would mangle the words, so the
  // Listen button only appears on chat bubbles in English mode.
  const readAloudChat = language === "en";

  const patientIdRef = useRef<string | null>(null);
  patientIdRef.current = patient?.patientId ?? null;
  const languageRef = useRef(language);
  languageRef.current = language;

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/checkin",
        body: () => ({ patientId: patientIdRef.current, language: languageRef.current }),
      }),
    [],
  );

  // Kuno's opener is seeded (not generated) so the page loads instantly;
  // everything after it is a real streamed Claude exchange.
  const seededMessages: UIMessage[] = [
    {
      id: "kuno-opener",
      role: "assistant",
      parts: [{ type: "text", text: checkinOpener(language) }],
    },
  ];

  const { messages, sendMessage, status } = useChat<UIMessage>({
    transport,
    messages: seededMessages,
  });

  // Mock playback (Phase 0/p2&3.md) — reveals calls.md's check-in script one
  // turn at a time instead of driving useChat, so no Claude call happens.
  const mockScript = useMemo(() => mockCheckinScript(language), [language]);
  const [mockTurnIndex, setMockTurnIndex] = useState(0);

  useEffect(() => {
    if (!MOCK_MODE || state !== "chat") return;
    if (mockTurnIndex >= mockScript.length) {
      const timeout = window.setTimeout(() => setState("access"), 900);
      return () => window.clearTimeout(timeout);
    }
    const timeout = window.setTimeout(() => setMockTurnIndex((i) => i + 1), 1000);
    return () => window.clearTimeout(timeout);
  }, [state, mockTurnIndex, mockScript.length]);

  // Transition out of the chat when the engine's tools fire: classify_barrier
  // with an access barrier → offer the call; handoff_to_juno → step back.
  useEffect(() => {
    for (const message of messages) {
      if (message.role !== "assistant") continue;
      for (const part of message.parts) {
        if (!isToolUIPart(part) || part.state !== "output-available") continue;
        const toolName = getToolName(part);
        if (toolName === "handoff_to_juno") {
          setState("handoff");
          return;
        }
        if (toolName === "classify_barrier") {
          const barrier = (part.output as { barrier?: string } | undefined)?.barrier;
          if (barrier === "access") {
            setState("access");
            return;
          }
        }
      }
    }
  }, [messages]);

  const placeCall = async () => {
    // MOCK_MODE must never reach a real endpoint — this is what places an
    // actual outbound ElevenLabs/Twilio call.
    if (MOCK_MODE) {
      router.push(`/call/mock-action-id?provider=${encodeURIComponent(patient?.providerName ?? "Riverside GP Practice")}&medication=${encodeURIComponent(medicationLabel)}`);
      return;
    }
    if (!patient?.patientId || !patient?.providerId) return;
    setPlacingCall(true);
    setCallError(null);
    try {
      const res = await fetch("/api/act", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.patientId,
          providerId: patient.providerId,
          type: "prescription_chase",
          medication: patient.medication,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      const { actionId } = await res.json();
      router.push(
        `/call/${actionId}?provider=${encodeURIComponent(patient.providerName)}&medication=${encodeURIComponent(medicationLabel)}`,
      );
    } catch (err) {
      setCallError(err instanceof Error ? err.message : "Something went wrong placing the call.");
      setPlacingCall(false);
    }
  };

  const chatBusy = status === "submitted" || status === "streaming";

  const handleFreeTextSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!inputValue.trim() || chatBusy) return;
    sendMessage({ text: inputValue.trim() });
    setInputValue("");
  };

  // Voice input (Talk with Kuno) — called unconditionally, above the
  // state === "handoff"/"access" early returns below (Rules of Hooks).
  const voiceInput = useVoiceInput(language);
  const handleMicToggle = () => {
    if (voiceInput.isListening) {
      voiceInput.stop();
      return;
    }
    if (MOCK_MODE || chatBusy) return;
    voiceInput.start((text) => sendMessage({ text }));
  };

  if (state === "handoff") {
    return (
      <main className="min-h-screen bg-lavender-soft px-5 py-8 sm:px-10">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-start gap-3">
            <HeartHandshake className="mt-1 text-lavender-strong" />
            <div>
              <p className="text-sm font-semibold text-lavender-strong">Kuno has stepped back</p>
              <h2 className="mt-1 text-2xl font-bold text-lavender-ink">
                Juno&apos;s support tools are better placed to help here.
              </h2>
              <ReadAloudText
                text="Kuno has not made a call or taken any action. Juno can support you with this moment."
                leadIn="Kuno has stepped back. Juno's support tools are better placed to help here."
                className="mt-3 max-w-2xl leading-7 text-lavender-ink/80"
                buttonClassName="bg-card text-lavender-strong hover:bg-lavender-soft"
              />
              <Link
                href="/"
                className="mt-5 inline-block rounded-full bg-card px-6 py-3 font-semibold text-lavender-strong shadow-sm transition hover:bg-lavender-soft"
              >
                Back to dashboard
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (state === "access") {
    return (
      <main className="min-h-screen bg-green-soft px-5 py-8 sm:px-10">
        <div className="mx-auto max-w-2xl">
          <p className="text-sm font-semibold text-green-ink">Kuno understood</p>
          <h2 className="mt-1 text-2xl font-bold text-green-ink">
            Access barrier — the repeat prescription needs re-authorising.
          </h2>
          <ReadAloudText
            text={`Kuno can call ${patient?.providerName ?? "the GP practice"} and ask them to process the repeat authorisation for ${medicationLabel}.`}
            leadIn="Kuno understood. Access barrier — the repeat prescription needs re-authorising."
            className="mt-3 max-w-2xl leading-7 text-green-ink/80"
            buttonClassName="bg-card text-green-strong hover:bg-green-soft"
          />
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={placeCall}
              disabled={(!MOCK_MODE && (!patient?.patientId || !patient?.providerId)) || placingCall}
              className="rounded-full bg-green-strong px-6 py-3 font-semibold text-white transition hover:bg-green-strong-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {placingCall ? "Placing call…" : "Yes, make the call"}
            </button>
            <Link
              href="/"
              className="rounded-full bg-card px-6 py-3 font-semibold text-green-ink shadow-sm transition hover:bg-green-soft"
            >
              Back to dashboard
            </Link>
          </div>
          {callError && <p className="mt-3 text-sm font-semibold text-rose-strong">{callError}</p>}
        </div>
      </main>
    );
  }

  // state === "chat"
  const showQuickReplies = !MOCK_MODE && messages.length === 1 && !chatBusy;
  const mockTurns = MOCK_MODE ? mockScript.slice(0, mockTurnIndex) : [];

  // Normalizes mock and live messages into one shape so both render through
  // the same side-by-side bubble mechanic (docs/ui-brief-v2.md's "signature
  // element") — Kuno always left, the other party always right. No English
  // caption: the UI stays purely in the patient's chosen language.
  const displayTurns: { key: string; isKuno: boolean; text: string }[] = MOCK_MODE
    ? mockTurns.map((turn, index) => ({
        key: `mock-${index}`,
        isKuno: turn.speaker === "kuno",
        text: turn.text,
      }))
    : messages
        .map((message) => ({
          key: message.id,
          isKuno: message.role !== "user",
          text: message.parts
            .filter(isTextUIPart)
            .map((part) => part.text)
            .join(""),
        }))
        .filter((turn) => turn.text.trim().length > 0);

  return (
    <main className="min-h-screen bg-kuno-surface px-5 py-8 sm:px-10">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center gap-2">
          <Image
            src="/mascot.jpg"
            alt=""
            aria-hidden
            width={28}
            height={28}
            className="h-7 w-7 rounded-full object-cover shadow-sm"
          />
          <p className="flex items-center gap-2 text-sm font-semibold text-kuno-accent-deep">
            Kuno check-in
            {MOCK_MODE && (
              <span className="rounded-full bg-kuno-accent/10 px-2 py-0.5 text-xs font-semibold text-kuno-accent-deep">
                mock
              </span>
            )}
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          {displayTurns.map((turn) => (
            <TranscriptBubble key={turn.key} side={turn.isKuno ? "left" : "right"}>
              {turn.isKuno && readAloudChat ? (
                <ReadAloudText
                  text={turn.text}
                  className="leading-7 text-ink"
                  buttonClassName="bg-kuno-accent/10 text-kuno-accent-deep hover:bg-kuno-accent/20"
                />
              ) : (
                <p>{turn.text}</p>
              )}
            </TranscriptBubble>
          ))}

          {!MOCK_MODE && status === "submitted" && (
            <div className="flex justify-start">
              <div className="w-fit rounded-2xl bg-card p-4 shadow-sm">
                <div className="flex gap-1 py-1">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      className="h-2 w-2 rounded-full bg-ink-subtle"
                      animate={{ y: [0, -4, 0] }}
                      transition={{
                        duration: 0.8,
                        repeat: Infinity,
                        delay: dot * 0.15,
                        ease: "easeInOut",
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {showQuickReplies && (
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              onClick={() => sendMessage({ text: ui.quickReplies[0] })}
              className="rounded-full bg-card px-4 py-3 text-left text-sm font-semibold text-kuno-accent-deep shadow-sm transition hover:bg-kuno-accent/10"
            >
              {ui.quickReplies[0]}
            </button>
            <button
              onClick={() => sendMessage({ text: ui.quickReplies[1] })}
              className="rounded-full bg-card px-4 py-3 text-left text-sm font-semibold text-kuno-accent-deep shadow-sm transition hover:bg-kuno-accent/10"
            >
              {ui.quickReplies[1]}
            </button>
            <button
              onClick={() => sendMessage({ text: ui.quickReplies[2] })}
              className="rounded-full bg-card px-4 py-3 text-left text-sm font-semibold text-lavender-strong shadow-sm transition hover:bg-lavender-soft"
            >
              {ui.quickReplies[2]}
            </button>
          </div>
        )}

        {voiceMode && !MOCK_MODE && (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl bg-card p-4 shadow-sm">
            {voiceInput.isSupported ? (
              <>
                <button
                  type="button"
                  onClick={handleMicToggle}
                  disabled={chatBusy}
                  aria-pressed={voiceInput.isListening}
                  aria-label={voiceInput.isListening ? "Stop listening" : "Start speaking"}
                  className={`flex h-14 w-14 items-center justify-center rounded-full text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    voiceInput.isListening
                      ? "animate-pulse bg-rose-strong hover:bg-rose-strong-hover"
                      : "bg-kuno-accent hover:bg-kuno-accent-deep"
                  }`}
                >
                  {voiceInput.isListening ? <MicOff size={22} /> : <Mic size={22} />}
                </button>
                <p className="text-sm font-semibold text-kuno-accent-deep">
                  {voiceInput.isListening ? "Listening…" : "Tap to speak"}
                </p>
                {voiceInput.interimText && (
                  <p className="text-sm italic text-ink-subtle">{voiceInput.interimText}</p>
                )}
                {voiceInput.error && (
                  <p className="text-sm font-semibold text-rose-strong">{voiceInput.error}</p>
                )}
              </>
            ) : (
              <p className="text-sm text-ink-subtle">
                Voice input isn&apos;t supported in this browser — use the text box below.
              </p>
            )}
          </div>
        )}

        {!MOCK_MODE && (
          <form onSubmit={handleFreeTextSubmit} className="mt-4 flex gap-2">
            <input
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              placeholder={ui.inputPlaceholder}
              className="min-w-0 flex-1 rounded-full bg-card px-4 py-3 text-sm text-ink shadow-sm placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-kuno-accent"
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || chatBusy}
              className="rounded-full bg-kuno-accent px-5 py-3 text-sm font-semibold text-white transition hover:bg-kuno-accent-deep disabled:opacity-40"
            >
              {ui.send}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CheckinPage />
    </Suspense>
  );
}
