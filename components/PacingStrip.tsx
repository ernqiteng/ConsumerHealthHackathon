"use client";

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

type PacingStripProps = {
  // null while the real week is still loading — renders a skeleton.
  days: PacingDay[] | null;
  actions: Action[];
};

export default function PacingStrip({ days, actions }: PacingStripProps) {
  const rescheduleHappened = actions.some((a) => a.rescheduled_from);

  return (
    <section className="rounded-3xl bg-rose p-6 shadow-sm">
      <div className="mb-5 flex items-start justify-between">
        <div className="flex gap-3">
          <span className="mt-1 text-2xl leading-none" aria-hidden>
            🌸
          </span>
          <div>
            <p className="text-sm font-semibold text-rose-ink">Your pace this week</p>
            <h2 className="text-xl font-bold text-rose-ink">
              Kuno plans around your recovery
            </h2>
          </div>
        </div>
        <ShieldCheck className="text-rose-strong" />
      </div>

      {!days ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-7">
          {[0, 1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="min-h-36 animate-pulse rounded-2xl bg-white/35" />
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
                className={`min-h-36 rounded-2xl p-3 ${
                  day.protected ? "bg-white/70" : "bg-white/35"
                }`}
              >
                <p className="text-xs font-semibold text-rose-ink/70">{label}</p>
                <p className="mt-1 text-lg font-bold text-rose-ink">{date}</p>

                {day.protected && (
                  <div className="mt-4">
                    <p className="flex items-start gap-1 text-xs font-semibold text-rose-strong">
                      <ShieldCheck size={13} className="mt-0.5 shrink-0" />
                      Protected rest
                    </p>
                    <p className="mt-1 text-xs leading-4 text-ink-muted">
                      {day.reason}
                    </p>
                  </div>
                )}

                {movedFromHere && (
                  <div className="mt-4 rounded-2xl border border-dashed border-rose-strong/40 px-2 py-1.5 text-center text-xs text-rose-ink opacity-60 line-through">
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
                    className="mt-4 rounded-2xl bg-rose-strong px-3 py-2 text-center text-xs font-semibold text-white shadow-sm"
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
          className="mt-4 text-sm font-semibold text-rose-ink"
        >
          Moved off a protected rest day.
        </motion.p>
      )}
    </section>
  );
}
