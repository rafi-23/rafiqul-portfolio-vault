"use client";

import { hasResource, isPending } from "@/lib/vaultQuery";
import type { VaultEntry } from "@/types/vault";
import { PendingBadge } from "./PendingBadge";
import { useProfileData } from "./ProfileDataContext";
import { SafeLink } from "./SafeLink";
import { SectionHeader } from "./SectionHeader";

interface CVSectionProps {
  readonly onSelectEntry: (entry: VaultEntry) => void;
}

export function CVSection({ onSelectEntry }: CVSectionProps) {
  const { data, index } = useProfileData();

  if (data.cvProfiles.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="cv-heading" className="ed-section">
      <div className="ed-shell">
        <SectionHeader
          id="cv-heading"
          eyebrow="Curricula"
          title="Curricula Vitae"
          lede="Each CV is a different reading of the same record, cut for a particular kind of role."
        />
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.cvProfiles.map((profile, position) => {
            const cvEntry = profile.cvEntryId ? index.getEntryById(profile.cvEntryId) : undefined;
            const videoEntry = profile.videoEntryId ? index.getEntryById(profile.videoEntryId) : undefined;
            const primaryEntry = cvEntry ?? videoEntry;

            return (
              <li key={profile.id} className="flex">
                <article className="ed-card flex w-full flex-col p-6">
                  <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                    <span className="ed-eyebrow text-accent">Edition {String(position + 1).padStart(2, "0")}</span>
                    {primaryEntry && isPending(primaryEntry) && <PendingBadge />}
                  </div>
                  <h3 className="mt-5 font-serif text-2xl leading-tight text-foreground text-balance">{profile.headline}</h3>
                  <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">{profile.summary}</p>

                  {profile.keySkills.length > 0 && (
                    <ul className="mt-5 flex flex-wrap gap-1" aria-label="Key skills">
                      {profile.keySkills.map((skill) => (
                        <li key={skill} className="ed-tag">
                          {skill}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-auto flex flex-wrap gap-2 pt-6">
                    {primaryEntry && (
                      <button type="button" onClick={() => onSelectEntry(primaryEntry)} className="ed-btn ed-btn-sm">
                        Open
                      </button>
                    )}
                    {cvEntry && cvEntry.kind === "cv" && !isPending(cvEntry) && hasResource(cvEntry.fileUrl) && (
                      <SafeLink href={cvEntry.fileUrl} download className="ed-btn ed-btn-primary ed-btn-sm">
                        Download
                      </SafeLink>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
