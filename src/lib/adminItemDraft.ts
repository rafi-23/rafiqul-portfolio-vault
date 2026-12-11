import { PENDING_DATE, PENDING_RESOURCE_URL } from "@/data/profileData";
import type { TrackId } from "@/types/profile";
import type {
  CVFormat,
  EventFormat,
  EventRole,
  LinkCategory,
  PDFCategory,
  ProjectStatus,
  VaultEntry,
  VaultVisibility,
  VideoProvider,
} from "@/types/vault";
import {
  hostLabel,
  normalizeDate,
  normalizeUrl,
  optionalText,
  slugify,
  toLines,
  toList,
  uniqueId,
  youtubeIdFrom,
  type CleanResult,
} from "./adminDefaults";
import { hasResource } from "./vaultQuery";

/**
 * The Admin Studio "vault item" form as plain strings — every box optional.
 * `buildEntryFromDraft` turns any draft, however empty, into a valid
 * `VaultEntry` (which the server then re-validates with the strict schema).
 */

export type DraftKind = "project" | "video" | "pdf" | "link" | "event" | "cv";

export const DRAFT_KIND_LABEL: Record<DraftKind, string> = {
  project: "Project",
  video: "Video",
  pdf: "PDF document",
  link: "Link",
  event: "Event",
  cv: "CV",
};

/** Noun used in generated titles/notes ("Untitled project"). */
const KIND_NOUN: Record<DraftKind, string> = {
  project: "project",
  video: "video",
  pdf: "document",
  link: "link",
  event: "event",
  cv: "CV",
};

export interface ItemDraft {
  kind: DraftKind;
  title: string;
  /** Desk / Track: both desks by default. */
  track: TrackId;
  place: string;
  year: string;
  link: string;
  note: string;
  /** One per line. */
  proofPoints: string;
  /** Comma-separated. */
  tags: string;
  visibility: VaultVisibility;
  featured: boolean;
  // ---- "More details" (all optional; sensible defaults) ----
  role: string;
  status: ProjectStatus;
  techStack: string;
  eventName: string;
  eventRole: EventRole;
  eventFormat: EventFormat;
  pdfCategory: PDFCategory;
  linkCategory: LinkCategory;
  /** "auto" = inferred from the link. */
  provider: VideoProvider | "auto";
  videoId: string;
  /** "auto" = inferred from the file extension. */
  format: CVFormat | "auto";
  language: string;
  version: string;
  isPrimary: boolean;
}

export function emptyDraft(): ItemDraft {
  return {
    kind: "project",
    title: "",
    track: "all",
    place: "",
    year: "",
    link: "",
    note: "",
    proofPoints: "",
    tags: "",
    visibility: "public",
    featured: false,
    role: "",
    status: "live",
    techStack: "",
    eventName: "",
    eventRole: "organizer",
    eventFormat: "in-person",
    pdfCategory: "other",
    linkCategory: "other",
    provider: "auto",
    videoId: "",
    format: "auto",
    language: "",
    version: "",
    isPrimary: false,
  };
}

function knownDate(date: string | undefined): string {
  return date && date !== PENDING_DATE ? date : "";
}

function knownLink(url: string | undefined): string {
  return hasResource(url) ? url : "";
}

/** Pre-fills the form from a saved entry (placeholders come back as blank boxes). */
export function draftFromEntry(entry: VaultEntry): ItemDraft {
  const draft: ItemDraft = {
    ...emptyDraft(),
    kind: (["project", "video", "pdf", "link", "event", "cv"] as const).find((kind) => kind === entry.kind) ?? "project",
    title: entry.title,
    track: entry.trackIds.length === 1 ? entry.trackIds[0] : "all",
    place: entry.place ?? "",
    note: entry.description,
    proofPoints: (entry.highlights ?? []).join("\n"),
    tags: (entry.tags ?? []).join(", "),
    visibility: entry.visibility,
    featured: entry.featured ?? false,
  };
  switch (entry.kind) {
    case "cv":
      return { ...draft, year: knownDate(entry.createdAt), link: knownLink(entry.fileUrl), format: entry.format, language: entry.language, version: entry.version, isPrimary: entry.isPrimary };
    case "pdf":
      return { ...draft, year: knownDate(entry.createdAt), link: knownLink(entry.fileUrl), pdfCategory: entry.category };
    case "link":
      return { ...draft, year: knownDate(entry.createdAt), link: knownLink(entry.url), linkCategory: entry.category };
    case "video":
      return { ...draft, year: knownDate(entry.publishedAt), link: knownLink(entry.url), provider: entry.provider, videoId: entry.videoId };
    case "event":
      return {
        ...draft,
        year: knownDate(entry.startDate),
        link: knownLink(entry.url),
        place: entry.place ?? entry.location ?? "",
        eventName: entry.eventName === entry.title ? "" : entry.eventName,
        eventRole: entry.role,
        eventFormat: entry.format,
      };
    case "project":
      return {
        ...draft,
        year: knownDate(entry.startDate),
        link: knownLink(entry.links[0]?.url),
        role: entry.role ?? "",
        status: entry.status,
        techStack: entry.techStack.join(", "),
      };
    default:
      return draft;
  }
}

interface BuildOptions {
  /** The saved entry being edited, if any — fields this form doesn't expose are kept. */
  readonly existing?: VaultEntry;
  /** Every id already in use, so a new item never collides (e.g. two "Untitled project"s). */
  readonly takenIds: ReadonlySet<string>;
  /** Today as YYYY-MM-DD (injected for deterministic tests). */
  readonly today: string;
}

function inferProvider(url: string | undefined): VideoProvider {
  if (!url) {
    return "youtube";
  }
  if (/youtu\.?be/i.test(url)) {
    return "youtube";
  }
  if (/vimeo\.com/i.test(url)) {
    return "vimeo";
  }
  return "self-hosted";
}

/**
 * Builds a schema-valid entry from any draft. Blank boxes become clean
 * defaults; a missing year or proof link marks the entry
 * `pending-verification` (with the PENDING_* sentinels) so the site shows
 * "Pending verification" / "Proof not attached yet" instead of a made-up
 * date or a broken link. Returns notices describing every default applied.
 */
export function buildEntryFromDraft(draft: ItemDraft, { existing, takenIds, today }: BuildOptions): CleanResult<VaultEntry> {
  const notices: string[] = [];
  const kind = draft.kind;
  const noun = KIND_NOUN[kind];
  const place = optionalText(draft.place);

  const title = optionalText(draft.title) ?? (place ? `${DRAFT_KIND_LABEL[kind]} · ${place}` : `Untitled ${noun}`);
  if (!optionalText(draft.title)) {
    notices.push(`No title — saved as “${title}”.`);
  }

  const year = normalizeDate(draft.year, "Year");
  notices.push(...year.notices);

  const link = normalizeUrl(
    draft.link,
    "Link",
    kind === "link" ? { allowedProtocols: ["https:", "mailto:", "tel:"] } : {},
  );
  notices.push(...link.notices);

  const description =
    optionalText(draft.note) ??
    (place || year.value
      ? `${DRAFT_KIND_LABEL[kind]}${place ? ` · ${place}` : ""}${year.value ? ` · ${year.value.slice(0, 4)}` : ""} — details to follow.`
      : "Details to follow.");

  const highlights = toLines(draft.proofPoints);
  const tags = toList(draft.tags);

  const needsResource = kind === "cv" || kind === "pdf" || kind === "link" || kind === "video";
  const missingResource = needsResource && !link.value;
  if (missingResource) {
    notices.push(`No link or file yet — shown as “Proof not attached yet” until you add one.`);
  }
  const datedByEvent = kind === "project" || kind === "event" || kind === "video";
  const missingDate = datedByEvent && !year.value;
  if (missingDate) {
    notices.push(`No year — the date shows as “Pending verification”.`);
  }
  const pending = missingResource || missingDate;

  const primaryDate = year.value ?? PENDING_DATE;
  const resourceUrl = link.value ?? PENDING_RESOURCE_URL;
  const id = existing?.id ?? uniqueId(`${kind}-${slugify(title)}`, takenIds);

  const base = {
    id,
    title,
    description,
    place,
    tags: tags.length > 0 ? tags : undefined,
    highlights: highlights.length > 0 ? highlights : undefined,
    visibility: draft.visibility,
    featured: draft.featured ? true : undefined,
    trackIds: [draft.track],
    // `undefined` (not omitted) so an edit that fills the gaps clears an
    // earlier pending flag when layered over the existing entry.
    sourceStatus: pending ? ("pending-verification" as const) : undefined,
    createdAt: existing?.createdAt ?? (needsResource && !datedByEvent && year.value ? year.value : today),
    updatedAt: today,
  };

  let built: VaultEntry;
  switch (kind) {
    case "cv": {
      const inferredFormat: CVFormat = /\.docx(\?|#|$)/i.test(link.value ?? "") ? "docx" : "pdf";
      built = {
        ...base,
        kind: "cv",
        format: draft.format === "auto" ? inferredFormat : draft.format,
        fileUrl: resourceUrl,
        language: optionalText(draft.language) ?? "en",
        version: optionalText(draft.version) ?? year.value ?? today,
        isPrimary: draft.isPrimary,
      };
      break;
    }
    case "pdf":
      built = { ...base, kind: "pdf", category: draft.pdfCategory, fileUrl: resourceUrl };
      break;
    case "link":
      built = { ...base, kind: "link", category: draft.linkCategory, url: resourceUrl };
      break;
    case "video": {
      const provider = draft.provider === "auto" ? inferProvider(link.value) : draft.provider;
      built = {
        ...base,
        kind: "video",
        provider,
        url: resourceUrl,
        videoId: optionalText(draft.videoId) ?? (link.value ? youtubeIdFrom(link.value) : undefined) ?? slugify(title),
        publishedAt: primaryDate,
      };
      break;
    }
    case "event":
      built = {
        ...base,
        kind: "event",
        eventName: optionalText(draft.eventName) ?? title,
        role: draft.eventRole,
        format: draft.eventFormat,
        location: place,
        startDate: primaryDate,
        url: link.value,
      };
      break;
    case "project": {
      const previousLinks = existing?.kind === "project" ? existing.links.slice(1) : [];
      built = {
        ...base,
        kind: "project",
        slug: slugify(title),
        role: optionalText(draft.role),
        status: draft.status,
        techStack: toList(draft.techStack),
        links: link.value
          ? [{ label: hostLabel(link.value) ?? "Project link", url: link.value, kind: "other" as const }, ...previousLinks]
          : previousLinks,
        startDate: primaryDate,
      };
      break;
    }
  }

  // Keep fields this form doesn't expose (order, endDate, cover image…) on edit.
  const value = existing && existing.kind === built.kind ? ({ ...existing, ...built } as VaultEntry) : built;
  return { value: stripUndefined(value), notices };
}

/** Drops `undefined` keys so the JSON body (and stored record) stays clean. */
function stripUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined)) as T;
}
