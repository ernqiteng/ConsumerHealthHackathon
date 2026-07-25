"use client";

import { useEffect, useMemo, useRef, useState, type SubmitEvent } from "react";
import { motion } from "framer-motion";
import { HeartHandshake, MessageCircle, PhoneCall, Sparkles } from "lucide-react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import LiveCallView from "@/components/LiveCallView";

type CheckInState =
  | "notice"
  | "chat"
  | "access"
  | "ack"
  | "handoff"
  | "calling"
  | "completed";

type ChatPhase = "typing" | "revealed";

// Shapes of the tool outputs streamed back from /api/checkin. Defined locally
// on purpose — importing from the route file would pull supabaseAdmin into
// the client bundle, which throws in the browser.
type ClassifyBarrierOutput = {
  recorded: boolean;
  barrier: "routine" | "access" | "side_effect" | "reluctance";
  evidence: string;
  resolved?: boolean;
};

const KUNO_MESSAGE =
  "I noticed a few missed evening doses recently — no judgment. What got in the way?";
const KUNO_WORDS = KUNO_MESSAGE.split(" ");

// Static seeded opener — the scripted microcopy from the design docs. No
// model call is spent on it; the typing/word-reveal animation is purely
// client-side polish on top.
const OPENER_MESSAGE = {
  id: "kuno-opener",
  role: "assistant",
  parts: [{ type: "text", text: KUNO_MESSAGE }],
} as UIMessage;

function messageText(message: UIMessage): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => (part as { text: string }).text)
    .join("");
}

type AttentionCardProps = {
  noticeActionId: string;
  patientId: string;
  providerId: string;
  providerName: string;
  onResolved: () => void;
};

export default function AttentionCard({
  noticeActionId,
  patientId,
  providerId,
  providerName,
  onResolved,
}: AttentionCardProps) {
  const [state, setState] = useState<CheckInState>("notice");
  const [chatPhase, setChatPhase] = useState<ChatPhase>("typing");
  const [revealedWords, setRevealedWords] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [actionId, setActionId] = useState<string | null>(null);
  const [callError, setCallError] = useState<string | null>(null);
  const [placingCall, setPlacingCall] = useState(false);
  const [callSummary, setCallSummary] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const resolvedNotified = useRef(false);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/checkin",
        body: { patientId, proposedActionId: noticeActionId },
      }),
    [patientId, noticeActionId],
  );

  const { messages, sendMessage, status } = useChat({
    messages: [OPENER_MESSAGE],
    transport,
  });

  const hasUserMessage = messages.some((m) => m.role === "user");
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (state !== "chat" || chatPhase !== "typing") return;
    const typingTimer = window.setTimeout(() => setChatPhase("revealed"), 900);
    return () => window.clearTimeout(typingTimer);
  }, [state, chatPhase]);

  useEffect(() => {
    if (chatPhase !== "revealed" || revealedWords >= KUNO_WORDS.length) return;
    const wordTimer = window.setTimeout(() => setRevealedWords((c) => c + 1), 55);
    return () => window.clearTimeout(wordTimer);
  }, [chatPhase, revealedWords]);

  // React to tool results streamed back from /api/checkin. Only ever
  // transition OUT of "chat" — the parts stay in the messages array forever,
  // so this must not clobber later states (calling/completed).
  useEffect(() => {
    for (const message of messages) {
      for (const part of message.parts) {
        if (!("state" in part) || part.state !== "output-available") continue;
        if (part.type === "tool-classify_barrier") {
          const output = (part as { output?: unknown }).output as ClassifyBarrierOutput | undefined;
          if (!output) continue;
          setState((s) => (s === "chat" ? (output.barrier === "access" ? "access" : "ack") : s));
        } else if (part.type === "tool-handoff_to_juno") {
          setState((s) => (s === "chat" ? "handoff" : s));
        }
      }
    }
  }, [messages]);

  // Tell the dashboard this notice is finished with, exactly once, on entry
  // to a terminal display state. "calling" is not terminal — the patient is
  // still watching the call.
  useEffect(() => {
    if ((state === "completed" || state === "handoff" || state === "ack") && !resolvedNotified.current) {
      resolvedNotified.current = true;
      onResolved();
    }
  }, [state, onResolved]);

  // Auto-scroll the chat container only — never the page.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages, status]);

  const placeCall = async () => {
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
          medication: "propranolol",
          proposedActionId: noticeActionId,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      const { actionId: newActionId } = await res.json();
      setActionId(newActionId);
      setState("calling");
    } catch (err) {
      setCallError(err instanceof Error ? err.message : "Something went wrong placing the call.");
    } finally {
      setPlacingCall(false);
    }
  };

  const handleFreeTextSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!inputValue.trim() || busy) return;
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

  if (state === "ack") {
    return (
      <section className="rounded-3xl border border-accent-border bg-accent-tint-soft p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-1 text-accent" />
          <div>
            <p className="text-sm font-medium text-accent-ink">Kuno understood</p>
            <h2 className="mt-1 text-2xl font-semibold">Thanks for sharing.</h2>
            <p className="mt-3 max-w-2xl leading-7 text-ink-muted">
              Nothing practical needed from Kuno right now. Your check-in is
              noted, and Kuno will keep an eye on how things go.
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
        onComplete={({ summary }) => {
          setCallSummary(summary);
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
                "The repeat prescription authorisation for propranolol will be processed today."}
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
          repeat authorisation for propranolol.
        </p>
        <button
          onClick={placeCall}
          disabled={placingCall}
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
    const openerRevealed = chatPhase === "revealed" && revealedWords >= KUNO_WORDS.length;

    return (
      <section className="rounded-3xl border border-accent-border bg-accent-tint-soft p-6 shadow-sm">
        <p className="flex items-center gap-2 text-sm font-medium text-accent-ink">
          <MessageCircle size={16} />
          Kuno check-in
        </p>

        <div className="mt-4 max-h-80 space-y-3 overflow-y-auto pr-1">
          {messages.map((message, index) => {
            const text = messageText(message);
            if (!text && message.role === "assistant") return null;

            if (message.role === "assistant") {
              const isOpener = index === 0;
              return (
                <div
                  key={message.id}
                  className="max-w-2xl rounded-2xl bg-white p-4 leading-7 text-ink shadow-sm"
                >
                  {isOpener && chatPhase === "typing" ? (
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
                  ) : isOpener ? (
                    KUNO_WORDS.slice(0, revealedWords).join(" ")
                  ) : (
                    text
                  )}
                </div>
              );
            }

            return (
              <div key={message.id} className="flex justify-end">
                <div className="max-w-xl rounded-2xl bg-accent px-4 py-3 leading-7 text-white shadow-sm">
                  {text}
                </div>
              </div>
            );
          })}

          {status === "submitted" && (
            <div className="max-w-2xl rounded-2xl bg-white p-4 shadow-sm">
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
          <div ref={messagesEndRef} />
        </div>

        {openerRevealed && (
          <>
            {!hasUserMessage && (
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <button
                  onClick={() => sendMessage({ text: "I couldn't get my prescription" })}
                  disabled={busy}
                  className="rounded-xl border border-accent-border bg-white px-4 py-3 text-left text-sm font-medium text-accent-ink transition hover:bg-accent-tint disabled:opacity-40"
                >
                  I couldn&apos;t get my prescription
                </button>
                <button
                  onClick={() => sendMessage({ text: "My routine was disrupted" })}
                  disabled={busy}
                  className="rounded-xl border border-accent-border bg-white px-4 py-3 text-left text-sm font-medium text-accent-ink transition hover:bg-accent-tint disabled:opacity-40"
                >
                  My routine was disrupted
                </button>
                <button
                  onClick={() => sendMessage({ text: "I'm feeling overwhelmed" })}
                  disabled={busy}
                  className="rounded-xl border border-juno-border bg-white px-4 py-3 text-left text-sm font-medium text-juno transition hover:bg-juno-tint disabled:opacity-40"
                >
                  I&apos;m feeling overwhelmed
                </button>
              </div>
            )}

            <form onSubmit={handleFreeTextSubmit} className="mt-4 flex gap-2">
              <input
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                placeholder={hasUserMessage ? "Reply to Kuno…" : "Or type what happened…"}
                className="flex-1 rounded-xl border border-accent-border bg-white px-4 py-3 text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-accent"
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || busy}
                className="rounded-xl bg-accent px-4 py-3 text-sm font-medium text-white transition hover:bg-accent-strong disabled:opacity-40"
              >
                Send
              </button>
            </form>
          </>
        )}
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
        onClick={() => {
          setChatPhase("typing");
          setRevealedWords(0);
          setState("chat");
        }}
        className="mt-5 rounded-xl bg-accent px-5 py-3 font-medium text-white transition hover:bg-accent-strong"
      >
        Start check-in
      </button>
    </section>
  );
}
