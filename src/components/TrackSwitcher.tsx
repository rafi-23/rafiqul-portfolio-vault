"use client";

import { motion } from "framer-motion";
import { trackTransition } from "@/lib/motion";
import type { RoleTrack, TrackId } from "@/types/profile";

interface TrackSwitcherProps {
  readonly tracks: readonly RoleTrack[];
  readonly value: TrackId;
  readonly onChange: (next: TrackId) => void;
}

export function TrackSwitcher({ tracks, value, onChange }: TrackSwitcherProps) {
  return (
    <div role="tablist" aria-label="Filter by role track" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-border bg-surface-raised p-1 shadow-sm">
      {tracks.map((track) => {
        const active = track.id === value;
        return (
          <button
            key={track.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(track.id)}
            className="relative shrink-0 rounded-full px-4 py-2 text-[0.8125rem] font-semibold whitespace-nowrap transition-colors"
          >
            {active && (
              <motion.span
                layoutId="track-switcher-pill"
                className="absolute inset-0 rounded-full bg-foreground"
                transition={trackTransition}
              />
            )}
            <span className={`relative z-10 ${active ? "text-background" : "text-muted hover:text-foreground"}`}>
              {track.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
