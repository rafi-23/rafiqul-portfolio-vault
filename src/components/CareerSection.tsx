"use client";

import { formatEntryDateRange, isPending, sortByDateDesc } from "@/lib/vaultQuery";
import type { TrackId } from "@/types/profile";
import { PendingBadge } from "./PendingBadge";
import { useProfileData } from "./ProfileDataContext";
import { SectionHeader } from "./SectionHeader";

interface CareerSectionProps {
  readonly track: TrackId;
}

interface CareerRow {
  readonly id: string;
  readonly role: string;
  readonly place: string;
  readonly description: string;
  readonly dateRange: string;
  readonly pending: boolean;
}

export function CareerSection({ track }: CareerSectionProps) {
  const { index } = useProfileData();
  const experience: CareerRow[] = sortByDateDesc(index.getEntriesByKind("experience"))
    .filter((entry) => track === "all" || entry.trackIds.includes(track))
    .map((entry) => ({
      id: entry.id,
      role: entry.role,
      place: entry.company,
      description: entry.description,
      dateRange: formatEntryDateRange(entry),
      pending: isPending(entry),
    }));
  const leadership: CareerRow[] = sortByDateDesc(index.getEntriesByKind("leadership"))
    .filter((entry) => track === "all" || entry.trackIds.includes(track))
    .map((entry) => ({
      id: entry.id,
      role: entry.role,
      place: entry.organization,
      description: entry.description,
      dateRange: formatEntryDateRange(entry),
      pending: isPending(entry),
    }));

  if (experience.length === 0 && leadership.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="career-heading" className="ed-section">
      <div className="ed-shell">
        <SectionHeader id="career-heading" eyebrow="Record" title="Experience & Leadership" />
        <div className="space-y-14">
          {experience.length > 0 && <CareerLedger letter="A" label="Experience" rows={experience} />}
          {leadership.length > 0 && <CareerLedger letter="B" label="Leadership" rows={leadership} />}
        </div>
      </div>
    </section>
  );
}

interface CareerLedgerProps {
  readonly letter: string;
  readonly label: string;
  readonly rows: readonly CareerRow[];
}

/** A hairline-ruled ledger: dates in a narrow margin column, the role and narrative beside it. */
function CareerLedger({ letter, label, rows }: CareerLedgerProps) {
  return (
    <div className="grid gap-4 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-8">
      <h3 className="ed-eyebrow md:pt-6">
        <span className="text-accent">{letter}.</span> {label}
      </h3>
      <ol className="ed-ledger border-y border-border">
        {rows.map((row) => (
          <li key={row.id} className="grid gap-x-8 gap-y-2 py-6 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <p className="font-serif text-xl leading-snug text-foreground">
                {row.role}
                <span className="text-muted"> — {row.place}</span>
              </p>
              <p className="ed-prose mt-2 text-[0.9375rem] text-muted">{row.description}</p>
            </div>
            <div className="sm:text-right">
              {row.pending ? <PendingBadge /> : <p className="ed-meta whitespace-nowrap">{row.dateRange}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
