import { Activity, Home, Pill, BatteryMedium, Users, type LucideIcon } from "lucide-react";

const TABS: { label: string; icon: LucideIcon }[] = [
  { label: "Home", icon: Home },
  { label: "Symptoms", icon: Activity },
  { label: "Meds", icon: Pill },
  { label: "Pace", icon: BatteryMedium },
  { label: "Community", icon: Users },
];

// Illusion of a fuller 5-tab app at zero build cost — only Home is real.
// The other four look tappable (hover/press styling) but don't route
// anywhere; no click handler beyond the harmless :active press state.
export default function BottomNav() {
  return (
    <nav className="flex items-center justify-around border-t border-black/5 bg-white px-2 py-2.5">
      {TABS.map(({ label, icon: Icon }) => {
        const active = label === "Home";
        return (
          <button
            key={label}
            type="button"
            aria-current={active ? "page" : undefined}
            className={`flex flex-col items-center gap-1 rounded-xl px-3 py-1 transition active:scale-95 active:bg-black/5 ${
              active ? "text-blue-strong" : "text-ink-subtle"
            }`}
          >
            <Icon size={22} strokeWidth={active ? 2.25 : 1.75} />
            <span className={`text-[11px] ${active ? "font-bold" : "font-medium"}`}>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
