import { CalendarCheck, ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import type { Action, PacingDay } from "@/lib/types";
import { actionTypeLabel } from "@/lib/actionLabels";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatDay(dateStr: string, isToday: boolean) {
  const parsed = new Date(`${dateStr}T00:00:00`);
  return {
    label: isToday ? "Today" : WEEKDAY_LABELS[parsed.getDay()],
    date: parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
  };
}

type TodaysPlanCardProps = {
  // null while the real week is still loading.
  days: PacingDay[] | null;
  actions: Action[];
};

// The real Pace tab's list concept ("today's plan" — spoon-theory energy,
// scheduled activities), pulled inline onto Home as a compact widget rather
// than a separate screen (todo.md item 4). Opening state shows the week
// quietly; once Kuno books something, that entry appears here, placed
// sensibly relative to whatever's already listed — this contrast is the
// whole demo's closing beat.
export default function TodaysPlanCard({ days, actions }: TodaysPlanCardProps) {
  const entries = days
    ?.map((day, index) => {
      const isToday = index === 0;
      // Include "completed" — that's the whole point of this pill (see the
      // comment above): it's meant to persist as "Kuno booked this" once the
      // call is done, not disappear at the exact moment it should land.
      // "handed_back"/"failed" are excluded because neither ever resulted in
      // an actual booking on this date.
      const bookedHere = actions.find(
        (a) => a.scheduled_for === day.date && a.status !== "handed_back" && a.status !== "failed",
      );
      if (!day.protected && !bookedHere) return null;
      return { day, isToday, bookedHere };
    })
    .filter((e): e is NonNullable<typeof e> => e !== null);

  return (
    <section className="rounded-3xl bg-green p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-green-ink">Today&apos;s plan</p>
          <h2 className="text-lg font-bold text-green-ink">Pace, at a glance</h2>
        </div>
        <div className="flex items-center gap-1.5 rounded-full bg-white/70 px-1 py-1 text-green-ink">
          <span className="rounded-full p-1.5" aria-hidden>
            <ChevronLeft size={14} />
          </span>
          <span className="px-1 text-xs font-bold">Today</span>
          <span className="rounded-full p-1.5" aria-hidden>
            <ChevronRight size={14} />
          </span>
        </div>
      </div>

      {!days ? (
        <div className="h-16 animate-pulse rounded-2xl bg-white/40" />
      ) : entries && entries.length > 0 ? (
        <div className="space-y-2">
          {entries.map(({ day, isToday, bookedHere }) => {
            const { label, date } = formatDay(day.date, isToday);
            return (
              <div key={day.id} className="space-y-2">
                {day.protected && (
                  <div className="flex items-center gap-3 rounded-2xl bg-white/70 px-4 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-soft text-green-strong">
                      <ShieldCheck size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-green-ink">
                        {label} · {date} — Protected rest
                      </p>
                      {day.reason && (
                        <p className="truncate text-xs text-ink-muted">{day.reason}</p>
                      )}
                    </div>
                  </div>
                )}

                {bookedHere && (
                  <div className="flex items-center gap-3 rounded-2xl border border-kuno-accent/25 bg-kuno-surface px-4 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-kuno-accent/15 text-kuno-accent-deep">
                      <CalendarCheck size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-kuno-accent-deep">
                        {label} · {date} — {actionTypeLabel[bookedHere.type]}
                      </p>
                      <p className="text-xs font-bold text-kuno-accent-deep/80">Booked by Kuno</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="rounded-2xl bg-white/40 px-4 py-4 text-sm text-green-ink/70">
          Nothing unusual this week.
        </p>
      )}
    </section>
  );
}
