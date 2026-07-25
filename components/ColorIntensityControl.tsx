"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";

const INTENSITY_STEPS = [
  { percent: 100, saturate: 1, brightness: 1 },
  { percent: 85, saturate: 0.85, brightness: 0.98 },
  { percent: 70, saturate: 0.7, brightness: 0.96 },
  { percent: 55, saturate: 0.55, brightness: 0.94 },
  { percent: 40, saturate: 0.4, brightness: 0.92 },
];
const DEFAULT_STEP_INDEX = 0;
const STORAGE_KEY = "kuno-color-intensity";

function applyIntensity(stepIndex: number) {
  const step = INTENSITY_STEPS[stepIndex];
  document.documentElement.style.setProperty("--color-saturate", String(step.saturate));
  document.documentElement.style.setProperty("--color-brightness", String(step.brightness));
}

export default function ColorIntensityControl() {
  const [stepIndex, setStepIndex] = useState(DEFAULT_STEP_INDEX);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const storedIndex = stored !== null ? Number(stored) : -1;
    if (storedIndex >= 0 && storedIndex < INTENSITY_STEPS.length) {
      setStepIndex(storedIndex);
    }
  }, []);

  const updateStep = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(INTENSITY_STEPS.length - 1, nextIndex));
    setStepIndex(clamped);
    applyIntensity(clamped);
    window.localStorage.setItem(STORAGE_KEY, String(clamped));
  };

  const step = INTENSITY_STEPS[stepIndex];

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-card-muted px-3 py-2">
      <span className="text-sm font-medium text-ink">Colour intensity</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => updateStep(stepIndex + 1)}
          disabled={stepIndex === INTENSITY_STEPS.length - 1}
          aria-label="Reduce colour intensity"
          className="flex h-8 w-8 items-center justify-center rounded-full text-ink transition hover:bg-card disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-strong"
        >
          <Minus size={14} />
        </button>
        <span
          className="min-w-11 text-center text-xs font-semibold text-ink-muted"
          aria-live="polite"
        >
          {step.percent}%
        </span>
        <button
          type="button"
          onClick={() => updateStep(stepIndex - 1)}
          disabled={stepIndex === 0}
          aria-label="Increase colour intensity"
          className="flex h-8 w-8 items-center justify-center rounded-full text-ink transition hover:bg-card disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-strong"
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}
