// The signature element shared by screens 2 & 3 (docs/ui-brief-v2.md) — one
// consistent side/bubble mechanic so the call log reads as "the same
// trustworthy transcription," not a new component. Kuno is always left/card,
// the other party (patient or receptionist) is always right/kuno-accent.
type TranscriptBubbleProps = {
  side: "left" | "right";
  label?: string;
  children: React.ReactNode;
};

export default function TranscriptBubble({ side, label, children }: TranscriptBubbleProps) {
  const isLeft = side === "left";
  return (
    <div className={`flex ${isLeft ? "justify-start" : "justify-end"}`}>
      <div
        className={
          isLeft
            ? "w-fit max-w-[80%] rounded-2xl bg-card p-4 leading-7 text-ink shadow-sm"
            : "w-fit max-w-[80%] rounded-2xl bg-kuno-accent px-4 py-3 leading-7 text-white shadow-sm"
        }
      >
        {label && (
          <p
            className={`mb-1 text-xs font-semibold ${
              isLeft ? "text-kuno-accent-deep" : "text-white/70"
            }`}
          >
            {label}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}
