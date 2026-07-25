import { HeartPulse, Sparkles } from "lucide-react";

export default function PatientHeader() {
  return (
    <header className="flex flex-col gap-4 rounded-3xl border border-[#e4e1da] bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="mb-2 flex items-center gap-2 text-sm font-medium text-[#26756b]">
          <Sparkles size={16} />
          Synced from Juno
        </p>

        <h1 className="text-3xl font-semibold tracking-tight">Maya Chen</h1>

        <div className="mt-3 flex gap-2">
          <span className="rounded-full bg-[#e5f3ef] px-3 py-1 text-sm text-[#1c665d]">
            POTS
          </span>
          <span className="rounded-full bg-[#e5f3ef] px-3 py-1 text-sm text-[#1c665d]">
            Chronic fatigue
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-2xl bg-[#eff6f3] px-4 py-3 text-sm text-[#39736a]">
        <HeartPulse size={20} />
        Last sync: just now
      </div>
    </header>
  );
}