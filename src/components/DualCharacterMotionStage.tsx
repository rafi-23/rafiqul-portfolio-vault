"use client";

import { Code2, Megaphone } from "lucide-react";
import { PR_TICKER, STAGE_COPY, TECH_TICKER } from "@/data/reelCopy";
import { useId } from "react";
import type { RoleTrack, TrackId } from "@/types/profile";
import { PR_FLOWS, TECH_FLOWS } from "@/data/inspectorFlows";
import { CurtainToggle } from "./BackgroundCurtain";
import { DeskInspector } from "./DeskInspector";
import { useProfileData } from "./ProfileDataContext";
import { LiveDot } from "./TrackFx";
import { useMotionTiming } from "./useHydrated";

/*
 * Two original, geometric SVG characters animated purely with CSS
 * (`.stg-*` keyframes in globals.css) — no per-frame JS, and every loop
 * is removed under prefers-reduced-motion, leaving a clean static pose.
 * The scenes are decorative (`aria-hidden`); each panel's caption and
 * button carry the meaning in text.
 */

const SKIN = "#b8794b";
const HAIR = "#2a1d16";
const ACCENT = "var(--track-accent)";
const ACCENT_2 = "var(--track-accent-2)";


function TechCoderScene() {
  const d = useMotionTiming();
  const clipId = `stg-screen-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const codeLines = [70, 46, 92, 58, 34, 80, 64, 50];
  const chips = STAGE_COPY.tech.chips;
  return (
    <svg viewBox="0 0 360 260" className="h-auto w-full" fill="none">
      <defs>
        <clipPath id={clipId}>
          <rect x="152" y="50" width="146" height="92" rx="5" />
        </clipPath>
      </defs>

      {/* Telemetry sparkline + rising QA/automation chips */}
      <polyline
        points="18,44 34,36 48,40 62,24 78,30 92,16 108,22 124,12"
        className="stg-spark"
        stroke={ACCENT}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text x="18" y="60" fontSize="8" fontFamily="monospace" fill="rgb(255 255 255 / 0.55)">
        n8n · telemetry ▸ live
      </text>
      {chips.map((chip, i) => (
        <g key={chip} className="stg-key" style={d(i * 0.3)}>
          <rect x="308" y={50 + i * 24} width="48" height="16" rx="8" fill="rgb(255 255 255 / 0.08)" stroke={i % 2 ? ACCENT_2 : ACCENT} />
          <text x="332" y={61 + i * 24} fontSize="6.5" fontFamily="monospace" fill="white" textAnchor="middle">
            {chip}
          </text>
        </g>
      ))}

      {/* Floor + desk */}
      <ellipse cx="180" cy="242" rx="160" ry="10" fill="rgb(255 255 255 / 0.05)" />
      <rect x="112" y="170" width="236" height="9" rx="4" fill="#3a3a3a" />
      <rect x="130" y="179" width="7" height="58" fill="#2e2e2e" />
      <rect x="322" y="179" width="7" height="58" fill="#2e2e2e" />

      {/* Monitor with scrolling code */}
      <rect x="146" y="44" width="158" height="104" rx="9" fill="#0b0b0b" stroke={ACCENT} strokeWidth="2" />
      <g clipPath={`url(#${clipId})`}>
        <g className="stg-part stg-code">
          {[...codeLines, ...codeLines, ...codeLines].map((width, i) => (
            <rect
              key={i}
              x={160 + (i % 3) * 8}
              y={58 + i * 12}
              width={width}
              height="5"
              rx="2.5"
              fill={i % 3 === 0 ? ACCENT : i % 3 === 1 ? ACCENT_2 : "rgb(255 255 255 / 0.35)"}
            />
          ))}
        </g>
      </g>
      <rect x="218" y="148" width="14" height="14" fill="#2e2e2e" />
      <rect x="200" y="160" width="50" height="5" rx="2" fill="#2e2e2e" />

      {/* Keyboard with flashing keys */}
      <rect x="166" y="160" width="118" height="10" rx="3" fill="#4a4a4a" />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={171 + i * 12} y="162.5" width="9" height="5" rx="1.5" className="stg-key" fill={i % 2 ? ACCENT_2 : ACCENT} style={d((i * 0.37) % 1.2)} />
      ))}

      {/* Chair */}
      <rect x="40" y="150" width="14" height="70" rx="6" fill="#2e2e2e" />
      <rect x="40" y="196" width="80" height="10" rx="5" fill="#2e2e2e" />
      <rect x="76" y="206" width="6" height="30" fill="#2e2e2e" />

      {/* Coder: body bobs; forearms type */}
      <g className="stg-part stg-bob">
        <path d="M56 196 C54 150 64 126 96 122 C124 120 136 140 138 168 L140 196 Z" fill={ACCENT} />
        <path d="M84 122 L96 140 L108 122" stroke="#0b0b0b" strokeOpacity="0.35" strokeWidth="3" fill="none" />
        <circle cx="98" cy="96" r="22" fill={SKIN} />
        <path d="M76 92 C76 70 120 66 121 92 C114 82 96 80 76 92 Z" fill={HAIR} />
        <ellipse cx="112" cy="97" rx="2.4" ry="3" fill="#111" className="stg-part stg-blink" />
        <path d="M76 96 A23 23 0 0 1 120 88" stroke={ACCENT_2} strokeWidth="4" fill="none" strokeLinecap="round" />
        <rect x="72" y="92" width="8" height="14" rx="3" fill={ACCENT_2} />
      </g>
      <g className="stg-part stg-type-l">
        <path d="M112 142 L150 156 L176 160" stroke={ACCENT} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="178" cy="160" r="5.5" fill={SKIN} />
      </g>
      <g className="stg-part stg-type-r">
        <path d="M122 150 L170 158 L204 160" stroke={ACCENT} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="206" cy="160" r="5.5" fill={SKIN} />
      </g>
    </svg>
  );
}

function PrBroadcasterScene() {
  const d = useMotionTiming();
  const [press, summit, reel] = STAGE_COPY.pr.relays;
  const relays: ReadonlyArray<{ readonly x: number; readonly y: number; readonly label: string }> = [
    { x: 300, y: 54, label: press },
    { x: 326, y: 132, label: summit },
    { x: 292, y: 206, label: reel },
  ];
  const mouth = { x: 214, y: 104 };
  return (
    <svg viewBox="0 0 360 260" className="h-auto w-full" fill="none">
      {/* Spotlight + stage */}
      <polygon points="120,0 160,0 230,236 40,236" fill={ACCENT} opacity="0.1" />
      <ellipse cx="140" cy="240" rx="110" ry="11" fill="rgb(255 255 255 / 0.06)" />

      {/* Stakeholder / media relays with outreach pulses */}
      {relays.map((relay, i) => (
        <g key={relay.label}>
          <line x1={mouth.x} y1={mouth.y} x2={relay.x} y2={relay.y} stroke={ACCENT} strokeOpacity="0.2" strokeWidth="1.5" />
          <line x1={mouth.x} y1={mouth.y} x2={relay.x} y2={relay.y} className="trk-dash" stroke={i % 2 ? ACCENT_2 : ACCENT} strokeWidth="2" strokeLinecap="round" style={d(i * 0.3)} />
          <circle cx={relay.x} cy={relay.y} r="20" className="trk-node" stroke={ACCENT} strokeWidth="1.5" style={d(i * 0.4)} />
          <circle cx={relay.x} cy={relay.y} r="16" fill="#0b0b0b" stroke={i % 2 ? ACCENT_2 : ACCENT} strokeWidth="2" />
          <text x={relay.x} y={relay.y + 3} fontSize="7" fontFamily="monospace" fill="white" textAnchor="middle">
            {relay.label}
          </text>
        </g>
      ))}

      {/* Outgoing broadcast waves from the megaphone */}
      {[0, 0.8, 1.6].map((delaySeconds) => (
        <path
          key={delaySeconds}
          d={`M${mouth.x} ${mouth.y - 26} A30 30 0 0 1 ${mouth.x} ${mouth.y + 26}`}
          className="stg-part stg-arc"
          stroke={ACCENT_2}
          strokeWidth="3"
          strokeLinecap="round"
          style={d(delaySeconds)}
        />
      ))}

      {/* Cue sheet on a stand: cues tick off one by one */}
      <g>
        <rect x="18" y="150" width="4" height="86" fill="#2e2e2e" />
        <rect x="2" y="118" width="40" height="52" rx="4" fill="#f5f2ee" transform="rotate(-6 22 144)" />
        <rect x="14" y="114" width="16" height="7" rx="2" fill="#555" transform="rotate(-6 22 144)" />
        {[0, 1, 2, 3].map((row) => (
          <g key={row} transform="rotate(-6 22 144)">
            <rect x="8" y={128 + row * 9} width="4" height="4" rx="1" className="stg-key" fill={row % 2 ? ACCENT_2 : ACCENT} style={d(row * 0.3)} />
            <rect x="15" y={128.5 + row * 9} width={20 - (row % 2) * 6} height="3" rx="1.5" fill="#9a948d" />
          </g>
        ))}
      </g>

      {/* Campaign-reel signal: a film frame that flickers on air */}
      <g className="stg-key" style={d(0.6)}>
        <rect x="236" y="222" width="34" height="22" rx="3" fill="#0b0b0b" stroke={ACCENT_2} strokeWidth="1.5" />
        <polygon points="249,227 249,239 259,233" fill={ACCENT} />
      </g>

      {/* Broadcaster */}
      <g className="stg-part stg-bob">
        <rect x="102" y="176" width="13" height="60" rx="5" fill="#2e2e2e" />
        <rect x="124" y="176" width="13" height="60" rx="5" fill="#2e2e2e" />
        <path d="M94 184 C92 140 100 112 120 110 C142 110 148 140 146 184 Z" fill="#3a3a3a" />
        <path d="M112 112 L120 150 L128 112 Z" fill={ACCENT} />
        <circle cx="120" cy="84" r="22" fill={SKIN} />
        <path d="M98 82 C96 58 144 56 142 84 C136 70 112 66 98 82 Z" fill={HAIR} />
        <ellipse cx="130" cy="84" rx="2.4" ry="3" fill="#111" className="stg-part stg-blink" />
        <ellipse cx="136" cy="96" rx="4" ry="3" fill="#5a1d1d" className="stg-part stg-mouth" />
      </g>

      {/* Waving arm (left) */}
      <g className="stg-part stg-wave-arm">
        <path d="M102 122 L80 100 L72 70" stroke="#3a3a3a" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="72" cy="66" r="7" fill={SKIN} />
      </g>

      {/* Megaphone arm (right) — gestures as it broadcasts */}
      <g className="stg-part stg-gesture">
        <path d="M140 122 L162 112 L172 104" stroke="#3a3a3a" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="173" cy="104" r="6" fill={SKIN} />
        <polygon points="170,96 212,80 212,128 170,112" fill={ACCENT} />
        <rect x="160" y="97" width="12" height="14" rx="3" fill={ACCENT_2} />
      </g>
    </svg>
  );
}

interface PanelProps {
  readonly trackInfo: RoleTrack | undefined;
  readonly trackId: Exclude<TrackId, "all">;
  readonly activeTrack: TrackId;
  readonly onTrackChange: (next: TrackId) => void;
}

function DeskTicker({ items, paused }: { readonly items: readonly string[]; readonly paused: boolean }) {
  const doubled = [...items, ...items];
  return (
    <div
      aria-hidden="true"
      className={`overflow-hidden border-t border-white/10 bg-black/40 py-2 font-mono ${paused ? "trk-paused opacity-60" : ""} text-[0.6875rem] [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]`}
    >
      <ul className="trk-marquee gap-6 pr-6">
        {doubled.map((item, i) => (
          <li key={`${item}-${i}`} className="flex shrink-0 items-center gap-2 whitespace-nowrap text-white/70">
            <span className="text-track">▸</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function StagePanel({ trackInfo, trackId, activeTrack, onTrackChange }: PanelProps) {
  const isTech = trackId === "tech-product-data";
  const copy = isTech ? STAGE_COPY.tech : STAGE_COPY.pr;
  const focused = activeTrack === trackId;
  const running = focused || activeTrack === "all";
  const trackLabel = trackInfo?.label ?? (isTech ? "Tech, Product & Data" : "Events, Media & Leadership");
  const Icon = isTech ? Code2 : Megaphone;

  return (
    <article
      data-track={trackId}
      aria-label={copy.name}
      className={`relative flex min-w-0 flex-col overflow-hidden rounded-[28px] border bg-[#141414] text-white transition-[transform,border-color,box-shadow] duration-500 ${
        focused ? "border-track/80 shadow-[0_30px_70px_-35px_var(--track-accent)] md:scale-[1.02]" : "border-white/10"
      }`}
    >
      <div aria-hidden="true" className="sc-mesh pointer-events-none absolute inset-0 opacity-60" />
      {/* The whole scene is the control: clicking the desk focuses its track (click again for the full reel). */}
      <button
        type="button"
        aria-pressed={focused}
        aria-label={focused ? `${copy.name} in focus — show the full reel` : `Focus the ${copy.name} (${trackLabel})`}
        onClick={() => onTrackChange(focused ? "all" : trackId)}
        className="group relative block w-full cursor-pointer rounded-t-[28px] px-4 pt-4 text-left focus-visible:outline-offset-[-4px]"
      >
        <span
          className={`block transition-[opacity,filter,transform] duration-500 group-hover:scale-[1.01] motion-reduce:group-hover:scale-100 ${
            running ? "" : "trk-paused opacity-45 grayscale-[60%] group-hover:opacity-70"
          }`}
        >
          {isTech ? <TechCoderScene /> : <PrBroadcasterScene />}
        </span>
        <span
          className={`absolute right-4 top-4 rounded-full px-3 py-1 text-xs font-bold ${
            focused ? "bg-track text-brand-foreground" : "border border-white/20 bg-black/50 text-white/80"
          }`}
        >
          {focused ? "In focus ✓" : running ? "Live — click to focus" : "Click to focus"}
        </span>
      </button>
      <DeskTicker items={isTech ? TECH_TICKER : PR_TICKER} paused={!running} />
      <div className={`relative border-t border-white/10 p-5 ${running ? "" : "[&_p]:opacity-70"}`}>
        <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-track uppercase">
          <Icon className="h-4 w-4" aria-hidden="true" />
          {copy.name} · {copy.channels}
        </p>
        <p className="mt-1.5 text-lg font-bold tracking-tight">{trackLabel}</p>
        <p className="mt-0.5 text-sm text-white/60">{copy.blurb}</p>
      </div>
      <DeskInspector
        deskName={copy.name}
        toggleLabel={isTech ? "Inspect a Playwright check & n8n flow" : "Open the run-of-show & video cut notes"}
        flows={isTech ? TECH_FLOWS : PR_FLOWS}
      />
    </article>
  );
}

interface DualCharacterMotionStageProps {
  readonly track: TrackId;
  readonly onTrackChange: (next: TrackId) => void;
}

/**
 * Live motion stage: a coder (Tech, Product & Data) and a broadcaster
 * (Events, Media & Leadership) side by side. The active track's character
 * takes focus; the other freezes and dims. "All" runs both.
 */
export function DualCharacterMotionStage({ track, onTrackChange }: DualCharacterMotionStageProps) {
  const { data } = useProfileData();
  const techTrack = data.tracks.find((candidate) => candidate.id === "tech-product-data");
  const prTrack = data.tracks.find((candidate) => candidate.id === "events-media-leadership");
  const focusLabel =
    track === "all" ? "Both characters live" : `${(track === "tech-product-data" ? techTrack : prTrack)?.label ?? "Track"} in focus`;

  return (
    <section aria-labelledby="stage-heading" className="relative py-16 md:py-20">
      <div className="ed-shell">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-track-ink" aria-live="polite">
              <LiveDot />
              {focusLabel}
            </p>
            <h2 id="stage-heading" className="mt-2 text-[clamp(1.75rem,1.3rem+1.6vw,2.5rem)] font-bold leading-tight tracking-tight">
              Tech Desk &amp; PR Stage, live
            </h2>
          </div>
          <CurtainToggle />
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <StagePanel trackInfo={techTrack} trackId="tech-product-data" activeTrack={track} onTrackChange={onTrackChange} />
          <StagePanel trackInfo={prTrack} trackId="events-media-leadership" activeTrack={track} onTrackChange={onTrackChange} />
        </div>
      </div>
    </section>
  );
}
