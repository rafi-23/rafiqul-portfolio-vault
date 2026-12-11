"use client";

import { Sparkles, Waves } from "lucide-react";
import { useSyncExternalStore } from "react";

/** Number of fabric folds across the viewport. */
const CURTAIN_COLUMNS = 14;

export type CurtainIntensity = "vivid" | "calm";

const CURTAIN_STORAGE_KEY = "curtain-intensity";
const CURTAIN_CHANGE_EVENT = "curtain-intensity-change";

function readIntensity(): CurtainIntensity {
  try {
    const stored = window.localStorage.getItem(CURTAIN_STORAGE_KEY);
    if (stored === "vivid" || stored === "calm") {
      return stored;
    }
  } catch {
    // Storage unavailable — fall through to the default.
  }
  return "vivid";
}

function subscribe(onStoreChange: () => void): () => void {
  window.addEventListener(CURTAIN_CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(CURTAIN_CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function getServerSnapshot(): CurtainIntensity {
  return "vivid";
}

/**
 * Curtain intensity preference, persisted to localStorage and shared by
 * every subscriber (the root wrapper and any number of toggles) through
 * the same external-store pattern ThemeToggle uses.
 */
export function useCurtainIntensity(): readonly [CurtainIntensity, () => void] {
  const intensity = useSyncExternalStore(subscribe, readIntensity, getServerSnapshot);
  function toggle(): void {
    const next: CurtainIntensity = intensity === "vivid" ? "calm" : "vivid";
    try {
      window.localStorage.setItem(CURTAIN_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures; the event below still updates this session.
    }
    window.dispatchEvent(new Event(CURTAIN_CHANGE_EVENT));
  }
  return [intensity, toggle] as const;
}

interface CurtainToggleProps {
  /** `"dark"` renders light-on-obsidian (navbar); `"pill"` is the labelled light-surface pill. */
  readonly variant?: "pill" | "dark";
}

/** Switches between "Vivid Curtain" and "Calm Glow". State lives in aria-pressed (pressed = vivid). */
export function CurtainToggle({ variant = "pill" }: CurtainToggleProps) {
  const [intensity, toggle] = useCurtainIntensity();
  const vivid = intensity === "vivid";
  const label = vivid ? "Vivid Curtain" : "Calm Glow";
  const Icon = vivid ? Sparkles : Waves;

  if (variant === "dark") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-pressed={vivid}
        aria-label={`${label} — switch to ${vivid ? "calm" : "vivid"}`}
        title={label}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white"
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={vivid}
      className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-raised px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-track"
    >
      <Icon className="h-4 w-4 text-track-ink" aria-hidden="true" />
      {label}
      <span className="sr-only">(activate to switch to {vivid ? "Calm Glow" : "Vivid Curtain"})</span>
    </button>
  );
}

/**
 * Full-viewport animated backdrop, fixed behind all content. Colours and
 * orb positions follow the nearest `data-track` ancestor; intensity follows
 * the nearest `data-curtain` ancestor (see globals.css). Decorative only.
 */
export function BackgroundCurtain() {
  return (
    <div aria-hidden="true" className="curtain-layer pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="curtain-cols absolute">
        {Array.from({ length: CURTAIN_COLUMNS }, (_, i) => (
          <span key={i} className="curtain-col block" style={{ animationDelay: `calc(${i} * var(--fold-dur) / -6)` }} />
        ))}
      </div>
      <div className="curtain-sheen absolute inset-0" />
      <div className="curtain-orb curtain-orb-a absolute h-[46vmax] w-[46vmax]">
        <span className="block h-full w-full rounded-full bg-track/25 blur-[90px]" />
      </div>
      <div className="curtain-orb curtain-orb-b absolute h-[38vmax] w-[38vmax]">
        <span className="block h-full w-full rounded-full bg-track-2/20 blur-[90px]" style={{ animationDelay: "-6s" }} />
      </div>
      <div className="curtain-orb curtain-orb-c absolute h-[32vmax] w-[32vmax]">
        <span className="block h-full w-full rounded-full bg-brand/15 blur-[90px]" style={{ animationDelay: "-12s" }} />
      </div>
      {/* Valance: a soft darker band where the curtain "hangs". */}
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-foreground/[0.06] to-transparent" />
    </div>
  );
}
