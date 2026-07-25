"use client";

import { useEffect, useState } from "react";
import { PhoneCall } from "lucide-react";

const transcript = [
  "Kuno: Hello, I’m Kuno, calling on Maya Chen’s behalf about her repeat prescription authorisation for propranolol 20mg.",
  "Receptionist: Of course — let me check that for you.",
  "Kuno: Thank you. The request was delayed, and Maya is due to run out soon.",
  "Receptionist: I can see it here. I’ll send it to the prescribing team today.",
  "Kuno: Thank you for confirming.",
];

type LiveCallViewProps = {
  onComplete: () => void;
};

export default function LiveCallView({ onComplete }: LiveCallViewProps) {
  const [seconds, setSeconds] = useState(0);
  const [visibleTurns, setVisibleTurns] = useState(1);

  useEffect(() => {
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
  }, [onComplete]);

  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  const remainingSeconds = String(seconds % 60).padStart(2, "0");

  return (
    <section className="rounded-3xl border border-[#c8dfd9] bg-[#eaf5f1] p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-[#26756b]">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#17685f]" />
            On call with Riverside GP Practice
          </p>
          <h2 className="mt-1 text-2xl font-semibold">Kuno is handling this for Maya.</h2>
        </div>
        <div className="rounded-xl bg-white px-3 py-2 font-mono text-sm text-[#17685f] shadow-sm">
          {minutes}:{remainingSeconds}
        </div>
      </div>

      <details className="mt-5 rounded-xl border border-[#d4e6e1] bg-white p-4">
        <summary className="cursor-pointer font-medium text-[#17685f]">
          What Kuno is going to say
        </summary>
        <p className="mt-3 leading-6 text-[#52605c]">
          Kuno is requesting a repeat prescription authorisation for
          propranolol 20mg and will only discuss this practical request.
        </p>
      </details>

      <div className="mt-5 max-h-56 space-y-3 overflow-y-auto rounded-xl border border-[#d4e6e1] bg-white p-4">
        {transcript.slice(0, visibleTurns).map((line) => (
          <p key={line} className="text-sm leading-6 text-[#40524d]">
            {line}
          </p>
        ))}
      </div>

      <p className="mt-4 flex items-center gap-2 text-sm text-[#52605c]">
        <PhoneCall size={16} className="text-[#17685f]" />
        Live transcript updating…
      </p>
    </section>
  );
}