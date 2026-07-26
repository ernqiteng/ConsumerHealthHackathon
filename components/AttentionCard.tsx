"use client";

import { useEffect, useMemo, useRef, useState, type SubmitEvent } from "react";
import { motion } from "framer-motion";
import { HeartHandshake, MessageCircle, PhoneCall } from "lucide-react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isTextUIPart, isToolUIPart, getToolName, type UIMessage } from "ai";
import LiveCallView from "@/components/LiveCallView";
import { checkinOpener, checkinUiStrings } from "@/lib/languages";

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
  // see the "Start check-in" button below, which remounts via key={language}.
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
      <section className="rounded-3xl border border-juno-border bg-juno-tint p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <HeartHandshake className="mt-1 text-juno" />
          <div>
            <p className="text-sm font-medium text-juno">
              Kuno has stepped back
            </p>
            <h2 className="mt-1 text-2xl font-semibold">
              Juno&apos;s support tools are better placed to help here.
            </h2>
            <p className="mt-3 max-w-2xl leading-7 text-juno-ink">
              Kuno has not made a call or taken any action. Juno can support
              you with this moment.
            </p>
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
      <section className="rounded-3xl border border-accent-border bg-accent-tint-soft p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <PhoneCall className="mt-1 text-accent" />
          <div>
            <p className="text-sm font-medium text-accent-ink">
              Call completed
            </p>
            <h2 className="mt-1 text-2xl font-semibold">
              {providerName} confirmed the request.
            </h2>
            <p className="mt-3 leading-7 text-ink-muted">
              {callSummary ??
                `The repeat prescription authorisation for ${medicationLabel} will be processed today.`}
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (state === "access") {
    return (
      <section className="rounded-3xl border border-accent-border bg-accent-tint-soft p-6 shadow-sm">
        <p className="text-sm font-medium text-accent-ink">
          Kuno understood
        </p>
        <h2 className="mt-1 text-2xl font-semibold">
          Access barrier — the repeat prescription needs re-authorising.
        </h2>
        <p className="mt-3 max-w-2xl leading-7 text-ink-muted">
          Kuno can call {providerName} and ask them to process the
          repeat authorisation for {medicationLabel}.
        </p>
        <button
          onClick={placeCall}
          disabled={!patientId || !providerId || placingCall}
          className="mt-5 rounded-xl bg-accent px-5 py-3 font-medium text-white transition hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-50"
        >
          {placingCall ? "Placing call…" : "Yes, make the call"}
        </button>
        {callError && (
          <p className="mt-3 text-sm text-danger-ink">{callError}</p>
        )}
      </section>
    );
  }

  if (state === "chat") {
    const showQuickReplies = messages.length === 1 && !chatBusy;

    return (
      <section className="rounded-3xl border border-accent-border bg-accent-tint-soft p-6 shadow-sm">
        <p className="flex items-center gap-2 text-sm font-medium text-accent-ink">
          <MessageCircle size={16} />
          Kuno check-in
        </p>

        <div className="mt-4 max-w-2xl space-y-3">
          {messages.map((message) => {
            const text = message.parts
              .filter(isTextUIPart)
              .map((part) => part.text)
              .join("");
            if (!text.trim()) return null;
            return (
              <div
                key={message.id}
                className={
                  message.role === "user"
                    ? "ml-auto w-fit max-w-[85%] rounded-2xl bg-accent px-4 py-3 leading-7 text-white shadow-sm"
                    : "w-fit max-w-[85%] rounded-2xl bg-white p-4 leading-7 text-ink shadow-sm"
                }
              >
                {text}
              </div>
            );
          })}

          {status === "submitted" && (
            <div className="w-fit rounded-2xl bg-white p-4 shadow-sm">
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
          )}
        </div>

        {showQuickReplies && (
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              onClick={() => sendMessage({ text: ui.quickReplies[0] })}
              className="rounded-xl border border-accent-border bg-white px-4 py-3 text-left text-sm font-medium text-accent-ink transition hover:bg-accent-tint"
            >
              {ui.quickReplies[0]}
            </button>
            <button
              onClick={() => sendMessage({ text: ui.quickReplies[1] })}
              className="rounded-xl border border-accent-border bg-white px-4 py-3 text-left text-sm font-medium text-accent-ink transition hover:bg-accent-tint"
            >
              {ui.quickReplies[1]}
            </button>
            <button
              onClick={() => sendMessage({ text: ui.quickReplies[2] })}
              className="rounded-xl border border-juno-border bg-white px-4 py-3 text-left text-sm font-medium text-juno transition hover:bg-juno-tint"
            >
              {ui.quickReplies[2]}
            </button>
          </div>
        )}

        <form onSubmit={handleFreeTextSubmit} className="mt-4 flex gap-2">
          <input
            value={inputValue}
            onChange={(event) => setInputValue(event.target.value)}
            placeholder={ui.inputPlaceholder}
            className="flex-1 rounded-xl border border-accent-border bg-white px-4 py-3 text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || chatBusy}
            className="rounded-xl bg-accent px-4 py-3 text-sm font-medium text-white transition hover:bg-accent-strong disabled:opacity-40"
          >
            {ui.send}
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-accent-border bg-accent-tint-soft p-6 shadow-sm">
      <p className="text-sm font-medium text-accent-ink">Kuno noticed</p>
      <h2 className="mt-1 text-2xl font-semibold">
        A few evening doses were missed
      </h2>
      <p className="mt-3 max-w-2xl leading-7 text-ink-muted">
        No judgment—Kuno can help work out what got in the way and, if you
        want, take care of the practical next step.
      </p>
      <button
        onClick={() => setState("chat")}
        className="mt-5 rounded-xl bg-accent px-5 py-3 font-medium text-white transition hover:bg-accent-strong"
      >
        Start check-in
      </button>
    </section>
  );
}
