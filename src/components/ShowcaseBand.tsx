"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, FileBadge } from "lucide-react";
import { isPending } from "@/lib/vaultQuery";
import type { TrackId } from "@/types/profile";
import type { VaultEntry } from "@/types/vault";
import { PendingBadge } from "./PendingBadge";
import { useProfileData } from "./ProfileDataContext";
import { SafeLink } from "./SafeLink";
import { LiveDot, PillarMotif } from "./TrackFx";

interface ShowcaseBandProps {
  readonly track: TrackId;
  readonly onTrackChange: (next: TrackId) => void;
  readonly onSelectEntry: (entry: VaultEntry) => void;
  readonly vaultAnchor?: string;
}

const EASE: readonly [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Scroll reveal is transform-only: content is never hidden behind an
 * opacity-0 initial state, so it stays readable even if the
 * IntersectionObserver never fires (no JS, headless renderers, print).
 */
const inView = {
  initial: { y: 28 },
  whileInView: { y: 0 },
  viewport: { once: true, margin: "-60px" },
} as const;

/**
 * Obsidian band under the hero: the role tracks as "pillars" (each one a
 * shortcut into the track filter), live vault counts, featured work and
 * the recommended CV — all in dark glass cards. Content is entirely
 * derived from the resolved data; empty pieces collapse rather than show
 * placeholders.
 */
export function ShowcaseBand({ track, onTrackChange, onSelectEntry, vaultAnchor }: ShowcaseBandProps) {
  const { data, index } = useProfileData();
  const pillars = data.tracks.filter((candidate) => candidate.id !== "all");
  const metrics = index.getHeroMetrics(track);
  const featured = index.getFeaturedEntries(track);
  const recommendedProfile = index.getRecommendedCvProfile(track);
  const recommendedEntry = recommendedProfile
    ? index.getEntryById(recommendedProfile.cvEntryId ?? recommendedProfile.videoEntryId ?? "")
    : undefined;
  const hasMetrics = metrics.some((metric) => metric.value > 0);

  return (
    <section
      id="tracks"
      aria-labelledby="showcase-heading"
      className="sc-obsidian relative mt-4 overflow-hidden rounded-t-[36px] md:rounded-[36px] md:mx-3"
    >
      <div aria-hidden="true" className="sc-mesh pointer-events-none absolute inset-0" />
      <div className="ed-shell relative py-16 md:py-24">
        <motion.header {...inView} transition={{ duration: 0.55, ease: EASE }} className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-white/80">
              <LiveDot className="h-1.5 w-1.5" />
              #04 · Behind the Work
            </p>
            <h2 id="showcase-heading" className="mt-5 text-[clamp(2rem,1.4rem+2.4vw,3.5rem)] font-bold leading-[1.05] tracking-tight text-white">
              Behind the{" "}
              <span className="bg-gradient-to-r from-brand via-track to-track-2 bg-clip-text text-transparent">Work.</span>
            </h2>
            <p className="mt-4 max-w-xl text-[0.975rem] leading-relaxed text-white/65">
              Two cuts of one body of work — each pillar opens its records in the vault below.
            </p>
          </div>
          {vaultAnchor && (
            <a
              href={`#${vaultAnchor}`}
              className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-bold text-brand-foreground transition-colors hover:bg-white"
            >
              Open the vault
              <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </a>
          )}
        </motion.header>

        <ul className="mt-12 grid gap-4 md:grid-cols-2">
          {pillars.map((pillar, position) => {
            const count = index.queryVaultEntries({ track: pillar.id }).length;
            const active = track === pillar.id;
            // A pillar's motif runs while its track is selected, or while
            // "All" features both; otherwise it rests, frozen.
            const running = active || track === "all";
            const motif = pillar.id === "tech-product-data" ? "tech" : "pr";
            return (
              <motion.li key={pillar.id} {...inView} transition={{ duration: 0.55, delay: 0.08 * position, ease: EASE }}>
                <button
                  type="button"
                  data-track={pillar.id}
                  aria-pressed={active}
                  onClick={() => onTrackChange(active ? "all" : pillar.id)}
                  className={`sc-glass group flex h-full w-full flex-col rounded-[28px] p-7 text-left transition-[border-color,transform,background-color] duration-200 hover:-translate-y-1 hover:border-track/60 motion-reduce:hover:translate-y-0 ${
                    active ? "border-track/80 bg-white/[0.08] shadow-[0_24px_60px_-30px_var(--track-accent)]" : ""
                  }`}
                >
                  <PillarMotif kind={motif} paused={!running} />
                  <span className="mt-6 flex items-center justify-between gap-3">
                    <span className="font-mono text-xs text-track">{String(position + 1).padStart(2, "0")}</span>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="h-5 w-5 text-white/50 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-track"
                    />
                  </span>
                  <span className="mt-4 block text-2xl font-bold tracking-tight text-white sm:text-[1.75rem]">{pillar.label}</span>
                  <span className="mt-3 block text-[0.9375rem] leading-relaxed text-white/65">{pillar.description}</span>
                  <span className="mt-auto flex items-center justify-between gap-3 pt-8 text-sm">
                    <span className="text-white/55">
                      <span className="font-semibold text-white tabular-nums">{count}</span> record{count === 1 ? "" : "s"} in the vault
                    </span>
                    <span className={`font-semibold ${active ? "text-track" : "text-white/60"}`}>
                      {active ? "Viewing ✓" : "View track"}
                    </span>
                  </span>
                </button>
              </motion.li>
            );
          })}
        </ul>

        <AnimatePresence mode="wait">
          <motion.div
            key={track}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: EASE }}
          >
            {hasMetrics && (
              <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                {metrics.map((metric) => (
                  <div key={metric.id} className="sc-glass flex flex-col-reverse gap-2 rounded-[24px] border-t-2 border-t-track/70 p-6">
                    <dt className="text-sm text-white/60">{metric.label}</dt>
                    <dd className="text-4xl font-bold tracking-tight text-white tabular-nums">
                      {metric.value}
                      <span aria-hidden="true" className="ml-1 text-track">.</span>
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {(featured.length > 0 || recommendedProfile) && (
              <div className="mt-12 grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                {recommendedProfile && (
                  <article className="sc-glass flex flex-col rounded-[28px] p-7">
                    <div className="flex items-center justify-between gap-3">
                      <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-brand uppercase">
                        <FileBadge aria-hidden="true" className="h-4 w-4" />
                        Recommended CV
                      </p>
                      {recommendedEntry && isPending(recommendedEntry) && <PendingBadge />}
                    </div>
                    <h3 className="mt-5 text-2xl font-bold leading-tight tracking-tight text-white">{recommendedProfile.headline}</h3>
                    <p className="mt-3 text-[0.9375rem] leading-relaxed text-white/65">{recommendedProfile.summary}</p>
                    <div className="mt-auto flex flex-wrap gap-2 pt-7">
                      {recommendedEntry && (
                        <button
                          type="button"
                          onClick={() => onSelectEntry(recommendedEntry)}
                          className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-brand-foreground transition-colors hover:bg-white"
                        >
                          Open document
                        </button>
                      )}
                      {recommendedEntry?.kind === "cv" && !isPending(recommendedEntry) && (
                        <SafeLink
                          href={recommendedEntry.fileUrl}
                          download
                          className="rounded-full border border-white/20 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:border-white"
                        >
                          Download
                        </SafeLink>
                      )}
                    </div>
                  </article>
                )}

                {featured.length > 0 && (
                  <div className={recommendedProfile ? "" : "lg:col-span-2"}>
                    <p className="text-xs font-semibold tracking-wide text-white/60 uppercase">Selected works</p>
                    <ol className="mt-4 grid gap-3">
                      {featured.map((entry, position) => (
                        <li key={entry.id}>
                          <button
                            type="button"
                            onClick={() => onSelectEntry(entry)}
                            className="sc-glass group grid w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-[20px] px-5 py-4 text-left transition-colors hover:border-brand/60"
                          >
                            <span className="font-mono text-xs text-brand">{String(position + 1).padStart(2, "0")}</span>
                            <span className="min-w-0">
                              <span className="block truncate text-base font-semibold text-white">{entry.title}</span>
                              <span className="mt-0.5 block line-clamp-1 text-sm text-white/55">{entry.description}</span>
                            </span>
                            <ArrowUpRight
                              aria-hidden="true"
                              className="h-4 w-4 text-white/50 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand"
                            />
                          </button>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
