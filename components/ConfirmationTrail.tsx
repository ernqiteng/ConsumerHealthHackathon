"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, ChevronDown } from "lucide-react";
import type { Action } from "@/lib/types";
import { actionTypeIcon, actionTypeLabel, actionStatusLabel } from "@/lib/actionLabels";
import ReadAloudText from "@/components/ReadAloudText";

type ConfirmationTrailProps = {
  actions: Action[];
};

const statusStyles: Record<Action["status"], string> = {
  proposed: "bg-[#f1f0ec] text-ink-muted",
  scheduled: "bg-rose-soft text-rose-strong",
  calling: "bg-rose-soft text-rose-strong",
  completed: "bg-green-soft text-green-strong",
  handed_back: "bg-lavender-soft text-lavender-strong",
  failed: "bg-peach-soft text-peach-strong",
};

function formatActionTime(action: Action) {
  if ((action.status === "scheduled" || action.status === "calling") && action.scheduled_for) {
    const scheduled = new Date(`${action.scheduled_for}T00:00:00`);
    return `Scheduled for ${scheduled.toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
    })}`;
  }

  return new Date(action.created_at).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ConfirmationTrail({ actions }: ConfirmationTrailProps) {
  const [openTranscript, setOpenTranscript] = useState<string | null>(null);

  return (
    <section className="rounded-3xl bg-rose-soft p-6 shadow-sm">
      <div className="flex gap-3">
        <span className="mt-1 text-2xl leading-none" aria-hidden>
          ✏️
        </span>
        <div>
          <p className="text-sm font-semibold text-rose-ink">Confirmation trail</p>
          <h2 className="mt-1 text-xl font-bold text-rose-ink">What Kuno has done</h2>
          <p className="mt-2 text-rose-ink/80">
            Every action is visible, reviewable, and confirmed.
          </p>
        </div>
      </div>

      {actions.length === 0 ? (
        <p className="mt-6 text-rose-ink/70">
          Nothing yet — Kuno only acts when there&apos;s something worth doing.
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          <AnimatePresence initial={false}>
            {actions.map((action) => {
              const Icon = actionTypeIcon[action.type];
              const isOpen = openTranscript === action.id;
              const transcriptLines = action.confirmation_transcript?.split("\n") ?? null;
              const description = action.summary ?? action.call_brief;

              return (
                <motion.article
                  key={action.id}
                  layout
                  initial={{ opacity: 0, y: -16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                  className="rounded-2xl bg-card p-4 shadow-sm"
                >
                  <div className="flex gap-3">
                    <div className="mt-1 rounded-full bg-rose-soft p-2 text-rose-strong">
                      <Icon size={18} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-ink">{actionTypeLabel[action.type]}</h3>
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-semibold ${statusStyles[action.status]}`}
                        >
                          {action.status === "completed" && (
                            <CheckCircle2 className="mr-1 inline" size={12} />
                          )}
                          {actionStatusLabel[action.status]}
                        </span>
                      </div>

                      {description && (
                        <ReadAloudText
                          text={description}
                          leadIn={`${actionTypeLabel[action.type]}. ${actionStatusLabel[action.status]}.`}
                          className="mt-2 wrap-break-word leading-6 text-ink-muted"
                          buttonClassName="bg-rose-soft text-rose-strong hover:bg-rose-soft/70"
                        />
                      )}
                      <p className="mt-3 text-sm text-ink-subtle" suppressHydrationWarning>
                        {formatActionTime(action)}
                      </p>

                      {transcriptLines && (
                        <button
                          onClick={() =>
                            setOpenTranscript(isOpen ? null : action.id)
                          }
                          className="mt-4 flex items-center gap-2 text-sm font-semibold text-rose-strong hover:text-rose-strong-hover"
                        >
                          Exactly what was said, to whom
                          <ChevronDown
                            size={16}
                            className={`transition ${isOpen ? "rotate-180" : ""}`}
                          />
                        </button>
                      )}

                      {isOpen && transcriptLines && (
                        <div className="mt-3 space-y-3 rounded-xl bg-rose-soft/40 p-4 text-sm leading-6 text-ink-muted">
                          {transcriptLines.map((line, index) => (
                            <p key={index} className="wrap-break-word">
                              {line}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}
