"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import type { Action, PacingDay } from "@/lib/types";
import { actionTypeLabel } from "@/lib/actionLabels";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatDay(dateStr: string, isToday: boolean) {
  const parsed = new Date(`${dateStr}T00:00:00`);
  return {
    label: isToday ? "Today" : WEEKDAY_LABELS[parsed.getDay()],
    date: String(parsed.getDate()),
  };
}

function dayOffset(startStr: string, n: number) {
  const d = new Date(`${startStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

type PacingStripProps = {
  patientId: string | null;
};

export default function PacingStrip({ patientId }: PacingStripProps) {
  const [days, setDays] = useState<PacingDay[] | null>(null);
  const [actions, setActions] = useState<Action[]>([]);

  useEffect(() => {
    if (!patientId) return;
    let cancelled = false;

    fetch(`/api/pacing-week?patientId=${encodeURIComponent(patientId)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((data: { days: PacingDay[]; actions: Action[]; start: string }) => {
        if (cancelled) return;
        // The DB may not have a row for every day of the week — a missing
        // date means "open" (same rule /api/pacing-window applies), so
        // synthesize the full 7-day window and overlay the real rows.
        const byDate = new Map(data.days.map((d) => [d.date, d]));
        const week: PacingDay[] = [0, 1, 2, 3, 4, 5, 6].map((n) => {
          const date = dayOffset(data.start, n);
          return (
            byDate.get(date) ?? {
              id: `open-${date}`,
              patient_id: patientId,
              date,
              protected: false,
              reason: null,
            }
          );
        });
        setDays(week);
        setActions(data.actions);
      })
      .catch(() => {
        // Leave days null — the strip shows its loading state rather than
        // silently rendering fake data.
      });

    return () => {
      cancelled = true;
    };
  }, [patientId]);

  const rescheduleHappened = actions.some((a) => a.rescheduled_from);

  return (
    <section className="rounded-3xl border border-card-border bg-card p-6 shadow-sm">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-accent-ink">Your pace this week</p>
          <h2 className="text-xl font-semibold">
            Kuno plans around your recovery
          </h2>
        </div>
        <ShieldCheck className="text-protected" />
      </div>

      {!days ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-7">
          {[0, 1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="min-h-36 animate-pulse rounded-2xl border border-card-muted-border bg-[#fafaf8]"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-7">
          {days.map((day, index) => {
            const { label, date } = formatDay(day.date, index === 0);
            const actionHere = actions.find((a) => a.scheduled_for === day.date && a.status !== "completed");
            const movedFromHere = actions.find((a) => a.rescheduled_from === day.date);

            const originIndex = actionHere?.rescheduled_from
              ? days.findIndex((d) => d.date === actionHere.rescheduled_from)
              : -1;
            const columnsTravelled = originIndex >= 0 ? originIndex - index : 0;

            return (
              <div
                key={day.id}
                className={`min-h-36 rounded-2xl border p-3 ${
                  day.protected
                    ? "border-protected-border bg-protected-tint"
                    : "border-card-muted-border bg-[#fafaf8]"
                }`}
              >
                <p className="text-xs font-medium text-ink-muted">{label}</p>
                <p className="mt-1 text-lg font-semibold">{date}</p>

                {day.protected && (
                  <div className="mt-4">
                    <p className="flex items-center gap-1 text-xs font-medium text-protected-ink">
                      <ShieldCheck size={13} />
                      Protected rest
                    </p>
                    <p className="mt-1 text-xs leading-4 text-protected-ink">
                      {day.reason}
                    </p>
                  </div>
                )}

                {movedFromHere && (
                  <div className="mt-4 rounded-lg border border-dashed border-protected-border px-2 py-1 text-xs text-protected-ink opacity-60 line-through">
                    {actionTypeLabel[movedFromHere.type]}
                  </div>
                )}

                {actionHere && (
                  <motion.div
                    key={actionHere.id}
                    initial={{
                      opacity: 0,
                      x: columnsTravelled !== 0 ? `${columnsTravelled * 100}%` : 0,
                      y: columnsTravelled !== 0 ? 0 : 14,
                    }}
                    animate={{ opacity: 1, x: 0, y: 0 }}
                    transition={{ delay: 0.6, duration: 0.7, ease: "easeInOut" }}
                    className="mt-4 rounded-lg bg-accent px-2 py-2 text-xs font-medium text-white shadow-sm"
                  >
                    {actionTypeLabel[actionHere.type]}
                  </motion.div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {rescheduleHappened && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.1 }}
          className="mt-4 text-sm font-medium text-accent-ink"
        >
          Moved off a protected rest day.
        </motion.p>
      )}
    </section>
  );
}
