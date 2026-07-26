import { Flame, Gift, Settings, Trophy } from "lucide-react";

type GamificationRowProps = {
  // Updated-state signal (todo.md item 4 / ui-brief-v2): a badge appears in
  // this same top row once Kuno has closed the loop — reuses the gift icon's
  // slot rather than adding a new element.
  showUpdateBadge?: boolean;
};

// Top gamification strip — visual authenticity only, recreated from the real
// Juno Home. None of trophy/streak/tasks/gift/gear need to be functional.
export default function GamificationRow({ showUpdateBadge = false }: GamificationRowProps) {
  return (
    <div className="flex items-center gap-3 px-4 pt-3">
      <div className="relative">
        <Trophy size={26} className="text-amber-500" fill="currentColor" strokeWidth={1.5} />
        <span className="absolute -bottom-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[10px] font-bold text-white">
          1
        </span>
      </div>

      <div className="relative">
        <Flame size={26} className="text-orange-500" fill="currentColor" strokeWidth={1.5} />
        <span className="absolute -bottom-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[10px] font-bold text-white">
          0
        </span>
      </div>

      <div className="rounded-full bg-white/90 px-4 py-1.5 text-sm font-bold text-ink shadow-sm">
        Tasks 0/4
      </div>

      <div className="ml-auto flex items-center gap-3">
        <div className="relative">
          <Gift size={24} className="text-rose-500" strokeWidth={1.75} />
          {showUpdateBadge && (
            <span
              className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-kuno-accent ring-2 ring-white"
              aria-label="1 update"
              role="status"
            />
          )}
        </div>
        <Settings size={22} className="text-ink-subtle" strokeWidth={1.75} />
      </div>
    </div>
  );
}
