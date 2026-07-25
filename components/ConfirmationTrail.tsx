"use client";

import { useState } from "react";
import {
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Phone,
} from "lucide-react";
import type { DemoAction } from "@/lib/mockApi";

const actions = [
  {
    id: "scheduled-call",
    status: "Scheduled",
    title: "Prescription call moved to Monday",
    summary:
      "Kuno moved the call off Maya’s protected recovery day and scheduled it for Monday.",
    time: "Scheduled for Monday, 27 July",
    icon: CalendarCheck,
    transcript: null,
  },
  {
    id: "completed-call",
    status: "Completed",
    title: "Repeat prescription authorisation requested",
    summary:
      "Kuno called Riverside GP Practice about propranolol 20mg. The practice confirmed it will be processed today.",
    time: "Today, 10:42",
    icon: Phone,
    transcript: [
      "Kuno: Hello, I’m Kuno, calling on Maya Chen’s behalf about her repeat prescription authorisation for propranolol 20mg.",
      "Receptionist: I can see that request. I’ll send it to the prescribing team today.",
      "Kuno: Thank you. So the repeat authorisation will be processed today?",
      "Receptionist: Yes, that’s correct.",
      "Kuno: Thank you for confirming.",
    ],
  },
];

type ConfirmationTrailProps = {
  actions: DemoAction[];
};

export default function ConfirmationTrail({
  actions,
}: ConfirmationTrailProps) {
  const [openTranscript, setOpenTranscript] = useState<string | null>(null);

  return (
    <section className="rounded-3xl border border-[#e4e1da] bg-white p-6 shadow-sm">
      <p className="text-sm font-medium text-[#26756b]">Confirmation trail</p>
      <h2 className="mt-1 text-xl font-semibold">What Kuno has done</h2>
      <p className="mt-2 text-[#66706d]">
        Every action is visible, reviewable, and confirmed.
      </p>

      <div className="mt-6 space-y-4">
        {actions.map((action) => {
          const Icon = action.status === "Completed" ? Phone : CalendarCheck;
          const isOpen = openTranscript === action.id;

          return (
            <article
              key={action.id}
              className="rounded-2xl border border-[#e7e4dd] bg-[#fcfcfa] p-4"
            >
              <div className="flex gap-3">
                <div className="mt-1 rounded-full bg-[#e5f3ef] p-2 text-[#17685f]">
                  <Icon size={18} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{action.title}</h3>
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${
                        action.status === "Completed"
                          ? "bg-[#e5f3ef] text-[#17685f]"
                          : "bg-[#edf3f8] text-[#3b6688]"
                      }`}
                    >
                      {action.status === "Completed" && (
                        <CheckCircle2 className="mr-1 inline" size={12} />
                      )}
                      {action.status}
                    </span>
                  </div>

                  <p className="mt-2 leading-6 text-[#52605c]">{action.summary}</p>
                  <p className="mt-3 text-sm text-[#7a8581]">{action.time}</p>

                  {action.transcript && (
                    <button
                      onClick={() =>
                        setOpenTranscript(isOpen ? null : action.id)
                      }
                      className="mt-4 flex items-center gap-2 text-sm font-medium text-[#17685f] hover:text-[#10554e]"
                    >
                      Exactly what was said, to whom
                      <ChevronDown
                        size={16}
                        className={`transition ${isOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                  )}

                  {isOpen && action.transcript && (
                    <div className="mt-3 space-y-3 rounded-xl border border-[#d8e7e2] bg-white p-4 text-sm leading-6 text-[#40524d]">
                      {action.transcript.map((line) => (
                        <p key={line}>{line}</p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}