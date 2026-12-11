"use client";

import { isPending } from "@/lib/vaultQuery";
import type { VaultEntry } from "@/types/vault";
import { PendingBadge } from "./PendingBadge";
import { useProfileData } from "./ProfileDataContext";
import { SafeLink } from "./SafeLink";

interface CVSectionProps {
  readonly onSelectEntry: (entry: VaultEntry) => void;
}

export function CVSection({ onSelectEntry }: CVSectionProps) {
  const { data, index } = useProfileData();

  if (data.cvProfiles.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="cv-heading" className="border-b border-border">
      <div className="mx-auto max-w-5xl px-6 py-14">
        <h2 id="cv-heading" className="text-2xl font-semibold text-foreground">
          CVs
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          {data.cvProfiles.map((profile) => {
            const cvEntry = profile.cvEntryId ? index.getEntryById(profile.cvEntryId) : undefined;
            const videoEntry = profile.videoEntryId ? index.getEntryById(profile.videoEntryId) : undefined;
            const primaryEntry = cvEntry ?? videoEntry;

            return (
              <article key={profile.id} className="flex flex-col rounded-lg border border-border bg-surface p-5">
                <h3 className="text-lg font-semibold text-foreground">{profile.headline}</h3>
                <p className="mt-1 text-sm text-foreground/70">{profile.summary}</p>

                {primaryEntry && isPending(primaryEntry) && <PendingBadge className="mt-3 self-start" />}

                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {profile.keySkills.map((skill) => (
                    <li key={skill} className="rounded-full border border-border px-2 py-0.5 font-mono text-xs text-foreground/70">
                      {skill}
                    </li>
                  ))}
                </ul>

                <div className="mt-5 flex flex-wrap gap-2">
                  {primaryEntry && (
                    <button
                      type="button"
                      onClick={() => onSelectEntry(primaryEntry)}
                      className="rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-accent"
                    >
                      View
                    </button>
                  )}
                  {cvEntry && cvEntry.kind === "cv" && !isPending(cvEntry) && (
                    <SafeLink
                      href={cvEntry.fileUrl}
                      download
                      className="rounded-full bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground"
                    >
                      Download
                    </SafeLink>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
