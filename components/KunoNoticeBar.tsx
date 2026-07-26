import Link from "next/link";
import { ChevronRight, Mic, Sparkles } from "lucide-react";

type KunoNoticeBarProps = {
  language: string;
};

// Kuno's own entry point — deliberately not the Text/Call bars below, which
// stay Juno's untouched. Amber, contextual, only rendered once something's
// been flagged (see app/page.tsx). Never let this visually blend with the
// white Text/Call pills — that boundary is the point.
//
// Two entry points share the card: the main pill opens the typed check-in
// (Chat with Kuno), the circular mic button opens voice mode (Talk with
// Kuno, ?mode=voice) — same /checkin page and conversation either way.
export default function KunoNoticeBar({ language }: KunoNoticeBarProps) {
  return (
    <div className="mx-4 flex items-center gap-2 rounded-2xl border border-kuno-accent/25 bg-kuno-surface px-4 py-3 shadow-sm">
      <Link
        href={`/checkin?lang=${encodeURIComponent(language)}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl transition hover:bg-kuno-accent/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kuno-accent"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-kuno-accent/15 text-kuno-accent-deep">
          <Sparkles size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-kuno-accent-deep">Kuno noticed something</span>
          <span className="block truncate text-xs text-kuno-accent-deep/80">Tap to talk it through</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-kuno-accent-deep/60" />
      </Link>
      <Link
        href={`/checkin?mode=voice&lang=${encodeURIComponent(language)}`}
        aria-label="Talk with Kuno"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-kuno-accent text-white shadow-sm transition hover:bg-kuno-accent-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kuno-accent"
      >
        <Mic size={16} />
      </Link>
    </div>
  );
}
