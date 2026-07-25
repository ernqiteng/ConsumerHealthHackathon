import { HeartPulse, Sparkles } from "lucide-react";
import type { Patient } from "@/lib/types";

type PatientHeaderProps = {
  patient: Patient;
};

export default function PatientHeader({ patient }: PatientHeaderProps) {
  return (
    <header className="flex flex-col gap-4 rounded-3xl border border-card-border bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="mb-2 flex items-center gap-2 text-sm font-medium text-accent-ink">
          <Sparkles size={16} />
          Synced from Juno
        </p>

        <h1 className="text-3xl font-semibold tracking-tight">{patient.name}</h1>

        <div className="mt-3 flex flex-wrap gap-2">
          {patient.conditions.map((condition) => (
            <span
              key={condition}
              className="rounded-full bg-accent-tint px-3 py-1 text-sm text-accent-strong"
            >
              {condition}
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-2xl bg-accent-tint px-4 py-3 text-sm text-accent-ink">
        <HeartPulse size={20} />
        Last sync: just now
      </div>
    </header>
  );
}
