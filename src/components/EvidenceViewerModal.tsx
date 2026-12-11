"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { fadeVariants, modalContentVariants } from "@/lib/motion";
import { formatEntryDate, formatEntryDateRange, isPending } from "@/lib/vaultQuery";
import { getSafeEmbedUrl } from "@/security/urlGuard";
import type { VaultEntry } from "@/types/vault";
import { PendingBadge } from "./PendingBadge";
import { SafeLink } from "./SafeLink";

interface EvidenceViewerModalProps {
  readonly entry: VaultEntry | null;
  readonly onClose: () => void;
}

/**
 * Accessible evidence viewer: inline PDFs, guarded YouTube embeds (never a
 * raw iframe to an unvalidated URL — see `getSafeEmbedUrl`), project/event
 * case studies, and guarded external links via `SafeLink`.
 */
export function EvidenceViewerModal({ entry, onClose }: EvidenceViewerModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!entry) {
      return;
    }
    dialogRef.current?.focus();

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [entry, onClose]);

  return (
    <AnimatePresence>
      {entry && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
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
            tabIndex={-1}
            variants={modalContentVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-border bg-background p-6 shadow-xl focus:outline-none"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-wide text-accent">{entry.kind}</p>
                <h2 id="evidence-modal-heading" className="mt-1 text-xl font-semibold text-foreground">
                  {entry.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-full border border-border p-1.5 text-foreground hover:border-accent"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {isPending(entry) && <PendingBadge className="mt-3" />}
            <p className="mt-3 text-sm text-foreground/80">{entry.description}</p>

            <div className="mt-5">{renderEvidenceBody(entry)}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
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
      return (
        <SafeLink
          href={entry.url}
          allowedProtocols={["https:", "mailto:", "tel:"]}
          className="inline-block rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
        >
          Visit link
        </SafeLink>
      );
    case "experience":
      return (
        <RoleDetails
          label={entry.company}
          dateRange={formatEntryDateRange(entry)}
          achievements={entry.achievements}
          url={entry.companyUrl}
        />
      );
    case "leadership":
      return (
        <RoleDetails
          label={entry.organization}
          dateRange={formatEntryDateRange(entry)}
          achievements={entry.achievements}
          url={entry.organizationUrl}
        />
      );
    case "education":
      return (
        <RoleDetails
          label={entry.institution}
          dateRange={formatEntryDateRange(entry)}
          achievements={entry.achievements}
          url={entry.institutionUrl}
        />
      );
    case "award":
      return (
        <RoleDetails
          label={entry.issuer}
          dateRange={formatEntryDate(entry)}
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
  if (pending) {
    return <PendingFilePreview path={fileUrl} />;
  }
  return (
    <div>
      <iframe src={fileUrl} title="Document preview" className="h-[60vh] w-full rounded-md border border-border bg-surface" />
      <div className="mt-3">
        <SafeLink
          href={fileUrl}
          download
          className="inline-block rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:border-accent"
        >
          Download
        </SafeLink>
      </div>
    </div>
  );
}

function DownloadOnly({ fileUrl, label, pending }: { readonly fileUrl: string; readonly label: string; readonly pending: boolean }) {
  if (pending) {
    return <PendingFilePreview path={fileUrl} />;
  }
  return (
    <SafeLink href={fileUrl} download className="inline-block rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground">
      {label}
    </SafeLink>
  );
}

function PendingFilePreview({ path }: { readonly path: string }) {
  return (
    <div className="rounded-md border border-dashed border-border bg-surface p-4 text-sm text-foreground/70">
      <p>Document pending verification — once the real file is added at</p>
      <p className="mt-1 font-mono text-xs text-foreground/60">{path}</p>
      <p className="mt-1">it will preview and download here.</p>
    </div>
  );
}

function VideoEmbed({ entry }: { readonly entry: Extract<VaultEntry, { kind: "video" }> }) {
  const embedUrl = entry.provider === "youtube" ? getSafeEmbedUrl(entry.url, "youtube") : null;

  if (embedUrl) {
    return (
      <div className="aspect-video overflow-hidden rounded-md border border-border">
        <iframe
          src={embedUrl}
          title={entry.title}
          allow="encrypted-media; picture-in-picture"
          allowFullScreen
          className="h-full w-full"
        />
      </div>
    );
  }

  if (isPending(entry)) {
    return (
      <div className="rounded-md border border-border bg-surface p-4 text-sm text-foreground/70">
        Video pending verification — source not yet confirmed.
      </div>
    );
  }

  return (
    <div className="rounded-md border border-border bg-surface p-4 text-sm text-foreground/70">
      <p>This video can&apos;t be embedded directly.</p>
      <div className="mt-3">
        <SafeLink
          href={entry.url}
          className="inline-block rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:border-accent"
        >
          Watch externally
        </SafeLink>
      </div>
    </div>
  );
}

function ProjectDetails({ entry }: { readonly entry: Extract<VaultEntry, { kind: "project" }> }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-foreground/70">
          {entry.role} · {entry.status}
        </p>
        <p className="font-mono text-xs text-foreground/60">{formatEntryDateRange(entry)}</p>
      </div>
      {entry.techStack.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {entry.techStack.map((tech) => (
            <span key={tech} className="rounded-full border border-border px-2 py-0.5 font-mono text-xs text-foreground/70">
              {tech}
            </span>
          ))}
        </div>
      )}
      {entry.links.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {entry.links.map((link) => (
            <SafeLink
              key={link.url}
              href={link.url}
              className="rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:border-accent"
            >
              {link.label}
            </SafeLink>
          ))}
        </div>
      )}
    </div>
  );
}

function EventDetails({ entry }: { readonly entry: Extract<VaultEntry, { kind: "event" }> }) {
  return (
    <div className="space-y-2 text-sm text-foreground/80">
      <p>
        {entry.role} · {entry.format}
        {entry.location ? ` · ${entry.location}` : ""}
      </p>
      <p className="font-mono text-xs text-foreground/60">{formatEntryDateRange(entry)}</p>
      {entry.url && (
        <SafeLink
          href={entry.url}
          className="inline-block rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:border-accent"
        >
          Event link
        </SafeLink>
      )}
    </div>
  );
}

interface RoleDetailsProps {
  readonly label: string;
  readonly dateRange: string;
  readonly achievements?: readonly string[];
  readonly url?: string;
}

function RoleDetails({ label, dateRange, achievements, url }: RoleDetailsProps) {
  return (
    <div className="space-y-3 text-sm text-foreground/80">
      <p className="font-medium text-foreground">{label}</p>
      <p className="font-mono text-xs text-foreground/60">{dateRange}</p>
      {achievements && achievements.length > 0 && (
        <ul className="list-disc space-y-1 pl-5">
          {achievements.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {url && (
        <SafeLink
          href={url}
          className="inline-block rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:border-accent"
        >
          Learn more
        </SafeLink>
      )}
    </div>
  );
}
