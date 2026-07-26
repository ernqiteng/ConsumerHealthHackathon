import Image from "next/image";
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
    <header className="relative flex flex-col gap-4 rounded-3xl bg-blue p-6 pb-16 shadow-sm sm:p-8 sm:pb-8 sm:pr-44">
      <div className="flex gap-3">
        <span className="mt-1 text-2xl leading-none" aria-hidden>
          ⭐
        </span>
        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-juno-brand-strong">
            <Sparkles size={16} />
            Synced from Juno
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-blue-ink">{patientName}</h1>

          <div className="mt-3 flex flex-wrap gap-2">
            {conditions.map((condition) => (
              <span
                key={condition}
                className="rounded-full bg-white/60 px-3 py-1 text-sm font-medium capitalize text-blue-strong"
              >
                {condition}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 rounded-full bg-white/60 px-4 py-2.5 text-sm font-medium text-blue-strong">
          Language
          <select
            value={language}
            onChange={(event) => onLanguageChange(event.target.value)}
            className="bg-transparent font-semibold text-blue-ink focus:outline-none"
          >
            {CHECKIN_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-2 rounded-full bg-white/60 px-4 py-2.5 text-sm font-medium text-blue-strong">
          <HeartPulse size={18} />
          Last sync: just now
        </div>
      </div>

      <div className="absolute -bottom-6 right-5 h-24 w-24 overflow-hidden rounded-full border-4 border-white bg-white shadow-lg sm:right-8 sm:h-32 sm:w-32">
        <Image
          src="/mascot.jpg"
          alt="Kuno's Juno companion"
          fill
          className="object-cover"
          sizes="128px"
        />
      </div>
    </header>
  );
}
