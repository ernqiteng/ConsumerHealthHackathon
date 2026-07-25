"use client";

import { useEffect, useState, type SubmitEvent } from "react";
import { motion } from "framer-motion";
import { HeartHandshake, MessageCircle, PhoneCall } from "lucide-react";
import LiveCallView from "@/components/LiveCallView";

type CheckInState =
  | "notice"
  | "chat"
  | "access"
  | "handoff"
  | "calling"
  | "completed";

type ChatPhase = "typing" | "revealed";

const KUNO_MESSAGE =
  "I noticed a few missed evening doses recently — no judgment. What got in the way?";
const KUNO_WORDS = KUNO_MESSAGE.split(" ");

type CallResult = {
  actionId: string;
  summary: string | null;
  transcript: string | null;
};

type AttentionCardProps = {
  patientId: string | null;
  providerId: string | null;
  providerName: string;
  onCallScheduled: () => void;
  onCallCompleted: (result: CallResult) => void;
};

export default function AttentionCard({
  patientId,
  providerId,
  providerName,
  onCallScheduled,
  onCallCompleted,
}: AttentionCardProps) {
  const [state, setState] = useState<CheckInState>("notice");
  const [chatPhase, setChatPhase] = useState<ChatPhase>("typing");
  const [revealedWords, setRevealedWords] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [actionId, setActionId] = useState<string | null>(null);
  const [callError, setCallError] = useState<string | null>(null);
  const [placingCall, setPlacingCall] = useState(false);
  const [callSummary, setCallSummary] = useState<string | null>(null);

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
          medication: "propranolol",
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      const { actionId: newActionId } = await res.json();
      setActionId(newActionId);
      onCallScheduled();
      setState("calling");
    } catch (err) {
      setCallError(err instanceof Error ? err.message : "Something went wrong placing the call.");
    } finally {
      setPlacingCall(false);
    }
  };

  useEffect(() => {
    if (state !== "chat" || chatPhase !== "typing") return;

    const typingTimer = window.setTimeout(() => {
      setChatPhase("revealed");
    }, 900);

    return () => window.clearTimeout(typingTimer);
  }, [state, chatPhase]);

  useEffect(() => {
    if (chatPhase !== "revealed" || revealedWords >= KUNO_WORDS.length) return;

    const wordTimer = window.setTimeout(() => {
      setRevealedWords((current) => current + 1);
    }, 55);

    return () => window.clearTimeout(wordTimer);
  }, [chatPhase, revealedWords]);

  const handleFreeTextSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!inputValue.trim()) return;
    setInputValue("");
    setState("access");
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
    const messageRevealed = chatPhase === "revealed" && revealedWords >= KUNO_WORDS.length;

    return (
      <section className="rounded-3xl border border-accent-border bg-accent-tint-soft p-6 shadow-sm">
        <p className="flex items-center gap-2 text-sm font-medium text-accent-ink">
          <MessageCircle size={16} />
          Kuno check-in
        </p>
        <div className="mt-4 max-w-2xl rounded-2xl bg-white p-4 leading-7 text-ink shadow-sm">
          {chatPhase === "typing" ? (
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
          ) : (
            KUNO_WORDS.slice(0, revealedWords).join(" ")
          )}
        </div>

        {messageRevealed && (
          <>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <button
                onClick={() => setState("access")}
                className="rounded-xl border border-accent-border bg-white px-4 py-3 text-left text-sm font-medium text-accent-ink transition hover:bg-accent-tint"
              >
                I couldn&apos;t get my prescription
              </button>
              <button
                onClick={() => setState("access")}
                className="rounded-xl border border-accent-border bg-white px-4 py-3 text-left text-sm font-medium text-accent-ink transition hover:bg-accent-tint"
              >
                My routine was disrupted
              </button>
              <button
                onClick={() => setState("handoff")}
                className="rounded-xl border border-juno-border bg-white px-4 py-3 text-left text-sm font-medium text-juno transition hover:bg-juno-tint"
              >
                I&apos;m feeling overwhelmed
              </button>
            </div>

            <form onSubmit={handleFreeTextSubmit} className="mt-4 flex gap-2">
              <input
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                placeholder="Or type what happened…"
                className="flex-1 rounded-xl border border-accent-border bg-white px-4 py-3 text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-accent"
              />
              <button
                type="submit"
                disabled={!inputValue.trim()}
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
