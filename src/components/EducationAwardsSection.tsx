"use client";

import { formatEntryDate, isPending } from "@/lib/vaultQuery";
import type { TrackId } from "@/types/profile";
import { PendingBadge } from "./PendingBadge";
import { useProfileData } from "./ProfileDataContext";
import { SectionHeader } from "./SectionHeader";

interface EducationAwardsSectionProps {
  readonly track: TrackId;
}

interface HonourRow {
  readonly id: string;
  readonly primary: string;
  readonly secondary: string;
  readonly date: string;
  readonly pending: boolean;
}

export function EducationAwardsSection({ track }: EducationAwardsSectionProps) {
  const { index } = useProfileData();
  const education: HonourRow[] = index
    .getEntriesByKind("education")
    .filter((entry) => track === "all" || entry.trackIds.includes(track))
    .map((entry) => ({
      id: entry.id,
      primary: entry.institution,
      secondary: `${entry.degree} — ${entry.fieldOfStudy}`,
      date: formatEntryDate(entry),
      pending: isPending(entry),
    }));
  const awards: HonourRow[] = index
    .getEntriesByKind("award")
    .filter((entry) => track === "all" || entry.trackIds.includes(track))
    .map((entry) => ({
      id: entry.id,
      primary: entry.title,
      secondary: entry.issuer,
      date: formatEntryDate(entry),
      pending: isPending(entry),
    }));

  if (education.length === 0 && awards.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="education-awards-heading" className="ed-section">
      <div className="ed-shell">
        <SectionHeader id="education-awards-heading" eyebrow="Formation" title="Education & Awards" />
        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 md:gap-10">
          {education.length > 0 && <HonourColumn label="Education" rows={education} />}
          {awards.length > 0 && <HonourColumn label="Awards & Recognition" rows={awards} />}
        </div>
      </div>
    </section>
  );
}

function HonourColumn({ label, rows }: { readonly label: string; readonly rows: readonly HonourRow[] }) {
  return (
    <div>
      <h3 className="ed-eyebrow border-b border-foreground/80 pb-3 text-foreground">{label}</h3>
      <ul className="ed-ledger border-b border-border">
        {rows.map((row) => (
          <li key={row.id} className="flex items-start justify-between gap-6 py-5">
            <div className="min-w-0">
              <p className="font-serif text-lg leading-snug text-foreground">{row.primary}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{row.secondary}</p>
            </div>
            <div className="shrink-0 pt-1 text-right">
              {row.pending ? <PendingBadge /> : <p className="ed-meta">{row.date}</p>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
