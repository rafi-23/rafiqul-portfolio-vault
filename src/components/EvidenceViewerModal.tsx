"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ExternalLink, Link2, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { fadeVariants, modalContentVariants } from "@/lib/motion";
import { buildProofUrl, getProofMeta } from "@/lib/proofMeta";
import { formatEntryDate, formatEntryDateRange, hasResource, isPending } from "@/lib/vaultQuery";
import { getSafeEmbedUrl } from "@/security/urlGuard";
import type { VaultEntry } from "@/types/vault";
import { PendingBadge } from "./PendingBadge";
import { SafeLink } from "./SafeLink";
import { useCopyToClipboard } from "./useCopyToClipboard";

interface EvidenceViewerModalProps {
  readonly entry: VaultEntry | null;
  readonly onClose: () => void;
}

/**
 * Accessible evidence viewer: inline PDFs, guarded YouTube embeds (never a
 * raw iframe to an unvalidated URL — see `getSafeEmbedUrl`), project/event
 * case studies, and guarded external links via `SafeLink`.
 */
const KIND_LABEL: Record<VaultEntry["kind"], string> = {
  cv: "Curriculum vitae",
  project: "Project",
  video: "Recording",
  pdf: "Document",
  link: "Link",
  event: "Event",
  experience: "Experience",
  leadership: "Leadership",
  education: "Education",
  award: "Award",
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

export function EvidenceViewerModal({ entry, onClose }: EvidenceViewerModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  // The parent passes a fresh arrow each render; keeping it in a ref means
  // the open/close effect below runs once per open, not on every render
  // (which would otherwise steal focus back to the dialog mid-interaction).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const isOpen = entry !== null;

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) {
        return;
      }
      // Keep Tab / Shift+Tab cycling inside the dialog.
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [isOpen]);

  const tags = entry?.tags ?? [];

  return (
    <AnimatePresence>
      {entry && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--scrim)] p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
          variants={fadeVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="evidence-modal-heading"
            aria-describedby="evidence-modal-description"
            tabIndex={-1}
            variants={modalContentVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[4px] border border-rule bg-background shadow-[0_1px_0_var(--sheen)_inset,0_24px_60px_-30px_rgb(0_0_0/0.35)] focus:outline-none sm:max-h-[88vh] sm:rounded-[4px]"
          >
            {/* Document chrome: what this is, and how to leave. */}
            <div className="flex items-center justify-between gap-4 border-b border-border bg-surface px-5 py-3 sm:px-7">
              <p className="ed-eyebrow flex min-w-0 items-center gap-3">
                <span className="text-accent">{KIND_LABEL[entry.kind]}</span>
                <span aria-hidden="true" className="h-px w-5 bg-rule" />
                <span className="truncate normal-case tracking-normal">{entry.id}</span>
              </p>
              <div className="flex shrink-0 items-center gap-3">
                <span className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
                  <kbd className="ed-kbd">Esc</kbd>
                  <span className="ed-eyebrow">to close</span>
                </span>
                <button type="button" onClick={onClose} aria-label="Close viewer" className="ed-btn ed-btn-icon h-8 w-8 border-border">
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto overscroll-contain px-5 pb-8 pt-7 sm:px-9 sm:pt-9">
              <h2 id="evidence-modal-heading" className="ed-display text-[clamp(1.75rem,1.4rem+1.6vw,2.5rem)] text-foreground">
                {entry.title}
              </h2>
              {isPending(entry) && <PendingBadge className="mt-4" />}
              <p id="evidence-modal-description" className="ed-prose mt-4 text-[1.0625rem] text-foreground/80">
                {entry.description}
              </p>

              <ProofSummary entry={entry} />

              <div className="mt-8 border-t border-border pt-7">{renderEvidenceBody(entry)}</div>

              {tags.length > 0 && (
                <div className="mt-8 flex flex-wrap items-baseline gap-x-3 gap-y-2 border-t border-border pt-5">
                  <span className="ed-eyebrow">Filed under</span>
                  <ul className="flex flex-wrap gap-1">
                    {tags.map((tag) => (
                      <li key={tag} className="ed-tag">
                        {tag}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * The at-a-glance proof record: type / year / organization, highlights,
 * a direct link to the underlying resource, and a copyable deep link
 * (`?proof=<id>`) that reopens this exact viewer.
 */
function ProofSummary({ entry }: { readonly entry: VaultEntry }) {
  const meta = getProofMeta(entry);
  const { state, copy } = useCopyToClipboard();
  const pending = isPending(entry);
  const highlights = entry.highlights ?? [];
  const linkProtocols = entry.kind === "link" ? (["https:", "mailto:", "tel:"] as const) : undefined;

  return (
    <div className="mt-6 space-y-5">
      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-[4px] border border-border bg-border sm:grid-cols-3">
        <div className="bg-surface px-4 py-3">
          <dt className="ed-eyebrow">Type</dt>
          <dd className="mt-1 text-sm font-semibold capitalize text-foreground">{meta.typeLabel}</dd>
        </div>
        <div className="bg-surface px-4 py-3">
          <dt className="ed-eyebrow">Year</dt>
          <dd className="mt-1 text-sm font-semibold text-foreground">
            {meta.year !== null ? meta.year : pending ? <PendingBadge /> : "Undated"}
          </dd>
        </div>
        <div className="bg-surface px-4 py-3">
          <dt className="ed-eyebrow">{meta.organization?.label ?? "Organization"}</dt>
          <dd className="mt-1 break-words text-sm font-semibold text-foreground">{meta.organization?.value ?? "—"}</dd>
        </div>
      </dl>

      {highlights.length > 0 && (
        <div>
          <p className="ed-eyebrow">Highlights</p>
          <ul className="mt-2 space-y-1.5">
            {highlights.map((item) => (
              <li key={item} className="flex gap-2 text-[0.9375rem] leading-relaxed text-foreground/85">
                <Check aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-accent" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void copy(buildProofUrl(window.location.origin, window.location.pathname, entry.id), "proof")}
          className="ed-btn ed-btn-sm"
        >
          {state === "copied" ? <Check aria-hidden="true" className="h-4 w-4" /> : <Link2 aria-hidden="true" className="h-4 w-4" />}
          {state === "copied" ? "Proof link copied" : "Copy Proof Link"}
        </button>
        {meta.resource && (
          <SafeLink href={meta.resource.url} allowedProtocols={linkProtocols} className="ed-btn ed-btn-sm ed-btn-primary">
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
            {meta.resource.label}
          </SafeLink>
        )}
        <p role="status" aria-live="polite" className="ed-meta min-h-[1.25rem] basis-full text-accent sm:ml-1 sm:basis-auto">
          {state === "copied"
            ? "Link copied — it opens this proof directly."
            : state === "failed"
              ? "Couldn't copy automatically — copy the link from the address bar."
              : ""}
        </p>
      </div>
    </div>
  );
}

function renderEvidenceBody(entry: VaultEntry) {
  switch (entry.kind) {
    case "pdf":
      return <PdfEmbed fileUrl={entry.fileUrl} pending={isPending(entry)} />;
    case "cv":
      return entry.format === "pdf" ? (
        <PdfEmbed fileUrl={entry.fileUrl} pending={isPending(entry)} />
      ) : (
        <DownloadOnly fileUrl={entry.fileUrl} label="Download CV (.docx)" pending={isPending(entry)} />
      );
    case "video":
      return <VideoEmbed entry={entry} />;
    case "project":
      return <ProjectDetails entry={entry} />;
    case "event":
      return <EventDetails entry={entry} />;
    case "link":
      return !hasResource(entry.url) ? (
        <PendingFilePreview path={entry.url} />
      ) : (
        <SafeLink
          href={entry.url}
          allowedProtocols={["https:", "mailto:", "tel:"]}
          className="ed-btn ed-btn-primary"
        >
          Visit link
        </SafeLink>
      );
    case "experience":
      return (
        <RoleDetails
          label={entry.company}
          dateRange={formatEntryDateRange(entry)}
          pending={isPending(entry)}
          achievements={entry.achievements}
          url={entry.companyUrl}
        />
      );
    case "leadership":
      return (
        <RoleDetails
          label={entry.organization}
          dateRange={formatEntryDateRange(entry)}
          pending={isPending(entry)}
          achievements={entry.achievements}
          url={entry.organizationUrl}
        />
      );
    case "education":
      return (
        <RoleDetails
          label={entry.institution}
          dateRange={formatEntryDateRange(entry)}
          pending={isPending(entry)}
          achievements={entry.achievements}
          url={entry.institutionUrl}
        />
      );
    case "award":
      return (
        <RoleDetails
          label={entry.issuer}
          dateRange={formatEntryDate(entry)}
          pending={isPending(entry)}
          url={entry.credentialUrl ?? entry.certificateFileUrl}
        />
      );
  }
}

/**
 * `pending` entries point at a path under `public/cvs`/`public/pdfs` that
 * hasn't been filled in yet — embedding or linking to it would just 404.
 * Show an honest structured-preview placeholder instead of a broken
 * iframe/download link; once the real file lands at that path, this
 * entry's `sourceStatus` should be cleared and it will render normally.
 */
function PdfEmbed({ fileUrl, pending }: { readonly fileUrl: string; readonly pending: boolean }) {
  if (pending || !hasResource(fileUrl)) {
    return <PendingFilePreview path={fileUrl} />;
  }
  return (
    <div>
      <div className="ed-panel p-1.5">
        <iframe src={fileUrl} title="Document preview" className="h-[62vh] w-full rounded-[1px] bg-surface" />
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="ed-meta truncate">{fileUrl}</span>
        <SafeLink href={fileUrl} download className="ed-btn ed-btn-sm shrink-0">
          Download
        </SafeLink>
      </div>
    </div>
  );
}

function DownloadOnly({ fileUrl, label, pending }: { readonly fileUrl: string; readonly label: string; readonly pending: boolean }) {
  if (pending || !hasResource(fileUrl)) {
    return <PendingFilePreview path={fileUrl} />;
  }
  return (
    <SafeLink href={fileUrl} download className="ed-btn ed-btn-primary">
      {label}
    </SafeLink>
  );
}

function PendingFilePreview({ path }: { readonly path: string }) {
  if (!hasResource(path)) {
    return (
      <div className="border border-dashed border-rule px-6 py-10 text-center">
        <p className="ed-eyebrow">Proof not attached yet</p>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
          The file or link for this record hasn&apos;t been added yet. It will open here once it&apos;s attached.
        </p>
      </div>
    );
  }
  return (
    <div className="border border-dashed border-rule px-6 py-10 text-center">
      <p className="ed-eyebrow">Awaiting source document</p>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
        This record is pending verification. Once the real file is added at
      </p>
      <p className="mt-2 font-mono text-xs text-foreground">{path}</p>
      <p className="mt-2 text-sm text-muted">it will preview and download here.</p>
    </div>
  );
}

function VideoEmbed({ entry }: { readonly entry: Extract<VaultEntry, { kind: "video" }> }) {
  const embedUrl = entry.provider === "youtube" ? getSafeEmbedUrl(entry.url, "youtube") : null;

  if (embedUrl) {
    return (
      <div className="ed-panel aspect-video overflow-hidden p-1.5">
        <iframe
          src={embedUrl}
          title={entry.title}
          allow="encrypted-media; picture-in-picture"
          allowFullScreen
          className="h-full w-full rounded-[1px]"
        />
      </div>
    );
  }

  if (isPending(entry) || !hasResource(entry.url)) {
    return (
      <div className="border border-dashed border-rule px-6 py-10 text-center text-sm text-muted">
        Recording pending verification — source not yet confirmed.
      </div>
    );
  }

  return (
    <div className="ed-panel flex flex-wrap items-center justify-between gap-4 p-5 text-sm text-muted">
      <p>This recording can&apos;t be embedded directly.</p>
      <div>
        <SafeLink href={entry.url} className="ed-btn ed-btn-sm">
          Watch externally
        </SafeLink>
      </div>
    </div>
  );
}

/** A catalogue-record style metadata list: mono labels in a margin column, values beside them. */
function RecordFields({ fields }: { readonly fields: readonly (readonly [string, ReactNode])[] }) {
  const present = fields.filter(([, value]) => value !== undefined && value !== null && value !== "");
  if (present.length === 0) {
    return null;
  }
  return (
    <dl className="ed-ledger border-y border-border">
      {present.map(([label, value]) => (
        <div key={label} className="grid gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6">
          <dt className="ed-eyebrow pt-0.5">{label}</dt>
          <dd className="text-[0.9375rem] text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ProjectDetails({ entry }: { readonly entry: Extract<VaultEntry, { kind: "project" }> }) {
  const pending = isPending(entry);
  return (
    <div className="space-y-6">
      <RecordFields
        fields={[
          ["Role", entry.role],
          ["Status", <span key="status" className="capitalize">{entry.status}</span>],
          ["Period", pending ? <PendingBadge key="period" /> : <span key="period" className="ed-meta text-foreground">{formatEntryDateRange(entry)}</span>],
          [
            "Built with",
            entry.techStack.length > 0 ? (
              <ul key="stack" className="flex flex-wrap gap-1">
                {entry.techStack.map((tech) => (
                  <li key={tech} className="ed-tag">
                    {tech}
                  </li>
                ))}
              </ul>
            ) : undefined,
          ],
        ]}
      />
      {entry.links.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {entry.links.map((link) => (
            <SafeLink key={link.url} href={link.url} className="ed-btn ed-btn-sm">
              {link.label}
            </SafeLink>
          ))}
        </div>
      )}
    </div>
  );
}

function EventDetails({ entry }: { readonly entry: Extract<VaultEntry, { kind: "event" }> }) {
  const pending = isPending(entry);
  return (
    <div className="space-y-6">
      <RecordFields
        fields={[
          ["Role", entry.role],
          ["Format", <span key="format" className="capitalize">{entry.format}</span>],
          ["Location", entry.location],
          ["Date", pending ? <PendingBadge key="date" /> : <span key="date" className="ed-meta text-foreground">{formatEntryDateRange(entry)}</span>],
        ]}
      />
      {entry.url && (
        <SafeLink href={entry.url} className="ed-btn ed-btn-sm">
          Event page
        </SafeLink>
      )}
    </div>
  );
}

interface RoleDetailsProps {
  readonly label: string;
  readonly dateRange: string;
  readonly pending: boolean;
  readonly achievements?: readonly string[];
  readonly url?: string;
}

function RoleDetails({ label, dateRange, pending, achievements, url }: RoleDetailsProps) {
  return (
    <div className="space-y-6">
      <RecordFields
        fields={[
          ["Institution", label],
          ["Period", pending ? <PendingBadge key="period" /> : <span key="period" className="ed-meta text-foreground">{dateRange}</span>],
        ]}
      />
      {achievements && achievements.length > 0 && (
        <div>
          <p className="ed-eyebrow">Notes</p>
          <ol className="mt-3 space-y-2.5">
            {achievements.map((item, position) => (
              <li key={item} className="grid grid-cols-[2rem_minmax(0,1fr)] text-[0.9375rem] leading-relaxed text-foreground/85">
                <span className="ed-num pt-1">{String(position + 1).padStart(2, "0")}</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {url && (
        <SafeLink href={url} className="ed-btn ed-btn-sm">
          Learn more
        </SafeLink>
      )}
    </div>
  );
}
