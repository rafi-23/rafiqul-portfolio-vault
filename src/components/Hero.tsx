"use client";

import { ArrowUpRight, Quote, Star } from "lucide-react";
import Image from "next/image";
import { PR_TICKER, REEL_CHAPTERS, REEL_CUT_NAME, STAGE_COPY, TECH_TICKER } from "@/data/reelCopy";
import { isSafeUrl } from "@/security/urlGuard";
import type { TrackId } from "@/types/profile";
import { useProfileData } from "./ProfileDataContext";
import { LiveDot, TrackBackdrop, TrackTicker } from "./TrackFx";

interface HeroProps {
  readonly track: TrackId;
  readonly onTrackChange: (next: TrackId) => void;
  /** In-page anchors the CTAs point at; omitted when that section isn't rendered. */
  readonly vaultAnchor?: string;
  readonly contactAnchor?: string;
  /** Anchor of the "Behind the Work" band (chapter #04). */
  readonly behindAnchor?: string;
}

/** Same resolution base vaultSchema.ts uses to accept root-relative upload paths. */
const ASSET_BASE_URL = "https://example.com";

function RatingStars({ rating }: { readonly rating: number }) {
  const rounded = Math.round(rating);
  return (
    <span className="flex items-center gap-0.5" role="img" aria-label={`Rated ${rating} out of 5`}>
      {Array.from({ length: 5 }, (_, position) => (
        <Star
          key={position}
          aria-hidden="true"
          className={`h-4 w-4 ${position < rounded ? "fill-track text-track" : "fill-transparent text-white/30"}`}
        />
      ))}
    </span>
  );
}

/** Head-and-shoulders silhouette shown when no portrait is configured. */
function Silhouette() {
  return (
    <svg viewBox="0 0 200 240" aria-hidden="true" className="absolute inset-x-0 bottom-0 mx-auto h-[88%] w-auto">
      <path
        d="M100 28c-24 0-42 19-42 44 0 18 8 32 20 40-34 9-58 36-62 72-1 8-2 26-2 56h172c0-30-1-48-2-56-4-36-28-63-62-72 12-8 20-22 20-40 0-25-18-44-42-44z"
        fill="#0b0b0b"
      />
    </svg>
  );
}

const CHAPTER_BASE =
  "block h-full w-full rounded-2xl border px-4 py-3 text-left transition-[background-color,border-color,color,transform] duration-300 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0";

/**
 * Visual-reel hero, split composition: on the ivory side, the name, role
 * and numbered chapter triggers (#01–#03 switch the track "cut", #04 jumps
 * to the Behind the Work band); on the obsidian side, a backlit portrait
 * frame with film-strip sprockets, callouts and the CTA bar. Copy comes
 * from the resolved profile/hero settings and `src/data/reelCopy.ts`.
 */
export function Hero({ track, onTrackChange, vaultAnchor, contactAnchor, behindAnchor }: HeroProps) {
  const { data, index } = useProfileData();
  const { identity, hero } = data;
  const role = hero.role ?? identity.headline;
  const activeChapter = REEL_CHAPTERS.find((chapter) => chapter.target === track) ?? REEL_CHAPTERS[0];

  const portraitUrl =
    hero.portraitUrl && isSafeUrl(hero.portraitUrl, { base: ASSET_BASE_URL }) ? hero.portraitUrl : undefined;
  // Root-relative uploads go through the image optimizer; remote https
  // sources (e.g. Supabase Storage, whose hostname is per-project) are
  // served as-is rather than widening images.remotePatterns to a wildcard.
  const portraitIsRemote = portraitUrl ? !portraitUrl.startsWith("/") : false;

  const fallbackMetric = [...index.getHeroMetrics(track)].sort((a, b) => b.value - a.value)[0];
  const showMetric = !hero.statValue && fallbackMetric !== undefined && fallbackMetric.value > 0;
  const hasRating = typeof hero.rating === "number";
  const leftText = hero.quote ?? identity.summary;

  // Ticker copy: the authored reel lines plus live counts and featured
  // titles from the vault — nothing numeric is invented.
  const techCount = index.queryVaultEntries({ track: "tech-product-data" }).length;
  const prCount = index.queryVaultEntries({ track: "events-media-leadership" }).length;
  const techItems = [
    ...TECH_TICKER,
    `${techCount} record${techCount === 1 ? "" : "s"} in the Tech Cut`,
    ...index.getFeaturedEntries("tech-product-data", 3).map((entry) => `▸ ${entry.title}`),
  ];
  const prItems = [
    ...PR_TICKER,
    `${prCount} record${prCount === 1 ? "" : "s"} in the PR & Stage Cut`,
    ...index.getFeaturedEntries("events-media-leadership", 3).map((entry) => `“${entry.title}”`),
  ];

  return (
    <section id="about" aria-labelledby="hero-heading" className="relative overflow-hidden pt-28 pb-6 sm:pt-32">
      <TrackBackdrop track={track} />

      <div className="ed-shell relative grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12">
        {/* ---- Ivory side: copy + chapter triggers ---- */}
        <div className="sc-rise">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {hero.greeting && (
              <p className="sc-pill-outline relative">
                {hero.greeting}
                <span aria-hidden="true" className="absolute -right-3 -top-3 text-lg text-track transition-colors duration-500">
                  ✦
                </span>
              </p>
            )}
            <p className="ed-eyebrow inline-flex items-center gap-2">
              <LiveDot />
              Visual reel · {REEL_CUT_NAME[track]}
            </p>
          </div>

          <h1 id="hero-heading" className="ed-display mt-6 text-[clamp(2.6rem,1.1rem+5vw,5.25rem)] text-foreground">
            I&apos;m{" "}
            <span className="bg-gradient-to-r from-brand-display via-brand-display to-track-ink bg-clip-text text-transparent">
              {identity.name},
            </span>
          </h1>
          <p className="mt-4 max-w-xl text-[clamp(1.1rem,0.95rem+0.7vw,1.5rem)] font-semibold leading-snug tracking-tight text-foreground/85 text-balance">
            {role}
          </p>

          <nav aria-label="Reel chapters" className="mt-8">
            <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {REEL_CHAPTERS.map((chapter) => {
                const isActive = chapter.target === track;
                const tone = isActive
                  ? "border-track bg-track text-brand-foreground shadow-[0_14px_30px_-18px_var(--track-accent)]"
                  : "border-border bg-surface-raised/80 text-foreground hover:border-track";
                const body = (
                  <>
                    <span className={`font-mono text-xs ${isActive ? "text-brand-foreground" : "text-track-ink"}`}>
                      {chapter.number}
                    </span>
                    <span className="mt-1 block text-base font-bold tracking-tight">{chapter.title}</span>
                  </>
                );
                const target = chapter.target;
                if (target === "behind") {
                  return behindAnchor ? (
                    <li key={chapter.number}>
                      <a href={`#${behindAnchor}`} className={`${CHAPTER_BASE} ${tone}`}>
                        {body}
                      </a>
                    </li>
                  ) : null;
                }
                return (
                  <li key={chapter.number}>
                    <button
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onTrackChange(target)}
                      className={`${CHAPTER_BASE} ${tone}`}
                    >
                      {body}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
          <p className="mt-4 text-sm text-muted" aria-live="polite">
            <span className="font-semibold text-track-ink">
              {activeChapter.number} {activeChapter.title}
            </span>{" "}
            — {activeChapter.logline}
          </p>

          <div className="mt-6">
            <TrackTicker track={track} techItems={techItems} prItems={prItems} />
          </div>

          <ActiveDesks track={track} onTrackChange={onTrackChange} />
        </div>

        {/* ---- Obsidian side: backlit portrait frame ---- */}
        <div
          className="sc-rise sc-rise-delay-1 sc-obsidian relative isolate mx-auto w-full max-w-[540px] overflow-hidden rounded-[36px] border border-white/10 shadow-[0_40px_80px_-40px_rgb(0_0_0/0.7)]"
        >
          {/* Film-strip sprockets */}
          {(["left-2.5", "right-2.5"] as const).map((side) => (
            <div key={side} aria-hidden="true" className={`absolute inset-y-6 ${side} z-20 flex flex-col justify-between`}>
              {Array.from({ length: 11 }, (_, i) => (
                <span key={i} className="block h-2.5 w-2 rounded-[3px] bg-white/15" />
              ))}
            </div>
          ))}

          <div className="flex items-center justify-between px-8 pt-6 font-mono text-[0.6875rem] tracking-[0.12em] text-white/60 uppercase">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="trk-live-dot h-2 w-2 rounded-full bg-[#f0532d]" />
              Rec · {REEL_CUT_NAME[track]}
            </span>
            <span>{activeChapter.number}</span>
          </div>

          <div className="relative mx-8 mt-4 aspect-[4/5] overflow-hidden rounded-t-[999px] rounded-b-[24px]">
            {/* Backlight: ember sun + rim glow, tinted by the active cut */}
            <div aria-hidden="true" className="absolute inset-0 bg-[#0b0b0b]" />
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-[18%] h-[78%] w-[118%] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_50%_45%,var(--track-accent)_0%,var(--track-accent-2)_32%,transparent_68%)] opacity-90"
            />
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/80 to-transparent" />
            {portraitUrl ? (
              <Image
                src={portraitUrl}
                alt={`Portrait of ${identity.name}`}
                fill
                priority
                sizes="(min-width: 1024px) 470px, 90vw"
                unoptimized={portraitIsRemote}
                // Explicit fill layout: next/image's own inline `style` is
                // dropped from server HTML by the production CSP.
                className="absolute inset-0 h-full w-full object-cover object-top contrast-110"
              />
            ) : (
              <Silhouette />
            )}
            {/* Rim light over the portrait edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_60px_-10px_var(--track-accent)]"
            />

            {(vaultAnchor || contactAnchor) && (
              <div className="sc-glass-light absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-white/75 p-1.5 shadow-lg">
                {vaultAnchor && (
                  <a
                    href={`#${vaultAnchor}`}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-brand px-5 py-3 text-sm font-bold text-brand-foreground transition-colors hover:bg-obsidian hover:text-white"
                  >
                    Explore Vault
                    <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                  </a>
                )}
                {contactAnchor && (
                  <a
                    href={`#${contactAnchor}`}
                    className="whitespace-nowrap rounded-full px-5 py-3 text-sm font-bold text-[#171717] transition-colors hover:bg-white"
                  >
                    Hire Me
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Callouts: quote / rating / milestone — only what's configured renders */}
          <div className="grid gap-3 p-6 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <aside aria-label="Introduction" className={`sc-glass rounded-2xl p-4 ${hasRating || hero.statValue || showMetric ? "" : "sm:col-span-2"}`}>
              <Quote aria-hidden="true" className="h-5 w-5 fill-track text-track" />
              <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-white/75">{leftText}</p>
              {identity.location && (
                <p className="mt-2 font-mono text-[0.625rem] tracking-[0.12em] text-white/45 uppercase">Based in {identity.location}</p>
              )}
            </aside>
            {(hasRating || hero.statValue || showMetric) && (
              <aside aria-label="Highlights" className="sc-glass flex flex-col justify-center gap-3 rounded-2xl p-4">
                {hasRating && hero.rating !== undefined && (
                  <div>
                    <RatingStars rating={hero.rating} />
                    {hero.ratingLabel && <p className="mt-1 text-xs text-white/60">{hero.ratingLabel}</p>}
                  </div>
                )}
                {hero.statValue ? (
                  <div>
                    <p className="text-3xl font-bold leading-none tracking-tight text-white">{hero.statValue}</p>
                    {hero.statLabel && <p className="mt-1 text-xs text-white/60">{hero.statLabel}</p>}
                  </div>
                ) : (
                  showMetric &&
                  fallbackMetric && (
                    <div>
                      <p className="text-3xl font-bold leading-none tracking-tight text-white tabular-nums">{fallbackMetric.value}</p>
                      <p className="mt-1 text-xs text-white/60">{fallbackMetric.label}</p>
                    </div>
                  )
                )}
              </aside>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

const DESKS = [
  { id: "tech-product-data", copy: STAGE_COPY.tech },
  { id: "events-media-leadership", copy: STAGE_COPY.pr },
] as const;

/**
 * Active desks strip: which motion-stage desk is live in the current cut.
 * Each pill focuses its desk (pressed again → back to the full reel),
 * mirroring the stage below.
 */
function ActiveDesks({ track, onTrackChange }: { readonly track: TrackId; readonly onTrackChange: (next: TrackId) => void }) {
  return (
    <div role="group" aria-label="Active desks" className="mt-4 flex flex-wrap items-center gap-2">
      <span className="font-mono text-[0.6875rem] tracking-[0.12em] text-muted uppercase">Active desks</span>
      {DESKS.map(({ id, copy }) => {
        const live = track === "all" || track === id;
        const focused = track === id;
        return (
          <button
            key={id}
            type="button"
            data-track={id}
            aria-pressed={focused}
            onClick={() => onTrackChange(focused ? "all" : id)}
            className={`inline-flex min-w-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              live ? "border-track/60 bg-track/10 text-foreground" : "border-border text-muted hover:text-foreground"
            }`}
          >
            <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${live ? "trk-live-dot bg-track" : "bg-muted/40"}`} />
            <span className="truncate">{copy.name}</span>
            <span className="font-mono text-[0.625rem] uppercase tracking-wider text-muted">{live ? "live" : "standby"}</span>
          </button>
        );
      })}
    </div>
  );
}
