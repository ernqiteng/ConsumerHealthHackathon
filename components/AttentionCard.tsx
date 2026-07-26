"use client";

import Link from "next/link";
import ReadAloudText from "@/components/ReadAloudText";

type AttentionCardProps = {
  language: string;
};

// Screen 1's attention prompt only — tapping through opens screen 2 as its
// own page (see p2&3.md Phase 5) rather than switching state on this card.
export default function AttentionCard({ language }: AttentionCardProps) {
  return (
    <section className="rounded-3xl bg-blue p-6 shadow-sm">
      <div className="flex gap-3">
        <span className="mt-1 text-2xl leading-none" aria-hidden>
          🌙
        </span>
        <div>
          <p className="text-sm font-semibold text-blue-ink">Kuno noticed</p>
          <h2 className="mt-1 text-2xl font-bold text-blue-ink">
            A few evening doses were missed
          </h2>
          <ReadAloudText
            text="No judgment—Kuno can help work out what got in the way and, if you want, take care of the practical next step."
            leadIn="Kuno noticed. A few evening doses were missed."
            className="mt-3 max-w-2xl leading-7 text-blue-ink/80"
            buttonClassName="bg-card text-blue-strong hover:bg-blue-soft"
          />
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href={`/checkin?lang=${encodeURIComponent(language)}`}
              className="inline-block rounded-full bg-blue-strong px-6 py-3 font-semibold text-white transition hover:bg-blue-strong-hover"
            >
              Start check-in
            </Link>
            <Link
              href={`/checkin?lang=${encodeURIComponent(language)}&mode=voice`}
              className="inline-block rounded-full bg-card px-6 py-3 font-semibold text-blue-strong shadow-sm transition hover:bg-blue-soft"
            >
              Talk with Kuno
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
