"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type SubmitEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import Image from "next/image";
import { ArrowLeft, HeartHandshake, Mic, MicOff } from "lucide-react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isTextUIPart, isToolUIPart, getToolName, type UIMessage } from "ai";
import ReadAloudText from "@/components/ReadAloudText";
import TranscriptBubble from "@/components/TranscriptBubble";
import { CHECKIN_LANGUAGES, checkinOpener, checkinUiStrings } from "@/lib/languages";
import { useVoiceInput } from "@/lib/useVoiceInput";
import { useElevenLabsSpeech } from "@/lib/useElevenLabsSpeech";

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

  const { messages, sendMessage, status, setMessages } = useChat<UIMessage>({
    transport,
    messages: seededMessages,
  });

  // Re-translate the seeded opener when the patient switches language before
  // replying — once they've actually sent something, the conversation is
  // live and switching language only affects new turns from here on.
  useEffect(() => {
    setMessages((current) =>
      current.length === 1 && current[0].id === "kuno-opener"
        ? [
            {
              id: "kuno-opener",
              role: "assistant",
              parts: [{ type: "text", text: checkinOpener(language) }],
            },
          ]
        : current,
    );
  }, [language, setMessages]);

  // Transition out of the chat when the engine's tools fire: confirm_call
  // (only reached once the patient has actually agreed, in the chat, to
  // Kuno calling on their behalf — see checkin-prompt.ts) → offer the call;
  // handoff_to_juno → step back. classify_barrier alone no longer jumps
  // here — it fires on the patient's very first message, before Kuno's
  // ever asked for consent.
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
        if (toolName === "confirm_call") {
          setState("access");
          return;
        }
      }
    }
  }, [messages]);

  const placeCall = async () => {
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

  const handleLanguageChange = (event: { target: { value: string } }) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("lang", event.target.value);
    router.push(`/checkin?${params.toString()}`);
  };

  const chatBusy = status === "submitted" || status === "streaming";

  const handleFreeTextSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!inputValue.trim() || chatBusy) return;
    sendMessage({ text: inputValue.trim() });
    setInputValue("");
  };

  // Voice input/output (Talk with Kuno) — called unconditionally, above the
  // state === "handoff"/"access" early returns below (Rules of Hooks).
  const voiceInput = useVoiceInput(language);
  const kunoSpeech = useElevenLabsSpeech();
  const lastSpokenIdRef = useRef<string | null>(null);
  const lastKunoTextRef = useRef<string>("");

  const speakAndListen = (kunoMessage: { id: string; text: string }) => {
    const spokenKey = `${kunoMessage.id}:${kunoMessage.text}`;
    if (lastSpokenIdRef.current === spokenKey) return;
    lastSpokenIdRef.current = spokenKey;
    lastKunoTextRef.current = kunoMessage.text;
    kunoSpeech.speak(kunoMessage.text).then(() => {
      voiceInput.start((heard) => sendMessage({ text: heard }));
    });
  };

  const lastKunoMessage = () => {
    const lastKuno = [...messages].reverse().find((message) => message.role !== "user");
    if (!lastKuno) return null;
    const text = lastKuno.parts
      .filter(isTextUIPart)
      .map((part) => part.text)
      .join("");
    return text.trim() ? { id: lastKuno.id, text } : null;
  };

  const handleMicToggle = () => {
    if (voiceInput.isListening) {
      voiceInput.stop();
      return;
    }
    if (chatBusy || kunoSpeech.isSpeaking) return;
    if (kunoSpeech.error && lastKunoTextRef.current) {
      // A previous playback attempt failed — this tap is a fresh user
      // gesture, so replay Kuno's line before listening for the reply.
      kunoSpeech.speak(lastKunoTextRef.current).then(() => {
        voiceInput.start((text) => sendMessage({ text }));
      });
      return;
    }
    voiceInput.start((text) => sendMessage({ text }));
  };

  // Hands-free voice mode: speak each new Kuno reply (including the opener,
  // immediately on page load) with ElevenLabs, then once playback finishes,
  // automatically start listening for the patient's spoken reply — same as a
  // real phone call's turn-taking. Sequential, not simultaneous, so the mic
  // never picks up Kuno's own voice through the speakers.
  //
  // Firing this on mount with no click behind it means the very first
  // playback/mic request can get blocked by the browser's autoplay/gesture
  // policies — if that happens, kunoSpeech.error/voiceInput.error surface in
  // the UI and the mic button below still works as a manual retry.
  useEffect(() => {
    if (!voiceMode || state !== "chat" || chatBusy) return;
    const kunoMessage = lastKunoMessage();
    if (kunoMessage) speakAndListen(kunoMessage);
    // kunoSpeech/voiceInput/sendMessage are recreated every render (not
    // memoized) — the lastSpokenIdRef guard inside speakAndListen is what
    // actually prevents re-triggering, so they're deliberately left out of
    // the deps list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceMode, state, chatBusy, messages]);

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
              disabled={!patient?.patientId || !patient?.providerId || placingCall}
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
  const showQuickReplies = messages.length === 1 && !chatBusy;

  // Normalizes messages into the shape both sides of the side-by-side bubble
  // mechanic (docs/ui-brief-v2.md's "signature element") render through —
  // Kuno always left, the patient always right. No English caption: the UI
  // stays purely in the patient's chosen language.
  const displayTurns = messages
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
        <Link
          href="/"
          aria-label="Back to dashboard"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-kuno-accent-deep shadow-sm transition hover:bg-kuno-accent/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kuno-accent"
        >
          <ArrowLeft size={18} />
        </Link>

        <div className="mt-3 flex items-center gap-2">
          <Image
            src="/mascot.jpg"
            alt=""
            aria-hidden
            width={28}
            height={28}
            className="h-7 w-7 rounded-full object-cover shadow-sm"
          />
          <p className="flex items-center gap-2 text-sm font-semibold text-kuno-accent-deep">
            Kuno
          </p>
        </div>

        <select
          value={language}
          onChange={handleLanguageChange}
          aria-label="Language"
          className="mt-2 rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-kuno-accent-deep shadow-sm focus:outline-none focus:ring-2 focus:ring-kuno-accent"
        >
          {CHECKIN_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>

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

          {status === "submitted" && (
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

        {voiceMode && (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl bg-card p-4 shadow-sm">
            {voiceInput.isSupported ? (
              <>
                <button
                  type="button"
                  onClick={handleMicToggle}
                  disabled={chatBusy || kunoSpeech.isSpeaking}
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
                  {kunoSpeech.isSpeaking
                    ? "Kuno is speaking…"
                    : voiceInput.isListening
                      ? "Listening… tap again when you're done"
                      : "Tap to speak"}
                </p>
                {voiceInput.interimText && (
                  <p className="text-sm italic text-ink-subtle">{voiceInput.interimText}</p>
                )}
                {voiceInput.error && (
                  <p className="text-sm font-semibold text-rose-strong">{voiceInput.error}</p>
                )}
                {kunoSpeech.error && (
                  <p className="text-sm font-semibold text-rose-strong">{kunoSpeech.error}</p>
                )}
              </>
            ) : (
              <p className="text-sm text-ink-subtle">
                Voice input isn&apos;t supported in this browser — use the text box below.
              </p>
            )}
          </div>
        )}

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
