"use client";

import { AnimatePresence, motion } from "framer-motion";
import { fadeUpVariants } from "@/lib/motion";
import { isPending } from "@/lib/vaultQuery";
import type { TrackId } from "@/types/profile";
import type { VaultEntry } from "@/types/vault";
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

  return (
    <section aria-labelledby="hero-heading" className="border-b border-border">
      <div className="mx-auto max-w-5xl px-6 py-14 sm:py-16">
        {identity.location && (
          <p className="font-mono text-sm uppercase tracking-wide text-accent">{identity.location}</p>
        )}
        <h1 id="hero-heading" className="mt-2 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {identity.name}
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-foreground/80">{identity.headline}</p>
        <p className="mt-4 max-w-2xl text-foreground/70">{identity.summary}</p>

        <AnimatePresence mode="wait">
          <motion.div key={track} variants={fadeUpVariants} initial="initial" animate="animate" exit="exit">
            <dl className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {metrics.map((metric) => (
                <div key={metric.id} className="rounded-lg border border-border bg-surface p-4">
                  <dt className="font-mono text-xs uppercase tracking-wide text-foreground/60">{metric.label}</dt>
                  <dd className="mt-1 text-3xl font-semibold text-foreground">{metric.value}</dd>
                </div>
              ))}
            </dl>

            {recommendedProfile && (
              <div className="mt-6 rounded-lg border border-border bg-surface p-5">
                <p className="font-mono text-xs uppercase tracking-wide text-accent">Recommended CV</p>
                <h2 className="mt-1 text-xl font-semibold text-foreground">{recommendedProfile.headline}</h2>
                <p className="mt-1 text-foreground/70">{recommendedProfile.summary}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {recommendedEntry && (
                    <button
                      type="button"
                      onClick={() => onSelectEntry(recommendedEntry)}
                      className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
                    >
                      View
                    </button>
                  )}
                  {recommendedEntry?.kind === "cv" && !isPending(recommendedEntry) && (
                    <SafeLink
                      href={recommendedEntry.fileUrl}
                      download
                      className="rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:border-accent"
                    >
                      Download
                    </SafeLink>
                  )}
                </div>
              </div>
            )}

            {featured.length > 0 && (
              <div className="mt-6">
                <p className="font-mono text-xs uppercase tracking-wide text-foreground/60">Featured</p>
                <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {featured.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => onSelectEntry(entry)}
                        className="h-full w-full rounded-lg border border-border bg-surface p-4 text-left transition-colors hover:border-accent"
                      >
                        <p className="font-medium text-foreground">{entry.title}</p>
                        <p className="mt-1 line-clamp-2 text-sm text-foreground/70">{entry.description}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
