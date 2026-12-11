"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { fadeUpVariants } from "@/lib/motion";
import { isPending } from "@/lib/vaultQuery";
import type { TrackId } from "@/types/profile";
import type { VaultEntry } from "@/types/vault";
import { PendingBadge } from "./PendingBadge";
import { useProfileData } from "./ProfileDataContext";
import { SafeLink } from "./SafeLink";

interface HeroProps {
  readonly track: TrackId;
  readonly onSelectEntry: (entry: VaultEntry) => void;
}

export function Hero({ track, onSelectEntry }: HeroProps) {
  const { data, index } = useProfileData();
  const { identity } = data;
  const metrics = index.getHeroMetrics(track);
  const featured = index.getFeaturedEntries(track);
  const recommendedProfile = index.getRecommendedCvProfile(track);
  const recommendedEntry = recommendedProfile
    ? index.getEntryById(recommendedProfile.cvEntryId ?? recommendedProfile.videoEntryId ?? "")
    : undefined;
  const activeTrack = data.tracks.find((candidate) => candidate.id === track);

  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden">
      <div className="ed-shell pb-16 pt-16 sm:pt-24 md:pb-24">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="ed-eyebrow text-accent">Portfolio &amp; Document Vault</p>
          {identity.location && (
            <>
              <span aria-hidden="true" className="h-px w-8 bg-rule" />
              <p className="ed-eyebrow">{identity.location}</p>
            </>
          )}
        </div>

        <h1
          id="hero-heading"
          className="ed-display mt-8 max-w-4xl text-[clamp(2.75rem,1.6rem+5.2vw,5.75rem)] text-foreground"
        >
          {identity.name}
        </h1>
        <p className="mt-6 max-w-3xl font-serif text-[clamp(1.25rem,1.05rem+0.8vw,1.75rem)] leading-snug italic text-foreground/85 text-balance">
          {identity.headline}
        </p>

        <div className="mt-10 grid gap-8 border-t border-border pt-8 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-8">
          <p className="ed-eyebrow pt-1">Abstract</p>
          <p className="ed-prose text-[1.0625rem] text-foreground/80">{identity.summary}</p>
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={track} variants={fadeUpVariants} initial="initial" animate="animate" exit="exit">
            {metrics.length > 0 && (
              <dl className="mt-14 grid grid-cols-1 divide-y divide-border border-y border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {metrics.map((metric, position) => (
                  <div
                    key={metric.id}
                    className="flex flex-col-reverse gap-3 py-6 sm:px-6 sm:first:pl-0"
                  >
                    <dt className="ed-eyebrow flex items-baseline gap-2">
                      <span className="ed-num text-accent">{String(position + 1).padStart(2, "0")}</span>
                      {metric.label}
                    </dt>
                    <dd className="font-serif text-5xl leading-none tracking-tight text-foreground tabular-nums">
                      {metric.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {activeTrack && track !== "all" && (
              <p className="mt-5 ed-meta">
                Viewing through the <span className="text-foreground">{activeTrack.label}</span> lens
                {activeTrack.description ? ` — ${activeTrack.description}` : ""}
              </p>
            )}

            <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
              {recommendedProfile && (
                <article className="ed-panel flex flex-col p-6 sm:p-7">
                  <div className="flex items-center justify-between gap-3">
                    <p className="ed-eyebrow text-accent">Recommended CV</p>
                    {recommendedEntry && isPending(recommendedEntry) && <PendingBadge />}
                  </div>
                  <h2 className="mt-4 font-serif text-2xl leading-tight text-foreground">{recommendedProfile.headline}</h2>
                  <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">{recommendedProfile.summary}</p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-6">
                    {recommendedEntry && (
                      <button type="button" onClick={() => onSelectEntry(recommendedEntry)} className="ed-btn ed-btn-primary">
                        Open document
                      </button>
                    )}
                    {recommendedEntry?.kind === "cv" && !isPending(recommendedEntry) && (
                      <SafeLink href={recommendedEntry.fileUrl} download className="ed-btn">
                        Download
                      </SafeLink>
                    )}
                  </div>
                </article>
              )}

              {featured.length > 0 && (
                <div className={recommendedProfile ? "" : "lg:col-span-2"}>
                  <p className="ed-eyebrow">Selected works</p>
                  <ol className="ed-ledger mt-4 border-y border-border">
                    {featured.map((entry, position) => (
                      <li key={entry.id}>
                        <button
                          type="button"
                          onClick={() => onSelectEntry(entry)}
                          className="group grid w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3 py-4 text-left"
                        >
                          <span className="ed-num">Nº {String(position + 1).padStart(2, "0")}</span>
                          <span className="min-w-0">
                            <span className="block font-serif text-lg leading-snug text-foreground transition-colors group-hover:text-accent">
                              {entry.title}
                            </span>
                            <span className="mt-1 block line-clamp-2 text-sm leading-relaxed text-muted">
                              {entry.description}
                            </span>
                          </span>
                          <ArrowUpRight
                            aria-hidden="true"
                            className="h-4 w-4 self-center text-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                          />
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
