"use client";

import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";

const pacingDays = [
  { label: "Today", date: "25", protected: false },
  {
    label: "Sun",
    date: "26",
    protected: true,
    reason: "Post-flare recovery — Juno pacing",
    movedFrom: true,
  },
  { label: "Mon", date: "27", protected: false, action: true },
  {
    label: "Tue",
    date: "28",
    protected: true,
    reason: "Low HRV — Garmin sync",
  },
  { label: "Wed", date: "29", protected: false },
  { label: "Thu", date: "30", protected: false },
  { label: "Fri", date: "31", protected: false },
];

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
        {pacingDays.map((day) => (
          <div
            key={day.label}
            className={`min-h-36 rounded-2xl border p-3 ${
              day.protected
                ? "border-[#edcf9c] bg-[#fff4df]"
                : "border-[#e6e5e1] bg-[#fafaf8]"
            }`}
          >
            <p className="text-xs font-medium text-[#66706d]">{day.label}</p>
            <p className="mt-1 text-lg font-semibold">{day.date}</p>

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

            {day.movedFrom && (
              <div className="mt-4 rounded-lg border border-dashed border-[#d6a45e] px-2 py-1 text-xs text-[#9b6a2f] opacity-60 line-through">
                Prescription call
              </div>
            )}

            {day.action && (
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.45 }}
                className="mt-4 rounded-lg bg-[#17685f] px-2 py-2 text-xs font-medium text-white shadow-sm"
              >
                Prescription call
              </motion.div>
            )}
          </div>
        ))}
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