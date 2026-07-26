"use client";

import { Square, Volume2 } from "lucide-react";
import { useReadAloud } from "@/lib/useReadAloud";

type ReadAloudTextProps = {
  text: string;
  leadIn?: string;
  className?: string;
  buttonClassName?: string;
};

export default function ReadAloudText({
  text,
  leadIn,
  className = "",
  buttonClassName = "",
}: ReadAloudTextProps) {
  const { isSpeaking, isSupported, activeWordIndex, toggle } = useReadAloud(text, leadIn);
  const words = text.split(" ");

  return (
    <div>
      <p className={className}>
        {words.map((word, index) => (
          <span
            key={index}
            className={index === activeWordIndex ? "-mx-0.5 rounded px-0.5 bg-ink/10" : undefined}
          >
            {word}
            {index < words.length - 1 ? " " : ""}
          </span>
        ))}
      </p>

      {isSupported && (
        <button
          type="button"
          onClick={toggle}
          aria-pressed={isSpeaking}
          aria-label={isSpeaking ? "Stop reading aloud" : "Read aloud"}
          className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-strong ${buttonClassName}`}
        >
          {isSpeaking ? <Square size={13} /> : <Volume2 size={14} />}
          {isSpeaking ? "Stop" : "Listen"}
        </button>
      )}
    </div>
  );
}
