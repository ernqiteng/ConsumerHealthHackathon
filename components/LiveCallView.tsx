"use client";

import { useEffect, useRef, useState } from "react";
import { PhoneCall, PhoneOff, RotateCcw } from "lucide-react";

type ActionRow = {
  status: string;
  call_brief: string | null;
  confirmation_transcript: string | null;
  summary: string | null;
  live_transcript?: string;
};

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
  const completedRef = useRef(false);

  useEffect(() => {
    if (outcome !== "live") return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [outcome]);

  useEffect(() => {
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

  if (outcome === "failed") {
    return (
      <section className="rounded-3xl border border-danger-border bg-danger-tint p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <PhoneOff className="mt-1 text-danger" />
          <div>
            <p className="text-sm font-medium text-danger-ink">
              Call couldn&apos;t connect
            </p>
            <h2 className="mt-1 text-2xl font-semibold">
              Kuno can retry, or switch to a backup contact method.
            </h2>
            <p className="mt-3 max-w-2xl leading-7 text-danger-ink">
              {providerName} didn&apos;t pick up. Nothing was said, and no action has been taken yet.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                onClick={onRetry}
                className="flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-medium text-white transition hover:bg-accent-strong"
              >
                <RotateCcw size={16} />
                Retry call
              </button>
              <button
                onClick={() => onComplete({ summary: null, transcript: null })}
                className="rounded-xl border border-danger-border bg-white px-5 py-3 font-medium text-danger-ink transition hover:bg-danger-tint"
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
      <section className="rounded-3xl border border-accent-border bg-accent-tint-soft p-6 shadow-sm">
        <p className="flex items-center gap-2 text-sm font-medium text-accent-ink">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-accent" />
          Connecting to {providerName}…
        </p>
        <h2 className="mt-1 text-2xl font-semibold">Kuno is dialling in.</h2>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-accent-border bg-accent-tint-soft p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-accent-ink">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-accent" />
            On call with {providerName}
          </p>
          <h2 className="mt-1 text-2xl font-semibold">Kuno is handling this.</h2>
        </div>
        <div className="rounded-xl bg-white px-3 py-2 font-mono text-sm text-accent shadow-sm">
          {minutes}:{remainingSeconds}
        </div>
      </div>

      {brief?.request && (
        <details className="mt-5 rounded-xl border border-accent-border bg-white p-4">
          <summary className="cursor-pointer font-medium text-accent">
            What Kuno is going to say
          </summary>
          <p className="mt-3 leading-6 text-ink-muted">{brief.request}</p>
        </details>
      )}

      {liveTranscript.length > 0 && (
        <div className="mt-5 max-h-56 space-y-3 overflow-y-auto rounded-xl border border-accent-border bg-white p-4">
          {liveTranscript.map((line, index) => (
            <p key={index} className="text-sm leading-6 text-ink-muted">
              {line}
            </p>
          ))}
        </div>
      )}

      <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
        <PhoneCall size={16} className="text-accent" />
        {liveTranscript.length > 0
          ? "Live transcript updating…"
          : "Kuno is on the call — the transcript will appear here once it's finished."}
      </p>
    </section>
  );
}
