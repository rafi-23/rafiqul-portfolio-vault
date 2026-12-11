"use client";

import { getSafeEmbedUrl } from "@/security/urlGuard";
import type { CustomSection, CustomSectionEntry } from "@/types/adminStore";
import { SafeLink } from "./SafeLink";
import { SectionHeader } from "./SectionHeader";

interface CustomSectionRendererProps {
  readonly section: CustomSection;
}

const LAYOUT_EYEBROW: Record<CustomSection["layout"], string> = {
  cards: "Collection",
  list: "Register",
  timeline: "Chronology",
  "media-grid": "Plates",
};

/**
 * Renders an admin-defined custom section in one of four layouts. Entry
 * media (`pdfUrl`/`videoUrl`) only ever reaches the DOM through
 * `getSafeEmbedUrl`/`SafeLink` — the same guarded path as every other
 * vault entry, never a raw `<iframe src={...}>` on unvalidated input.
 */
export function CustomSectionRenderer({ section }: CustomSectionRendererProps) {
  if (!section.visible || section.entries.length === 0) {
    return null;
  }

  const headingId = `custom-section-${section.id}`;

  return (
    <section aria-labelledby={headingId} className="ed-section">
      <div className="ed-shell">
        <SectionHeader id={headingId} eyebrow={LAYOUT_EYEBROW[section.layout]} title={section.title} lede={section.subtitle} />
        {section.layout === "cards" && <CardsLayout entries={section.entries} />}
        {section.layout === "list" && <ListLayout entries={section.entries} />}
        {section.layout === "timeline" && <TimelineLayout entries={section.entries} />}
        {section.layout === "media-grid" && <MediaGridLayout entries={section.entries} />}
      </div>
    </section>
  );
}

interface LayoutProps {
  readonly entries: readonly CustomSectionEntry[];
}

function catalogueNumber(position: number): string {
  return String(position + 1).padStart(2, "0");
}

function CardsLayout({ entries }: LayoutProps) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map((entry, position) => (
        <li key={entry.id} className="flex">
          <article className="ed-card flex w-full flex-col p-5">
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <span className="ed-num">Nº {catalogueNumber(position)}</span>
              {entry.date && <span className="ed-meta">{entry.date}</span>}
            </div>
            <h3 className="mt-4 font-serif text-[1.3125rem] leading-snug text-foreground text-balance">{entry.title}</h3>
            {entry.description && <p className="mt-2 text-sm leading-relaxed text-muted">{entry.description}</p>}
            <EntryTags tags={entry.tags} />
            <EntryActions entry={entry} embedded={false} className="mt-auto pt-5" />
          </article>
        </li>
      ))}
    </ul>
  );
}

function ListLayout({ entries }: LayoutProps) {
  return (
    <ol className="ed-ledger border-y border-border">
      {entries.map((entry, position) => (
        <li key={entry.id} className="grid gap-x-6 gap-y-3 py-6 sm:grid-cols-[3rem_minmax(0,1fr)_auto]">
          <span className="ed-num pt-1.5">{catalogueNumber(position)}</span>
          <div className="min-w-0">
            <h3 className="font-serif text-xl leading-snug text-foreground">{entry.title}</h3>
            {entry.description && <p className="ed-prose mt-1.5 text-[0.9375rem] text-muted">{entry.description}</p>}
            <EntryTags tags={entry.tags} />
          </div>
          <div className="flex flex-col gap-3 sm:items-end">
            {entry.date && <span className="ed-meta whitespace-nowrap">{entry.date}</span>}
            <EntryActions entry={entry} embedded={false} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function TimelineLayout({ entries }: LayoutProps) {
  return (
    <ol className="relative md:ml-[11rem]">
      {/* The spine: a single hairline the markers sit on. */}
      <span aria-hidden="true" className="absolute bottom-2 left-[5px] top-2 w-px bg-rule" />
      {entries.map((entry) => (
        <li key={entry.id} className="relative pb-10 pl-8 last:pb-0">
          <span
            aria-hidden="true"
            className="absolute left-0 top-[0.55rem] h-[11px] w-[11px] rounded-full border border-accent bg-background"
          />
          {entry.date && (
            <p className="ed-meta text-accent md:absolute md:-left-[11rem] md:top-[0.4rem] md:w-[9.5rem] md:text-right">
              {entry.date}
            </p>
          )}
          <div className="mt-1 md:mt-0">
            <h3 className="font-serif text-xl leading-snug text-foreground">{entry.title}</h3>
            {entry.description && <p className="ed-prose mt-2 text-[0.9375rem] text-muted">{entry.description}</p>}
            <EntryTags tags={entry.tags} />
            <EntryActions entry={entry} embedded={false} className="mt-4" />
          </div>
        </li>
      ))}
    </ol>
  );
}

function MediaGridLayout({ entries }: LayoutProps) {
  return (
    <ul className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map((entry, position) => {
        const embedUrl = entry.videoUrl ? getSafeEmbedUrl(entry.videoUrl, "youtube") : null;
        return (
          <li key={entry.id}>
            <figure className="flex h-full flex-col">
              <div className="ed-panel aspect-video overflow-hidden p-1.5">
                {embedUrl ? (
                  <iframe
                    src={embedUrl}
                    title={entry.title}
                    allow="encrypted-media; picture-in-picture"
                    allowFullScreen
                    loading="lazy"
                    className="h-full w-full rounded-[1px] bg-foreground/5"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center border border-dashed border-rule">
                    <span className="ed-eyebrow">Plate {catalogueNumber(position)}</span>
                  </div>
                )}
              </div>
              <figcaption className="mt-4 flex flex-1 flex-col">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="ed-num">Fig. {catalogueNumber(position)}</span>
                  {entry.date && <span className="ed-meta">{entry.date}</span>}
                </div>
                <h3 className="mt-2 font-serif text-lg leading-snug text-foreground">{entry.title}</h3>
                {entry.description && <p className="mt-1.5 text-sm leading-relaxed text-muted">{entry.description}</p>}
                <EntryTags tags={entry.tags} />
                <EntryActions entry={entry} embedded={Boolean(embedUrl)} className="mt-auto pt-4" />
              </figcaption>
            </figure>
          </li>
        );
      })}
    </ul>
  );
}

function EntryTags({ tags }: { readonly tags?: readonly string[] }) {
  if (!tags || tags.length === 0) {
    return null;
  }
  return (
    <ul className="mt-3 flex flex-wrap gap-1" aria-label="Tags">
      {tags.map((tag) => (
        <li key={tag} className="ed-tag">
          {tag}
        </li>
      ))}
    </ul>
  );
}

interface EntryActionsProps {
  readonly entry: CustomSectionEntry;
  /** True when the video is already embedded inline, so a "Watch" link would be redundant. */
  readonly embedded: boolean;
  readonly className?: string;
}

function EntryActions({ entry, embedded, className }: EntryActionsProps) {
  const showVideo = Boolean(entry.videoUrl) && !embedded;
  if (!entry.pdfUrl && !showVideo && !entry.url) {
    return null;
  }
  return (
    <div className={`flex flex-wrap gap-x-5 gap-y-2 ${className ?? ""}`}>
      {entry.pdfUrl && (
        <SafeLink href={entry.pdfUrl} className="ed-link text-sm">
          View PDF
        </SafeLink>
      )}
      {showVideo && entry.videoUrl && (
        <SafeLink href={entry.videoUrl} className="ed-link text-sm">
          Watch video
        </SafeLink>
      )}
      {entry.url && (
        <SafeLink href={entry.url} className="ed-link text-sm">
          Visit link
        </SafeLink>
      )}
    </div>
  );
}
