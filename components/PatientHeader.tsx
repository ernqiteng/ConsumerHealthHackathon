import Image from "next/image";
import { HeartPulse, Sparkles } from "lucide-react";

export default function PatientHeader() {
  return (
    <header className="relative flex flex-col gap-4 rounded-3xl bg-blue p-8 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:pr-40">
      <div className="flex gap-3">
        <span className="mt-1 text-2xl leading-none" aria-hidden>
          ⭐
        </span>
        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-juno-brand-strong">
            <Sparkles size={16} />
            Synced from Juno
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-blue-ink">Maya Chen</h1>

          <div className="mt-3 flex gap-2">
            <span className="rounded-full bg-white/60 px-3 py-1 text-sm font-medium text-blue-strong">
              POTS
            </span>
            <span className="rounded-full bg-white/60 px-3 py-1 text-sm font-medium text-blue-strong">
              Chronic fatigue
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-full bg-white/60 px-4 py-3 text-sm font-medium text-blue-strong">
        <HeartPulse size={20} />
        Last sync: just now
      </div>

      <div className="absolute -bottom-6 right-6 h-28 w-28 overflow-hidden rounded-full border-4 border-white bg-white shadow-lg sm:right-8 sm:h-32 sm:w-32">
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
