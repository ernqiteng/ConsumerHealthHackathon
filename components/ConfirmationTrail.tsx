"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, ChevronDown } from "lucide-react";
import type { Action } from "@/lib/types";
import { actionTypeIcon, actionTypeLabel, actionStatusLabel } from "@/lib/actionLabels";

type ConfirmationTrailProps = {
  actions: Action[];
};

const statusStyles: Record<Action["status"], string> = {
  proposed: "bg-[#f1f0ec] text-ink-muted",
  scheduled: "bg-accent-tint text-accent-ink",
  calling: "bg-accent-tint text-accent",
  completed: "bg-accent-tint text-accent",
  handed_back: "bg-juno-tint text-juno",
  failed: "bg-danger-tint text-danger",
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
    <section className="rounded-3xl border border-card-border bg-card p-6 shadow-sm">
      <p className="text-sm font-medium text-accent-ink">Confirmation trail</p>
      <h2 className="mt-1 text-xl font-semibold">What Kuno has done</h2>
      <p className="mt-2 text-ink-muted">
        Every action is visible, reviewable, and confirmed.
      </p>

      {actions.length === 0 ? (
        <p className="mt-6 text-ink-muted">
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
                  className="rounded-2xl border border-card-muted-border bg-card-muted p-4"
                >
                  <div className="flex gap-3">
                    <div className="mt-1 rounded-full bg-accent-tint p-2 text-accent">
                      <Icon size={18} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{actionTypeLabel[action.type]}</h3>
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-medium ${statusStyles[action.status]}`}
                        >
                          {action.status === "completed" && (
                            <CheckCircle2 className="mr-1 inline" size={12} />
                          )}
                          {actionStatusLabel[action.status]}
                        </span>
                      </div>

                      {description && (
                        <p className="mt-2 leading-6 text-ink-muted">{description}</p>
                      )}
                      <p className="mt-3 text-sm text-ink-subtle" suppressHydrationWarning>
                        {formatActionTime(action)}
                      </p>

                      {transcriptLines && (
                        <button
                          onClick={() =>
                            setOpenTranscript(isOpen ? null : action.id)
                          }
                          className="mt-4 flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-strong"
                        >
                          Exactly what was said, to whom
                          <ChevronDown
                            size={16}
                            className={`transition ${isOpen ? "rotate-180" : ""}`}
                          />
                        </button>
                      )}

                      {isOpen && transcriptLines && (
                        <div className="mt-3 space-y-3 rounded-xl border border-accent-border bg-white p-4 text-sm leading-6 text-ink-muted">
                          {transcriptLines.map((line, index) => (
                            <p key={index}>{line}</p>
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
