"use client";

import { getSafeEmbedUrl } from "@/security/urlGuard";
import type { CustomSection, CustomSectionEntry } from "@/types/adminStore";
import { SafeLink } from "./SafeLink";

interface CustomSectionRendererProps {
  readonly section: CustomSection;
}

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

  return (
    <section aria-labelledby={`custom-section-${section.id}`} className="border-b border-border">
      <div className="mx-auto max-w-5xl px-6 py-14">
        <h2 id={`custom-section-${section.id}`} className="text-2xl font-semibold text-foreground">
          {section.title}
        </h2>
        {section.subtitle && <p className="mt-2 max-w-2xl text-foreground/70">{section.subtitle}</p>}

        <div className="mt-6">
          {section.layout === "timeline" ? (
            <ol className="space-y-4">
              {section.entries.map((entry) => (
                <li key={entry.id}>
                  <CustomEntryCard entry={entry} />
                </li>
              ))}
            </ol>
          ) : (
            <div
              className={
                section.layout === "list"
                  ? "space-y-4"
                  : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              }
            >
              {section.entries.map((entry) => (
                <CustomEntryCard key={entry.id} entry={entry} showMedia={section.layout === "media-grid"} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function CustomEntryCard({ entry, showMedia = false }: { readonly entry: CustomSectionEntry; readonly showMedia?: boolean }) {
  const embedUrl = entry.videoUrl ? getSafeEmbedUrl(entry.videoUrl, "youtube") : null;

  return (
    <article className="h-full rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-foreground">{entry.title}</p>
        {entry.date && <p className="font-mono text-xs text-foreground/60">{entry.date}</p>}
      </div>

      {entry.description && <p className="mt-1 text-sm text-foreground/70">{entry.description}</p>}

      {showMedia && embedUrl && (
        <div className="mt-3 aspect-video overflow-hidden rounded-md border border-border">
          <iframe
            src={embedUrl}
            title={entry.title}
            allow="encrypted-media; picture-in-picture"
            allowFullScreen
            className="h-full w-full"
          />
        </div>
      )}

      {(entry.tags ?? []).length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {(entry.tags ?? []).map((tag) => (
            <span key={tag} className="rounded-full border border-border px-2 py-0.5 font-mono text-[11px] text-foreground/60">
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {entry.pdfUrl && (
          <SafeLink
            href={entry.pdfUrl}
            className="rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:border-accent"
          >
            View PDF
          </SafeLink>
        )}
        {entry.videoUrl && !embedUrl && (
          <SafeLink
            href={entry.videoUrl}
            className="rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:border-accent"
          >
            Watch video
          </SafeLink>
        )}
        {entry.url && (
          <SafeLink
            href={entry.url}
            className="rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:border-accent"
          >
            Visit link
          </SafeLink>
        )}
      </div>
    </article>
  );
}
