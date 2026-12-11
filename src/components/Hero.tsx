"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, Quote, Star } from "lucide-react";
import Image from "next/image";
import { isSafeUrl } from "@/security/urlGuard";
import type { RoleTrack, TrackId } from "@/types/profile";
import { useProfileData } from "./ProfileDataContext";
import { LiveDot, TrackBackdrop, TrackTicker } from "./TrackFx";
import { TrackSwitcher } from "./TrackSwitcher";

interface HeroProps {
  readonly track: TrackId;
  readonly onTrackChange: (next: TrackId) => void;
  /** In-page anchors the CTA bar points at; omitted when that section isn't rendered. */
  readonly vaultAnchor?: string;
  readonly contactAnchor?: string;
}

/** Same resolution base vaultSchema.ts uses to accept root-relative upload paths. */
const ASSET_BASE_URL = "https://example.com";

const riseIn = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

function RatingStars({ rating }: { readonly rating: number }) {
  const rounded = Math.round(rating);
  return (
    <span className="flex items-center gap-0.5" role="img" aria-label={`Rated ${rating} out of 5`}>
      {Array.from({ length: 5 }, (_, position) => (
        <Star
          key={position}
          aria-hidden="true"
          className={`h-5 w-5 ${position < rounded ? "fill-brand text-brand" : "fill-transparent text-rule"}`}
        />
      ))}
    </span>
  );
}

/**
 * Split-tone hero: ivory canvas, bold display name with an amber highlight,
 * the track switcher, and a portrait arch rising out of an amber
 * half-circle with a frosted CTA bar. Every visible string except the
 * section chrome comes from the resolved profile/hero settings (edited in
 * /admin → Profile); callouts with nothing configured don't render.
 */
export function Hero({ track, onTrackChange, vaultAnchor, contactAnchor }: HeroProps) {
  const { data, index } = useProfileData();
  const { identity, hero } = data;
  const role = hero.role ?? identity.headline;
  const activeTrack: RoleTrack | undefined = data.tracks.find((candidate) => candidate.id === track);

  const portraitUrl =
    hero.portraitUrl && isSafeUrl(hero.portraitUrl, { base: ASSET_BASE_URL }) ? hero.portraitUrl : undefined;
  // Root-relative uploads go through the image optimizer; remote https
  // sources (e.g. Supabase Storage, whose hostname is per-project) are
  // served as-is rather than widening images.remotePatterns to a wildcard.
  const portraitIsRemote = portraitUrl ? !portraitUrl.startsWith("/") : false;

  // Fallback for the right callout when no milestone is configured: the
  // largest real count from the vault for the active track.
  const fallbackMetric = [...index.getHeroMetrics(track)].sort((a, b) => b.value - a.value)[0];
  const hasStat = Boolean(hero.statValue);
  const hasRating = typeof hero.rating === "number";
  const leftText = hero.quote ?? identity.summary;

  // Ticker copy is assembled from real data only (labels, live counts,
  // featured titles) plus neutral process verbs — no invented metrics.
  const techTrack = data.tracks.find((candidate) => candidate.id === "tech-product-data");
  const prTrack = data.tracks.find((candidate) => candidate.id === "events-media-leadership");
  const techCount = index.queryVaultEntries({ track: "tech-product-data" }).length;
  const prCount = index.queryVaultEntries({ track: "events-media-leadership" }).length;
  const techTitles = index.getFeaturedEntries("tech-product-data", 3).map((entry) => `deploy → ${entry.title}`);
  const prTitles = index.getFeaturedEntries("events-media-leadership", 3).map((entry) => `“${entry.title}”`);
  const techItems = [
    `$ vault query --track=tech-product-data`,
    `${techCount} record${techCount === 1 ? "" : "s"} indexed`,
    `${techTrack?.label ?? "Tech, Product & Data"} :: online`,
    ...techTitles,
    "pipeline: build → test → ship",
    "streaming evidence…",
  ];
  const prItems = [
    `On air · ${prTrack?.label ?? "Events, Media & Leadership"}`,
    `${prCount} stor${prCount === 1 ? "y" : "ies"} in the press room`,
    ...prTitles,
    "stage · press · community",
    "signal out → audiences in",
  ];

  return (
    <section id="about" aria-labelledby="hero-heading" className="relative overflow-hidden pt-28 sm:pt-32">
      {/* Track-reactive atmosphere (data streams / signal ripples). Decorative. */}
      <TrackBackdrop track={track} />

      <div className="ed-shell relative">
        <motion.div
          variants={riseIn}
          initial="initial"
          animate="animate"
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center text-center"
        >
          {hero.greeting && (
            <p className="sc-pill-outline relative">
              {hero.greeting}
              <span aria-hidden="true" className="absolute -right-3 -top-3 text-lg text-track transition-colors duration-500">
                ✦
              </span>
            </p>
          )}

          <h1
            id="hero-heading"
            className="ed-display mt-6 max-w-5xl text-[clamp(2.6rem,1.2rem+6vw,6rem)] text-foreground"
          >
            I&apos;m{" "}
            <span className="bg-gradient-to-r from-brand-display via-brand-display to-track-ink bg-clip-text text-transparent">
              {identity.name},
            </span>
          </h1>
          <p className="mt-4 max-w-3xl text-[clamp(1.15rem,0.95rem+0.9vw,1.75rem)] font-semibold leading-snug tracking-tight text-foreground/85 text-balance">
            {role}
          </p>

          <div className="mt-8 max-w-full">
            <TrackSwitcher tracks={data.tracks} value={track} onChange={onTrackChange} />
          </div>
          <p className="mt-4 inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-muted" aria-live="polite">
            <LiveDot />
            <span className="font-semibold text-track-ink">
              {track === "all" ? "Both tracks live" : `${activeTrack?.label ?? "Track"} lens`}
            </span>
            <span>
              —{" "}
              {track === "all"
                ? "switch tracks to change the whole page's atmosphere."
                : (activeTrack?.description ?? "")}
            </span>
          </p>
          <div className="mt-5 flex w-full justify-center">
            <TrackTicker track={track} techItems={techItems} prItems={prItems} />
          </div>
        </motion.div>

        <div className="mt-10 grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-6">
          {/* Left callout: quote / summary */}
          <motion.aside
            aria-label="Introduction"
            variants={riseIn}
            initial="initial"
            animate="animate"
            transition={{ duration: 0.5, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="order-2 max-w-sm self-center lg:order-1"
          >
            <Quote aria-hidden="true" className="h-8 w-8 fill-foreground/80 text-foreground/80" />
            <p className="mt-3 line-clamp-6 text-[0.975rem] font-medium leading-relaxed text-foreground/75">{leftText}</p>
            {identity.location && <p className="ed-eyebrow mt-4">Based in {identity.location}</p>}
          </motion.aside>

          {/* Centerpiece portrait */}
          <motion.div
            variants={riseIn}
            initial="initial"
            animate="animate"
            transition={{ duration: 0.6, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="relative order-1 mx-auto h-[400px] w-full max-w-[560px] sm:h-[480px] lg:order-2"
          >
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 mx-auto aspect-[2/1] w-full rounded-t-full bg-gradient-to-br from-brand-soft via-brand to-track transition-colors duration-700"
            />
            <div className="absolute bottom-0 left-1/2 h-[92%] w-[58%] -translate-x-1/2 overflow-hidden rounded-t-full border-[6px] border-b-0 border-background bg-obsidian shadow-2xl">
              {portraitUrl ? (
                <Image
                  src={portraitUrl}
                  alt={`Portrait of ${identity.name}`}
                  fill
                  priority
                  sizes="(min-width: 1024px) 330px, 58vw"
                  unoptimized={portraitIsRemote}
                  className="object-cover object-top"
                />
              ) : (
                <div className="sc-mesh flex h-full w-full items-center justify-center">
                  <span aria-hidden="true" className="bg-gradient-to-br from-brand to-track bg-clip-text text-[7rem] font-bold tracking-tighter text-transparent">
                    {initials(identity.name)}
                  </span>
                </div>
              )}
            </div>

            {(vaultAnchor || contactAnchor) && (
              <div className="sc-glass-light absolute bottom-5 left-1/2 flex -translate-x-1/2 bg-white/75 items-center gap-1 rounded-full p-1.5 shadow-lg">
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
          </motion.div>

          {/* Right callout: rating + milestone */}
          <motion.aside
            aria-label="Highlights"
            variants={riseIn}
            initial="initial"
            animate="animate"
            transition={{ duration: 0.5, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="order-3 self-center lg:justify-self-end lg:text-right"
          >
            {hasRating && hero.rating !== undefined && (
              <div className="flex flex-col gap-2 lg:items-end">
                <RatingStars rating={hero.rating} />
                {hero.ratingLabel && <p className="text-sm font-medium text-muted">{hero.ratingLabel}</p>}
              </div>
            )}
            {hasStat ? (
              <div className={hasRating ? "mt-6" : ""}>
                <p className="text-[clamp(2.5rem,2rem+1.5vw,3.5rem)] font-bold leading-none tracking-tight text-foreground">
                  {hero.statValue}
                </p>
                {hero.statLabel && <p className="mt-2 text-sm font-medium text-muted">{hero.statLabel}</p>}
              </div>
            ) : (
              fallbackMetric &&
              fallbackMetric.value > 0 && (
                <div className={hasRating ? "mt-6" : ""}>
                  <p className="text-[clamp(2.5rem,2rem+1.5vw,3.5rem)] font-bold leading-none tracking-tight text-foreground tabular-nums">
                    {fallbackMetric.value}
                  </p>
                  <p className="mt-2 text-sm font-medium text-muted">{fallbackMetric.label}</p>
                </div>
              )
            )}
          </motion.aside>
        </div>
      </div>
    </section>
  );
}
