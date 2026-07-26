import { HeartPulse, Sparkles } from "lucide-react";
import { CHECKIN_LANGUAGES } from "@/lib/languages";

type PatientHeaderProps = {
  patientName?: string;
  conditions?: string[];
  language: string;
  onLanguageChange: (code: string) => void;
};

export default function PatientHeader({
  patientName = "Patient",
  conditions = [],
  language,
  onLanguageChange,
}: PatientHeaderProps) {
  return (
    <header className="flex flex-col gap-4 rounded-3xl border border-card-border bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="mb-2 flex items-center gap-2 text-sm font-medium text-accent-ink">
          <Sparkles size={16} />
          Synced from Juno
        </p>

        <h1 className="text-3xl font-semibold tracking-tight">{patientName}</h1>

        <div className="mt-3 flex flex-wrap gap-2">
          {conditions.map((condition) => (
            <span
              key={condition}
              className="rounded-full bg-accent-tint px-3 py-1 text-sm capitalize text-accent-strong"
            >
              {condition}
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 rounded-2xl border border-card-border bg-card px-3 py-2 text-sm text-ink-muted">
          Check-in language
          <select
            value={language}
            onChange={(event) => onLanguageChange(event.target.value)}
            className="bg-transparent font-medium text-ink focus:outline-none"
          >
            {CHECKIN_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-3 rounded-2xl bg-accent-tint px-4 py-3 text-sm text-accent-ink">
          <HeartPulse size={20} />
          Last sync: just now
        </div>
      </div>
    </header>
  );
}
