"use client";

import { useEffect, useRef, useState } from "react";
import { Accessibility, X } from "lucide-react";
import ColorIntensityControl from "@/components/ColorIntensityControl";
import FontSizeControl from "@/components/FontSizeControl";

export default function AccessibilityPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="fixed bottom-24 left-5 z-50 flex flex-col items-start gap-3">
      {isOpen && (
        <div
          role="dialog"
          aria-label="Accessibility settings"
          className="w-72 rounded-2xl bg-card p-4 shadow-lg ring-1 ring-card-border"
        >
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-bold text-ink">Accessibility</p>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close accessibility settings"
              className="flex h-7 w-7 items-center justify-center rounded-full text-ink-subtle transition hover:bg-card-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-strong"
            >
              <X size={14} />
            </button>
          </div>
          <div className="space-y-2">
            <FontSizeControl />
            <ColorIntensityControl />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-expanded={isOpen}
        aria-label="Accessibility settings"
        className="flex h-12 w-12 items-center justify-center rounded-full bg-card text-ink shadow-lg ring-1 ring-card-border transition hover:bg-card-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-strong"
      >
        <Accessibility size={22} />
      </button>
    </div>
  );
}
