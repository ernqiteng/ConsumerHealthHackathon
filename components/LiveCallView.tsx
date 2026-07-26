"use client";

import { useEffect, useRef, useState } from "react";
import { PhoneCall, PhoneOff, RotateCcw } from "lucide-react";
import { MOCK_CALL_SCRIPT } from "@/lib/mock/call-script";
import TranscriptBubble from "@/components/TranscriptBubble";

// Same mock gate as AttentionCard.tsx — see p2&3.md Phase 0.
const MOCK_MODE = process.env.NEXT_PUBLIC_MOCK_SCREENS === "1";

type ActionRow = {
  status: string;
  call_brief: string | null;
  confirmation_transcript: string | null;
  summary: string | null;
  live_transcript?: string;
};

type TranscriptTurn = { speaker: "kuno" | "other"; text: string; pacingHighlight?: boolean };

// lib/elevenlabs.ts's formatTranscript() (and the mock script) both produce
// "Speaker: text" lines — split on the first colon to tell Kuno's turns from
// the other party's, so the two sides render as distinct bubbles.
function parseTranscriptLine(line: string): TranscriptTurn {
  const idx = line.indexOf(":");
  if (idx === -1) return { speaker: "other", text: line };
  const label = line.slice(0, idx).trim();
  return { speaker: label === "Kuno" ? "kuno" : "other", text: line.slice(idx + 1).trim() };
}

type CallOutcome = "connecting" | "live" | "failed";

type LiveCallViewProps = {
  actionId: string;
  providerName: string;
  onComplete: (result: { summary: string | null; transcript: string | null }) => void;
  onRetry: () => void;
};

export default function LiveCallView({ actionId, providerName, onComplete, onRetry }: LiveCallViewProps) {
  const [outcome, setOutcome] = useState<CallOutcome>("connecting");
  const [seconds, setSeconds] = useState(0);
  const [brief, setBrief] = useState<Record<string, string> | null>(null);
  const [liveTranscript, setLiveTranscript] = useState<string[]>([]);
  const [mockTurnIndex, setMockTurnIndex] = useState(0);
  const completedRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (outcome !== "live") return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [outcome]);

  // Mock playback (Phase 0/p2&3.md) — plays calls.md's receptionist script on
  // a timer instead of polling /api/actions, so no ElevenLabs call happens.
  useEffect(() => {
    if (!MOCK_MODE || outcome !== "connecting") return;
    const timeout = window.setTimeout(() => setOutcome("live"), 1200);
    return () => window.clearTimeout(timeout);
  }, [outcome]);

  useEffect(() => {
    if (!MOCK_MODE || outcome !== "live") return;
    if (mockTurnIndex >= MOCK_CALL_SCRIPT.length) {
      if (completedRef.current) return;
      const timeout = window.setTimeout(() => {
        completedRef.current = true;
        onComplete({
          summary:
            "The repeat prescription authorisation for hydroxychloroquine will be processed today; a medication review is booked for Thursday at 2:15pm.",
          transcript: MOCK_CALL_SCRIPT.map(
            (turn) => `${turn.speaker === "kuno" ? "Kuno" : "Receptionist"}: ${turn.text}`,
          ).join("\n"),
        });
      }, 1200);
      return () => window.clearTimeout(timeout);
    }
    const timeout = window.setTimeout(() => setMockTurnIndex((i) => i + 1), 1400);
    return () => window.clearTimeout(timeout);
  }, [outcome, mockTurnIndex, onComplete]);

  useEffect(() => {
    if (MOCK_MODE) return;
    let cancelled = false;
    let inFlight = false;

    const poll = async () => {
      // setInterval doesn't wait for the previous poll() to resolve — if the
      // server-side confirmAction() call (getConversation + Haiku) takes
      // longer than the 2.5s tick, an overlapping poll would otherwise ask
      // the server to confirm the same action twice concurrently.
      if (inFlight) return;
      inFlight = true;
      try {
        await pollOnce();
      } finally {
        inFlight = false;
      }
    };

    const pollOnce = async () => {
      const res = await fetch(`/api/actions/${actionId}`);
      if (!res.ok || cancelled) return;
      const data: ActionRow = await res.json();
      if (cancelled) return;

      if (data.call_brief) {
        try {
          setBrief(JSON.parse(data.call_brief));
        } catch {
          // call_brief wasn't valid JSON — leave the details panel empty rather than crash the poll.
        }
      }

      if (data.live_transcript) {
        setLiveTranscript(data.live_transcript.split("\n").filter(Boolean));
      }

      if (data.status === "completed" && !completedRef.current) {
        completedRef.current = true;
        onComplete({ summary: data.summary, transcript: data.confirmation_transcript });
      } else if (data.status === "failed") {
        setOutcome("failed");
      } else if (data.status === "calling" || data.status === "scheduled" || data.status === "proposed") {
        setOutcome("live");
      }
    };

    poll();
    const interval = window.setInterval(poll, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [actionId, onComplete]);

  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  const remainingSeconds = String(seconds % 60).padStart(2, "0");

  const displayTranscript: TranscriptTurn[] = MOCK_MODE
    ? MOCK_CALL_SCRIPT.slice(0, mockTurnIndex).map((turn) => ({
        speaker: turn.speaker === "kuno" ? "kuno" : "other",
        text: turn.text,
        pacingHighlight: turn.pacingHighlight,
      }))
    : liveTranscript.map(parseTranscriptLine);

  // Follows the transcript as it grows, same as the check-in page's natural
  // page-scroll — no boxed-in scroll panel to fight with. Must run
  // unconditionally (above the outcome early-returns below) — Rules of Hooks.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [displayTranscript.length]);

  if (outcome === "failed") {
    return (
      <section className="rounded-3xl bg-peach p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <PhoneOff className="mt-1 text-peach-strong" />
          <div>
            <p className="text-sm font-semibold text-peach-strong">
              Call couldn&apos;t connect
            </p>
            <h2 className="mt-1 text-2xl font-bold text-peach-ink">
              Kuno can retry, or switch to a backup contact method.
            </h2>
            <p className="mt-3 max-w-2xl leading-7 text-peach-ink/80">
              {providerName} didn&apos;t pick up. Nothing was said, and no action has been taken yet.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                onClick={onRetry}
                className="flex items-center gap-2 rounded-full bg-peach-strong px-6 py-3 font-semibold text-white transition hover:bg-peach-strong-hover"
              >
                <RotateCcw size={16} />
                Retry call
              </button>
              <button
                onClick={() => onComplete({ summary: null, transcript: null })}
                className="rounded-full bg-card px-6 py-3 font-semibold text-peach-ink shadow-sm transition hover:bg-peach-soft"
              >
                Switch to backup
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (outcome === "connecting") {
    return (
      <section className="rounded-3xl bg-kuno-surface p-6 shadow-sm">
        <p className="flex items-center gap-2 text-sm font-semibold text-kuno-accent-deep">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-kuno-accent" />
          Connecting to {providerName}…
        </p>
        <h2 className="mt-1 text-2xl font-bold text-kuno-accent-deep">Kuno is dialling in.</h2>
      </section>
    );
  }

  return (
    <section className="rounded-3xl bg-kuno-surface p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-kuno-accent-deep/70">
            <span className="h-2 w-2 animate-pulse rounded-full bg-rose-strong" />
            Live &middot; Recording
            {MOCK_MODE && (
              <span className="rounded-full bg-kuno-accent/10 px-2 py-0.5 text-xs font-semibold normal-case text-kuno-accent-deep">
                mock
              </span>
            )}
          </p>
          <h2 className="mt-1 text-2xl font-bold text-kuno-accent-deep">Calling {providerName}</h2>
        </div>
        <div className="rounded-full bg-card px-4 py-2 font-mono text-sm text-kuno-accent-deep shadow-sm">
          {minutes}:{remainingSeconds}
        </div>
      </div>

      {brief?.request && (
        <details className="mt-5 rounded-2xl bg-card p-4 shadow-sm">
          <summary className="cursor-pointer font-semibold text-kuno-accent-deep">
            What Kuno is going to say
          </summary>
          <p className="mt-3 leading-6 text-ink-muted">{brief.request}</p>
        </details>
      )}

      {displayTranscript.length > 0 && (
        <div className="mt-5 flex flex-col gap-3">
          {displayTranscript.map((turn, index) => (
            <TranscriptBubble
              key={index}
              side={turn.speaker === "kuno" ? "left" : "right"}
              label={turn.speaker === "kuno" ? "Kuno" : "Receptionist"}
            >
              <p className="text-sm leading-6">{turn.text}</p>
              {turn.pacingHighlight && (
                <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-kuno-accent-deep/10 px-2 py-0.5 text-xs font-semibold text-kuno-accent-deep">
                  📅 Checked against protected rest day
                </span>
              )}
            </TranscriptBubble>
          ))}
          <div ref={bottomRef} />
        </div>
      )}

      <p className="mt-4 flex items-center gap-2 text-sm text-kuno-accent-deep/80">
        <PhoneCall size={16} className="text-kuno-accent" />
        {displayTranscript.length > 0
          ? "Live transcript updating…"
          : "Kuno is on the call — the transcript will appear here once it's finished."}
      </p>
    </section>
  );
}
