"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Radio, Terminal } from "lucide-react";
import type { TrackId } from "@/types/profile";
import { useHydrated, useMotionTiming } from "./useHydrated";

/*
 * Track-reactive decorative animation layer. Everything here is
 * `aria-hidden` ornament — no information lives only in these visuals.
 * Loops are pure CSS (`.trk-*` keyframes in globals.css), so they cost no
 * JS per frame and are switched off entirely under prefers-reduced-motion.
 * Colours come from `--track-accent` / `--track-accent-2`, which follow
 * the nearest `data-track` ancestor.
 *
 * Tech, Product & Data → telemetry: data streams, circuit traces, node pulses.
 * Events, Media & Leadership → PR/communications: signal ripples, outreach
 * network pulses, broadcast wave bars.
 */

type FxKind = "tech" | "pr";


// ---------------------------------------------------------------------------
// Tech primitives
// ---------------------------------------------------------------------------

// Literal class names (not inline `left:` styles) so positions survive
// the production CSP, which drops style attributes from server HTML.
const STREAM_COLUMNS = [
  "left-[4%]",
  "left-[11%]",
  "left-[19%]",
  "left-[27%]",
  "left-[34%]",
  "left-[66%]",
  "left-[73%]",
  "left-[81%]",
  "left-[88%]",
  "left-[95%]",
] as const;

function DataStreams({ dense = false }: { readonly dense?: boolean }) {
  const delay = useMotionTiming();
  const columns = dense ? STREAM_COLUMNS : STREAM_COLUMNS.filter((_, i) => i % 2 === 0);
  return (
    <>
      {columns.map((left, i) => (
        <span key={left} className={`absolute inset-y-0 w-px overflow-hidden bg-track/10 ${left}`}>
          <span
            className="trk-stream absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-transparent via-track to-transparent"
            style={delay((i * 0.37) % 3.2, { animationDuration: `${2.6 + (i % 4) * 0.5}s` })}
          />
        </span>
      ))}
    </>
  );
}

/** Circuit traces with running dashes and pulsing junction nodes. */
function CircuitTraces({ className }: { readonly className?: string }) {
  const delay = useMotionTiming();
  const paths = [
    "M0 40 H120 L150 70 H260",
    "M0 110 H80 L110 80 H200 L230 110 H300",
    "M0 170 H140 L170 140 H240",
    "M40 0 V30 L70 60 V200",
  ];
  const nodes: ReadonlyArray<readonly [number, number]> = [
    [260, 70],
    [200, 80],
    [300, 110],
    [240, 140],
    [70, 60],
    [150, 70],
  ];
  return (
    <svg viewBox="0 0 300 200" fill="none" className={className} preserveAspectRatio="xMidYMid meet">
      {paths.map((d, i) => (
        <g key={d}>
          <path d={d} stroke="var(--track-accent)" strokeOpacity={0.18} strokeWidth={1.5} />
          <path
            d={d}
            className="trk-dash"
            stroke={i % 2 === 0 ? "var(--track-accent)" : "var(--track-accent-2)"}
            strokeWidth={1.5}
            strokeLinecap="round"
            style={delay(i * 0.3)}
          />
        </g>
      ))}
      {nodes.map(([cx, cy], i) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r={3.5}
          className="trk-node"
          fill={i % 2 === 0 ? "var(--track-accent)" : "var(--track-accent-2)"}
          style={delay(i * 0.35)}
        />
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// PR / communications primitives
// ---------------------------------------------------------------------------

function SignalRipples({ className, rings = 4 }: { readonly className?: string; readonly rings?: number }) {
  const delay = useMotionTiming();
  const period = 3.6;
  return (
    <span className={`pointer-events-none absolute ${className ?? ""}`}>
      {Array.from({ length: rings }, (_, i) => (
        <span
          key={i}
          className={`trk-ripple absolute inset-0 rounded-full border-2 ${i % 2 === 0 ? "border-track" : "border-track-2"}`}
          style={delay((period / rings) * i)}
        />
      ))}
    </span>
  );
}

/** Hub-and-spoke "stakeholder" network: outreach pulses run hub → nodes. */
function OutreachNetwork({ className }: { readonly className?: string }) {
  const delay = useMotionTiming();
  const hub: readonly [number, number] = [150, 100];
  const nodes: ReadonlyArray<readonly [number, number]> = [
    [40, 40],
    [30, 130],
    [110, 180],
    [200, 175],
    [270, 120],
    [250, 30],
    [150, 20],
  ];
  return (
    <svg viewBox="0 0 300 200" fill="none" className={className} preserveAspectRatio="xMidYMid meet">
      {nodes.map(([x, y], i) => (
        <g key={`${x}-${y}`}>
          <line x1={hub[0]} y1={hub[1]} x2={x} y2={y} stroke="var(--track-accent)" strokeOpacity={0.18} strokeWidth={1.5} />
          <line
            x1={hub[0]}
            y1={hub[1]}
            x2={x}
            y2={y}
            className="trk-dash"
            stroke={i % 2 === 0 ? "var(--track-accent)" : "var(--track-accent-2)"}
            strokeWidth={1.5}
            strokeLinecap="round"
            style={delay(i * 0.22)}
          />
          <circle
            cx={x}
            cy={y}
            r={5}
            className="trk-node"
            fill={i % 2 === 0 ? "var(--track-accent-2)" : "var(--track-accent)"}
            style={delay(i * 0.3)}
          />
        </g>
      ))}
      <circle cx={hub[0]} cy={hub[1]} r={9} fill="var(--track-accent)" />
    </svg>
  );
}

function BroadcastBars({ count = 14, className }: { readonly count?: number; readonly className?: string }) {
  const delay = useMotionTiming();
  return (
    <span className={`flex items-end gap-[3px] ${className ?? ""}`}>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={`trk-bar block h-full w-[3px] rounded-full ${i % 3 === 0 ? "bg-track-2" : "bg-track"}`}
          style={delay(((i * 7) % count) * 0.08, { animationDuration: `${0.8 + (i % 5) * 0.12}s` })}
        />
      ))}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Composed pieces
// ---------------------------------------------------------------------------

export function TechRunningStage() {
  return (
    <div className="absolute inset-0">
      <DataStreams dense />
      <CircuitTraces className="absolute -left-10 top-24 hidden h-56 w-80 opacity-70 md:block" />
      <CircuitTraces className="absolute -right-10 top-40 hidden h-56 w-80 -scale-x-100 opacity-70 md:block" />
    </div>
  );
}

export function PrRunningStage() {
  return (
    <div className="absolute inset-0">
      <SignalRipples className="left-1/2 top-[13rem] h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 opacity-40" />
      <OutreachNetwork className="absolute -left-6 top-24 hidden h-56 w-80 opacity-70 md:block" />
      <OutreachNetwork className="absolute -right-6 top-40 hidden h-56 w-80 -scale-x-100 opacity-70 md:block" />
    </div>
  );
}

/** Full-bleed hero backdrop that cross-fades between track atmospheres. */
export function TrackBackdrop({ track }: { readonly track: TrackId }) {
  // Cross-fade only after hydration so no Framer style attributes are
  // server-rendered (the production CSP drops them).
  const hydrated = useHydrated();
  const scene = (
    <>
      {track === "tech-product-data" && <TechRunningStage />}
      {track === "events-media-leadership" && <PrRunningStage />}
      {track === "all" && (
        <>
          <div className="absolute inset-y-0 left-0 w-1/2 opacity-60 [mask-image:linear-gradient(to_right,black,transparent)]">
            <div data-track="tech-product-data" className="absolute inset-0">
              <TechRunningStage />
            </div>
          </div>
          <div className="absolute inset-y-0 right-0 w-1/2 opacity-60 [mask-image:linear-gradient(to_left,black,transparent)]">
            <div data-track="events-media-leadership" className="absolute inset-0">
              <PrRunningStage />
            </div>
          </div>
        </>
      )}
    </>
  );
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute left-1/2 top-0 h-[520px] w-[920px] -translate-x-1/2 rounded-full bg-track/20 blur-3xl transition-colors duration-700" />
      <div className="absolute -left-40 top-40 h-80 w-80 rounded-full bg-track-2/20 blur-3xl transition-colors duration-700" />
      {hydrated ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={track}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
          >
            {scene}
          </motion.div>
        </AnimatePresence>
      ) : (
        <div className="absolute inset-0">{scene}</div>
      )}
    </div>
  );
}

interface TrackTickerProps {
  readonly track: TrackId;
  readonly techItems: readonly string[];
  readonly prItems: readonly string[];
}

function TickerRow({ items, kind }: { readonly items: readonly string[]; readonly kind: FxKind | "mixed" }) {
  // Duplicated once so translateX(-50%) loops seamlessly.
  const doubled = [...items, ...items];
  return (
    <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
      <ul className="trk-marquee gap-8 pr-8">
        {doubled.map((item, i) => (
          <li key={`${item}-${i}`} className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            <span className="text-track" aria-hidden="true">
              {kind === "tech" || (kind === "mixed" && i % 2 === 0) ? "▸" : "●"}
            </span>
            <span className="text-white/80">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Running strip under the track switcher: a command/telemetry line for
 * Tech, an "on air" broadcast strip for Events/PR, and both interleaved
 * for All. The strings are built by the caller from real profile data.
 */
export function TrackTicker({ track, techItems, prItems }: TrackTickerProps) {
  const isTech = track === "tech-product-data";
  const isPr = track === "events-media-leadership";
  const items = isTech
    ? techItems
    : isPr
      ? prItems
      : techItems.flatMap((item, i) => (prItems[i] ? [item, prItems[i]] : [item]));

  return (
    <div
      aria-hidden="true"
      className="sc-obsidian flex h-11 w-full max-w-2xl items-center gap-3 overflow-hidden rounded-full border border-white/10 pl-2 pr-4 font-mono text-xs shadow-lg"
    >
      <span className="flex shrink-0 items-center gap-2 rounded-full bg-track px-3 py-1.5 font-semibold text-brand-foreground transition-colors duration-500">
        {isPr ? <Radio className="h-3.5 w-3.5" /> : <Terminal className="h-3.5 w-3.5" />}
        {isTech ? "LIVE · SYS" : isPr ? "ON AIR" : "LIVE"}
      </span>
      {isPr && <BroadcastBars count={10} className="h-4 shrink-0" />}
      <TickerRow items={items} kind={isTech ? "tech" : isPr ? "pr" : "mixed"} />
      {isTech && <span className="trk-caret h-4 w-2 shrink-0 bg-track" />}
    </div>
  );
}

/** Compact motif for a pillar card; `paused` freezes it when its track isn't in focus. */
export function PillarMotif({ kind, paused }: { readonly kind: FxKind; readonly paused: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative block h-24 w-full overflow-hidden rounded-[18px] border border-white/10 bg-black/30 ${paused ? "trk-paused opacity-60" : ""} transition-opacity duration-500`}
    >
      {kind === "tech" ? (
        <>
          <DataStreams />
          <CircuitTraces className="absolute inset-0 h-full w-full" />
        </>
      ) : (
        <>
          <SignalRipples className="left-[22%] top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2" rings={3} />
          <OutreachNetwork className="absolute inset-y-0 right-0 h-full w-2/3" />
          <BroadcastBars count={12} className="absolute bottom-3 left-4 h-8" />
        </>
      )}
    </span>
  );
}

/** Small pulsing dot for "live" indicators, coloured by the current track. */
export function LiveDot({ className }: { readonly className?: string }) {
  return <span aria-hidden="true" className={`trk-live-dot inline-block h-2 w-2 rounded-full bg-track ${className ?? ""}`} />;
}
