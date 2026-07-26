"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";

const FONT_SCALE_STEPS = [0.875, 1, 1.125, 1.25, 1.375, 1.5];
const DEFAULT_STEP_INDEX = FONT_SCALE_STEPS.indexOf(1);
const STORAGE_KEY = "kuno-font-scale";

function applyFontScale(scale: number) {
  document.documentElement.style.setProperty("--font-scale", String(scale));
}

export default function FontSizeControl() {
  const [stepIndex, setStepIndex] = useState(DEFAULT_STEP_INDEX);

  useEffect(() => {
    const stored = Number(window.localStorage.getItem(STORAGE_KEY));
    const storedIndex = FONT_SCALE_STEPS.indexOf(stored);
    if (storedIndex !== -1) setStepIndex(storedIndex);
  }, []);

  const updateStep = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(FONT_SCALE_STEPS.length - 1, nextIndex));
    setStepIndex(clamped);

    const scale = FONT_SCALE_STEPS[clamped];
    applyFontScale(scale);
    window.localStorage.setItem(STORAGE_KEY, String(scale));
  };

  const scale = FONT_SCALE_STEPS[stepIndex];

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-card-muted px-3 py-2">
      <span className="text-sm font-medium text-ink">Text size</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => updateStep(stepIndex - 1)}
          disabled={stepIndex === 0}
          aria-label="Decrease text size"
          className="flex h-8 w-8 items-center justify-center rounded-full text-ink transition hover:bg-card disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-strong"
        >
          <Minus size={14} />
        </button>
        <span
          className="min-w-11 text-center text-xs font-semibold text-ink-muted"
          aria-live="polite"
        >
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => updateStep(stepIndex + 1)}
          disabled={stepIndex === FONT_SCALE_STEPS.length - 1}
          aria-label="Increase text size"
          className="flex h-8 w-8 items-center justify-center rounded-full text-ink transition hover:bg-card disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-strong"
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}
