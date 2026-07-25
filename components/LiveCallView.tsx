"use client";

import { useEffect, useRef, useState } from "react";
import { PhoneCall, PhoneOff, RotateCcw } from "lucide-react";

const transcript = [
  "Kuno: Hello, I’m Kuno, calling on Maya Chen’s behalf about her repeat prescription authorisation for propranolol 20mg.",
  "Receptionist: Of course — let me check that for you.",
  "Kuno: Thank you. The request was delayed, and Maya is due to run out soon.",
  "Receptionist: I can see it here. I’ll send it to the prescribing team today.",
  "Kuno: Thank you for confirming.",
];

type CallOutcome = "connecting" | "live" | "failed";

type LiveCallViewProps = {
  onComplete: () => void;
};

export default function LiveCallView({ onComplete }: LiveCallViewProps) {
  const [outcome, setOutcome] = useState<CallOutcome>("connecting");
  const [seconds, setSeconds] = useState(0);
  const [visibleTurns, setVisibleTurns] = useState(1);
  const attempt = useRef(0);

  useEffect(() => {
    if (outcome !== "connecting") return;

    const connectTimer = window.setTimeout(() => {
      setOutcome("live");
    }, 700);

    return () => window.clearTimeout(connectTimer);
  }, [outcome]);

  useEffect(() => {
    if (outcome !== "live") return;

    const timer = window.setInterval(() => {
      setSeconds((current) => current + 1);
    }, 1000);

    const transcriptTimer = window.setInterval(() => {
      setVisibleTurns((current) => Math.min(current + 1, transcript.length));
    }, 1600);

    const finishTimer = window.setTimeout(() => {
      onComplete();
    }, 8500);

    return () => {
      window.clearInterval(timer);
      window.clearInterval(transcriptTimer);
      window.clearTimeout(finishTimer);
    };
  }, [outcome, onComplete]);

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
              Kuno is retrying, or can switch to a backup contact method.
            </h2>
            <p className="mt-3 max-w-2xl leading-7 text-danger-ink">
              Riverside GP Practice didn&apos;t pick up. Nothing was said, and
              no action has been taken yet.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                onClick={() => {
                  attempt.current += 1;
                  setOutcome("connecting");
                }}
                className="flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-medium text-white transition hover:bg-accent-strong"
              >
                <RotateCcw size={16} />
                Retry call
              </button>
              <button
                onClick={onComplete}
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
          Connecting to Riverside GP Practice…
        </p>
        <h2 className="mt-1 text-2xl font-semibold">Kuno is dialling in.</h2>

        {process.env.NODE_ENV !== "production" && (
          <button
            onClick={() => setOutcome("failed")}
            className="mt-4 text-xs text-ink-subtle underline decoration-dotted hover:text-ink-muted"
          >
            (dev) simulate failed connection
          </button>
        )}
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-accent-border bg-accent-tint-soft p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-accent-ink">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-accent" />
            On call with Riverside GP Practice
          </p>
          <h2 className="mt-1 text-2xl font-semibold">Kuno is handling this for Maya.</h2>
        </div>
        <div className="rounded-xl bg-white px-3 py-2 font-mono text-sm text-accent shadow-sm">
          {minutes}:{remainingSeconds}
        </div>
      </div>

      <details className="mt-5 rounded-xl border border-accent-border bg-white p-4">
        <summary className="cursor-pointer font-medium text-accent">
          What Kuno is going to say
        </summary>
        <p className="mt-3 leading-6 text-ink-muted">
          Kuno is requesting a repeat prescription authorisation for
          propranolol 20mg and will only discuss this practical request.
        </p>
      </details>

      <div className="mt-5 max-h-56 space-y-3 overflow-y-auto rounded-xl border border-accent-border bg-white p-4">
        {transcript.slice(0, visibleTurns).map((line) => (
          <p key={line} className="text-sm leading-6 text-ink-muted">
            {line}
          </p>
        ))}
      </div>

      <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
        <PhoneCall size={16} className="text-accent" />
        Live transcript updating…
      </p>
    </section>
  );
}
