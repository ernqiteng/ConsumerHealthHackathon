import { HeartPulse, ShieldCheck, Sparkles } from "lucide-react";

const days = [
  { label: "Today", date: "25", protected: false },
  { label: "Sun", date: "26", protected: true },
  { label: "Mon", date: "27", protected: false },
  { label: "Tue", date: "28", protected: true },
  { label: "Wed", date: "29", protected: false },
  { label: "Thu", date: "30", protected: false },
  { label: "Fri", date: "31", protected: false },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f7f5f0] px-5 py-8 text-[#17211f] sm:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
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

        <section className="rounded-3xl border border-[#e4e1da] bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#26756b]">Your pace this week</p>
              <h2 className="text-xl font-semibold">Kuno plans around your recovery</h2>
            </div>
            <ShieldCheck className="text-[#b87825]" />
          </div>

          <div className="grid grid-cols-7 gap-2">
            {days.map((day) => (
              <div
                key={day.label}
                className={`min-h-28 rounded-2xl border p-3 ${
                  day.protected
                    ? "border-[#edcf9c] bg-[#fff4df]"
                    : "border-[#e6e5e1] bg-[#fafaf8]"
                }`}
              >
                <p className="text-xs font-medium text-[#66706d]">{day.label}</p>
                <p className="mt-1 text-lg font-semibold">{day.date}</p>
                {day.protected && (
                  <p className="mt-4 text-xs font-medium text-[#a76618]">
                    Protected rest
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-[#c8dfd9] bg-[#eaf5f1] p-6 shadow-sm">
          <p className="text-sm font-medium text-[#26756b]">Kuno noticed</p>
          <h2 className="mt-1 text-2xl font-semibold">
            A few evening doses were missed
          </h2>
          <p className="mt-3 max-w-2xl leading-7 text-[#3d5751]">
            No judgment—Kuno can help work out what got in the way and, if you
            want, take care of the practical next step.
          </p>
          <button className="mt-5 rounded-xl bg-[#17685f] px-5 py-3 font-medium text-white transition hover:bg-[#10554e]">
            Start check-in
          </button>
        </section>

        <section className="rounded-3xl border border-[#e4e1da] bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-[#26756b]">Confirmation trail</p>
          <h2 className="mt-1 text-xl font-semibold">Nothing to confirm yet</h2>
          <p className="mt-2 text-[#66706d]">
            Kuno only acts when there&apos;s something worth doing.
          </p>
        </section>
      </div>
    </main>
  );
}