"use client";

import { useEffect, useMemo, useRef, useState, type SubmitEvent } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import { HeartHandshake, PhoneCall } from "lucide-react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isTextUIPart, isToolUIPart, getToolName, type UIMessage } from "ai";
import LiveCallView from "@/components/LiveCallView";
import ReadAloudText from "@/components/ReadAloudText";
import { checkinOpener, checkinUiStrings } from "@/lib/languages";
import { mockCheckinScript } from "@/lib/mock/checkin-script";

// Gate for the screens-2/3 mock playback path — see p2&3.md Phase 0. Never
// set to "1" in committed env files; local-only, for building/testing the UI
// without spending Claude/ElevenLabs calls.
const MOCK_MODE = process.env.NEXT_PUBLIC_MOCK_SCREENS === "1";

type CheckInState =
  | "notice"
  | "chat"
  | "access"
  | "handoff"
  | "calling"
  | "completed";

type CallResult = {
  actionId: string;
  summary: string | null;
  transcript: string | null;
};

type AttentionCardProps = {
  patientId: string | null;
  providerId: string | null;
  providerName: string;
  medication: string | null;
  language: string;
  onCallCompleted: (result: CallResult) => void;
};

export default function AttentionCard({
  patientId,
  providerId,
  providerName,
  medication,
  language,
  onCallCompleted,
}: AttentionCardProps) {
  const [state, setState] = useState<CheckInState>("notice");
  const [inputValue, setInputValue] = useState("");
  const [actionId, setActionId] = useState<string | null>(null);
  const [callError, setCallError] = useState<string | null>(null);
  const [placingCall, setPlacingCall] = useState(false);
  const [callSummary, setCallSummary] = useState<string | null>(null);

  const medicationLabel = medication ?? "your prescription";
  const ui = checkinUiStrings(language);
  // The read-aloud voice picker prefers English system voices — reading
  // Yoruba/Chinese chat text through it would mangle the words, so the
  // Listen button only appears on chat bubbles in English mode. The status
  // cards (access/completed/handoff) are always English UI copy, so those
  // keep read-aloud in every language.
  const readAloudChat = language === "en";

  // The transport's body is resolved per-request, so read patientId/language
  // through refs — the Chat instance is created once, before /api/patient
  // resolves and before the patient picks a language.
  const patientIdRef = useRef(patientId);
  patientIdRef.current = patientId;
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

  // Kuno's opener is seeded (not generated) so the notice→chat transition is
  // instant; everything after it is a real streamed Claude exchange. Typed
  // explicitly so useChat's generic doesn't over-narrow from the literal.
  // Re-seeded whenever the chat (re)starts in a possibly-different language —
  // see page.tsx, which remounts this card via key={language}.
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
    // actual outbound ElevenLabs/Twilio call. A fabricated actionId is enough
    // to drive LiveCallView's own mock branch (see components/LiveCallView.tsx).
    if (MOCK_MODE) {
      setActionId("mock-action-id");
      setState("calling");
      return;
    }
    if (!patientId || !providerId) return;
    setPlacingCall(true);
    setCallError(null);
    try {
      const res = await fetch("/api/act", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          providerId,
          type: "prescription_chase",
          medication,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      const { actionId: newActionId } = await res.json();
      setActionId(newActionId);
      // No local placeholder needed — the real actions row lands in the
      // trail via the Realtime subscription the moment runAction inserts it.
      setState("calling");
    } catch (err) {
      setCallError(err instanceof Error ? err.message : "Something went wrong placing the call.");
    } finally {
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

  if (state === "handoff") {
    return (
      <section className="rounded-3xl bg-lavender p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <HeartHandshake className="mt-1 text-lavender-strong" />
          <div>
            <p className="text-sm font-semibold text-lavender-strong">
              Kuno has stepped back
            </p>
            <h2 className="mt-1 text-2xl font-bold text-lavender-ink">
              Juno&apos;s support tools are better placed to help here.
            </h2>
            <ReadAloudText
              text="Kuno has not made a call or taken any action. Juno can support you with this moment."
              leadIn="Kuno has stepped back. Juno's support tools are better placed to help here."
              className="mt-3 max-w-2xl leading-7 text-lavender-ink/80"
              buttonClassName="bg-card text-lavender-strong hover:bg-lavender-soft"
            />
          </div>
        </div>
      </section>
    );
  }

  if (state === "calling" && actionId) {
    return (
      <LiveCallView
        actionId={actionId}
        providerName={providerName}
        onRetry={placeCall}
        onComplete={({ summary, transcript }) => {
          setCallSummary(summary);
          onCallCompleted({ actionId, summary, transcript });
          setState("completed");
        }}
      />
    );
  }

  if (state === "completed") {
    return (
      <section className="rounded-3xl bg-green p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <PhoneCall className="mt-1 text-green-strong" />
          <div>
            <p className="text-sm font-semibold text-green-ink">
              Call completed
            </p>
            <h2 className="mt-1 text-2xl font-bold text-green-ink">
              {providerName} confirmed the request.
            </h2>
            <ReadAloudText
              text={
                callSummary ??
                `The repeat prescription authorisation for ${medicationLabel} will be processed today.`
              }
              leadIn={`Call completed. ${providerName} confirmed the request.`}
              className="mt-3 leading-7 text-green-ink/80"
              buttonClassName="bg-card text-green-strong hover:bg-green-soft"
            />
          </div>
        </div>
      </section>
    );
  }

  if (state === "access") {
    return (
      <section className="rounded-3xl bg-green p-6 shadow-sm">
        <p className="text-sm font-semibold text-green-ink">
          Kuno understood
        </p>
        <h2 className="mt-1 text-2xl font-bold text-green-ink">
          Access barrier — the repeat prescription needs re-authorising.
        </h2>
        <ReadAloudText
          text={`Kuno can call ${providerName} and ask them to process the repeat authorisation for ${medicationLabel}.`}
          leadIn="Kuno understood. Access barrier — the repeat prescription needs re-authorising."
          className="mt-3 max-w-2xl leading-7 text-green-ink/80"
          buttonClassName="bg-card text-green-strong hover:bg-green-soft"
        />
        <button
          onClick={placeCall}
          disabled={!patientId || !providerId || placingCall}
          className="mt-5 rounded-full bg-green-strong px-6 py-3 font-semibold text-white transition hover:bg-green-strong-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {placingCall ? "Placing call…" : "Yes, make the call"}
        </button>
        {callError && (
          <p className="mt-3 text-sm font-semibold text-rose-strong">{callError}</p>
        )}
      </section>
    );
  }

  if (state === "chat") {
    const showQuickReplies = !MOCK_MODE && messages.length === 1 && !chatBusy;
    const mockTurns = MOCK_MODE ? mockScript.slice(0, mockTurnIndex) : [];

    // Normalizes mock and live messages into one shape so both render through
    // the same side-by-side bubble mechanic (docs/ui-brief-v2.md's "signature
    // element") — Kuno always left, the other party always right.
    const displayTurns: { key: string; isKuno: boolean; text: string; caption?: string }[] =
      MOCK_MODE
        ? mockTurns.map((turn, index) => ({
            key: `mock-${index}`,
            isKuno: turn.speaker === "kuno",
            text: turn.text,
            caption: turn.caption,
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
      <section className="rounded-3xl bg-kuno-surface p-6 shadow-sm">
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
            <div key={turn.key} className={`flex ${turn.isKuno ? "justify-start" : "justify-end"}`}>
              <div
                className={
                  turn.isKuno
                    ? "w-fit max-w-[80%] rounded-2xl bg-card p-4 leading-7 text-ink shadow-sm"
                    : "w-fit max-w-[80%] rounded-2xl bg-kuno-accent px-4 py-3 leading-7 text-white shadow-sm"
                }
              >
                {turn.isKuno && readAloudChat ? (
                  <ReadAloudText
                    text={turn.text}
                    className="leading-7 text-ink"
                    buttonClassName="bg-kuno-accent/10 text-kuno-accent-deep hover:bg-kuno-accent/20"
                  />
                ) : (
                  <p>{turn.text}</p>
                )}
                {turn.caption && (
                  <p className={`mt-1 text-sm ${turn.isKuno ? "text-ink-subtle" : "text-white/80"}`}>
                    {turn.caption}
                  </p>
                )}
              </div>
            </div>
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
      </section>
    );
  }

  return (
    <section className="rounded-3xl bg-blue p-6 shadow-sm">
      <div className="flex gap-3">
        <span className="mt-1 text-2xl leading-none" aria-hidden>
          🌙
        </span>
        <div>
          <p className="text-sm font-semibold text-blue-ink">Kuno noticed</p>
          <h2 className="mt-1 text-2xl font-bold text-blue-ink">
            A few evening doses were missed
          </h2>
          <ReadAloudText
            text="No judgment—Kuno can help work out what got in the way and, if you want, take care of the practical next step."
            leadIn="Kuno noticed. A few evening doses were missed."
            className="mt-3 max-w-2xl leading-7 text-blue-ink/80"
            buttonClassName="bg-card text-blue-strong hover:bg-blue-soft"
          />
          <button
            onClick={() => setState("chat")}
            className="mt-5 rounded-full bg-blue-strong px-6 py-3 font-semibold text-white transition hover:bg-blue-strong-hover"
          >
            Start check-in
          </button>
        </div>
      </div>
    </section>
  );
}
