"use client";

import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { mockActions, mockPacingSchedule } from "@/lib/mocks";
import { actionTypeLabel } from "@/lib/actionLabels";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatDay(dateStr: string, isToday: boolean) {
  const parsed = new Date(`${dateStr}T00:00:00`);
  return {
    label: isToday ? "Today" : WEEKDAY_LABELS[parsed.getDay()],
    date: String(parsed.getDate()),
  };
}

export default function PacingStrip() {
  return (
    <section className="rounded-3xl border border-[#e4e1da] bg-white p-6 shadow-sm">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-[#26756b]">Your pace this week</p>
          <h2 className="text-xl font-semibold">
            Kuno plans around your recovery
          </h2>
        </div>
        <ShieldCheck className="text-[#b87825]" />
      </div>

      <div className="grid grid-cols-7 gap-2">
        {mockPacingSchedule.map((day, index) => {
          const { label, date } = formatDay(day.date, index === 0);
          const actionHere = mockActions.find((a) => a.scheduled_for === day.date);
          const movedFromHere = mockActions.find((a) => a.rescheduled_from === day.date);

          return (
            <div
              key={day.id}
              className={`min-h-36 rounded-2xl border p-3 ${
                day.protected
                  ? "border-[#edcf9c] bg-[#fff4df]"
                  : "border-[#e6e5e1] bg-[#fafaf8]"
              }`}
            >
              <p className="text-xs font-medium text-[#66706d]">{label}</p>
              <p className="mt-1 text-lg font-semibold">{date}</p>

              {day.protected && (
                <div className="mt-4">
                  <p className="flex items-center gap-1 text-xs font-medium text-[#a76618]">
                    <ShieldCheck size={13} />
                    Protected rest
                  </p>
                  <p className="mt-1 text-xs leading-4 text-[#9b6a2f]">
                    {day.reason}
                  </p>
                </div>
              )}

              {movedFromHere && (
                <div className="mt-4 rounded-lg border border-dashed border-[#d6a45e] px-2 py-1 text-xs text-[#9b6a2f] opacity-60 line-through">
                  {actionTypeLabel[movedFromHere.type]}
                </div>
              )}

              {actionHere && (
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4, duration: 0.45 }}
                  className="mt-4 rounded-lg bg-[#17685f] px-2 py-2 text-xs font-medium text-white shadow-sm"
                >
                  {actionTypeLabel[actionHere.type]}
                </motion.div>
              )}
            </div>
          );
        })}
      </div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
        className="mt-4 text-sm font-medium text-[#26756b]"
      >
        Moved off a protected rest day.
      </motion.p>
    </section>
  );
}
