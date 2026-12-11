"use client";

import { formatEntryDateRange, isPending, sortByDateDesc } from "@/lib/vaultQuery";
import type { TrackId } from "@/types/profile";
import { PendingBadge } from "./PendingBadge";
import { useProfileData } from "./ProfileDataContext";

interface CareerSectionProps {
  readonly track: TrackId;
}

export function CareerSection({ track }: CareerSectionProps) {
  const { index } = useProfileData();
  const experience = sortByDateDesc(index.getEntriesByKind("experience")).filter(
    (entry) => track === "all" || entry.trackIds.includes(track),
  );
  const leadership = sortByDateDesc(index.getEntriesByKind("leadership")).filter(
    (entry) => track === "all" || entry.trackIds.includes(track),
  );

  if (experience.length === 0 && leadership.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="career-heading" className="border-b border-border">
      <div className="mx-auto max-w-5xl px-6 py-14">
        <h2 id="career-heading" className="text-2xl font-semibold text-foreground">
          Experience & Leadership
        </h2>

        {experience.length > 0 && (
          <>
            <h3 className="mt-8 font-mono text-xs uppercase tracking-wide text-foreground/60">Experience</h3>
            <ol className="mt-3 space-y-3">
              {experience.map((entry) => (
                <li key={entry.id} className="rounded-lg border border-border bg-surface p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold text-foreground">
                      {entry.role} — {entry.company}
                    </p>
                    <p className="font-mono text-xs text-foreground/60">{formatEntryDateRange(entry)}</p>
                  </div>
                  <p className="mt-1 text-sm text-foreground/70">{entry.description}</p>
                  {isPending(entry) && <PendingBadge className="mt-2" />}
                </li>
              ))}
            </ol>
          </>
        )}

        {leadership.length > 0 && (
          <>
            <h3 className="mt-10 font-mono text-xs uppercase tracking-wide text-foreground/60">Leadership</h3>
            <ol className="mt-3 space-y-3">
              {leadership.map((entry) => (
                <li key={entry.id} className="rounded-lg border border-border bg-surface p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold text-foreground">
                      {entry.role} — {entry.organization}
                    </p>
                    <p className="font-mono text-xs text-foreground/60">{formatEntryDateRange(entry)}</p>
                  </div>
                  <p className="mt-1 text-sm text-foreground/70">{entry.description}</p>
                  {isPending(entry) && <PendingBadge className="mt-2" />}
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </section>
  );
}
