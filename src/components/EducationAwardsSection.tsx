"use client";

import { formatEntryDate, isPending } from "@/lib/vaultQuery";
import type { TrackId } from "@/types/profile";
import { PendingBadge } from "./PendingBadge";
import { useProfileData } from "./ProfileDataContext";

interface EducationAwardsSectionProps {
  readonly track: TrackId;
}

export function EducationAwardsSection({ track }: EducationAwardsSectionProps) {
  const { index } = useProfileData();
  const education = index.getEntriesByKind("education").filter(
    (entry) => track === "all" || entry.trackIds.includes(track),
  );
  const awards = index
    .getEntriesByKind("award")
    .filter((entry) => track === "all" || entry.trackIds.includes(track));

  if (education.length === 0 && awards.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="education-awards-heading" className="border-b border-border">
      <div className="mx-auto max-w-5xl px-6 py-14">
        <h2 id="education-awards-heading" className="text-2xl font-semibold text-foreground">
          Education & Awards
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-2">
          {education.length > 0 && (
            <div>
              <h3 className="font-mono text-xs uppercase tracking-wide text-foreground/60">Education</h3>
              <ul className="mt-3 space-y-3">
                {education.map((entry) => (
                  <li key={entry.id} className="rounded-lg border border-border bg-surface p-4">
                    <p className="font-semibold text-foreground">{entry.institution}</p>
                    <p className="text-sm text-foreground/70">
                      {entry.fieldOfStudy} — {entry.degree}
                    </p>
                    {isPending(entry) ? (
                      <PendingBadge className="mt-2" />
                    ) : (
                      <p className="mt-1 font-mono text-xs text-foreground/60">{formatEntryDate(entry)}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {awards.length > 0 && (
            <div>
              <h3 className="font-mono text-xs uppercase tracking-wide text-foreground/60">Awards</h3>
              <ul className="mt-3 space-y-3">
                {awards.map((entry) => (
                  <li key={entry.id} className="rounded-lg border border-border bg-surface p-4">
                    <p className="font-semibold text-foreground">{entry.title}</p>
                    <p className="text-sm text-foreground/70">{entry.issuer}</p>
                    {isPending(entry) ? (
                      <PendingBadge className="mt-2" />
                    ) : (
                      <p className="mt-1 font-mono text-xs text-foreground/60">{formatEntryDate(entry)}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
