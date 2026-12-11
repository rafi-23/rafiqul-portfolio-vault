/**
 * Domain types for the portfolio & document vault.
 *
 * These are pure type declarations with no runtime behavior. Any data that
 * flows in from outside the codebase (a CMS, a JSON/MDX content file, an
 * API response) must be parsed through a corresponding `zod` schema before
 * it is trusted as one of these shapes — see the runtime-validation rule in
 * `CLAUDE.md`. Fields typed `SafeUrlString` must additionally pass
 * `isSafeUrl` or `getSafeEmbedUrl` from `src/security/urlGuard` before being
 * rendered as an `href`, `src`, or iframe target.
 */

import type { ISODateString, SafeUrlString, TrackId } from "./shared";

export type { ISODateString, SafeUrlString };

export type VaultVisibility = "public" | "unlisted" | "private";

/**
 * Whether an entry's factual details (dates, descriptions, metrics) have
 * been confirmed against a verified source document. Entries omitting this
 * field are treated as `"confirmed"`. UI components must check this before
 * rendering date fields — a `"pending-verification"` entry's date fields
 * hold a sentinel value (see `PENDING_DATE` in `src/data/profileData.ts`)
 * and must never be displayed as if real.
 */
export type SourceStatus = "confirmed" | "pending-verification";

export type VaultEntryKind =
  | "cv"
  | "project"
  | "video"
  | "pdf"
  | "link"
  | "event"
  | "leadership"
  | "experience"
  | "education"
  | "award";

/** Fields shared by every entry stored in the vault. */
export interface VaultEntryBase {
  readonly id: string;
  readonly kind: VaultEntryKind;
  readonly title: string;
  readonly description: string;
  readonly tags?: readonly string[];
  /** Short, scannable bullet points — distinct from `description`'s prose summary. */
  readonly highlights?: readonly string[];
  /** Where it happened or who it was for — a venue, client, or organisation ("Place / Org" in Admin Studio). */
  readonly place?: string;
  readonly visibility: VaultVisibility;
  /** Which role track(s) this entry should surface under. */
  readonly trackIds: readonly TrackId[];
  /** Surfaced in the Hero's featured strip, independent of `kind`. */
  readonly featured?: boolean;
  /**
   * Explicit admin-assigned display position within the Work & Evidence
   * Vault grid (lower first). Omitted entries fall back to date-based
   * sorting — see `compareByRelevanceThenDate` in `src/lib/vaultQuery.ts`.
   * Only admin-added items expose reorder controls; hand-authored/CLI
   * entries are left to the date sort.
   */
  readonly order?: number;
  readonly sourceStatus?: SourceStatus;
  readonly createdAt: ISODateString;
  readonly updatedAt: ISODateString;
}

// ---------------------------------------------------------------------------
// CV
// ---------------------------------------------------------------------------

export type CVFormat = "pdf" | "docx";

export interface CV extends VaultEntryBase {
  readonly kind: "cv";
  /** BCP 47 language tag, e.g. `"en"`, `"bn"`. */
  readonly language: string;
  /** Free-form version label, e.g. `"2025.2"`. */
  readonly version: string;
  readonly format: CVFormat;
  readonly fileUrl: SafeUrlString;
  readonly fileSizeBytes?: number;
  /** Whether this is the version surfaced by default when several exist. */
  readonly isPrimary: boolean;
}

// ---------------------------------------------------------------------------
// Project
// ---------------------------------------------------------------------------

export type ProjectStatus = "live" | "in-progress" | "archived" | "concept";

export type ExternalLinkKind =
  | "repository"
  | "live-demo"
  | "case-study"
  | "documentation"
  | "other";

export interface ExternalLink {
  readonly label: string;
  readonly url: SafeUrlString;
  readonly kind: ExternalLinkKind;
}

export interface Project extends VaultEntryBase {
  readonly kind: "project";
  readonly slug: string;
  readonly role?: string;
  readonly status: ProjectStatus;
  readonly techStack: readonly string[];
  readonly links: readonly ExternalLink[];
  readonly coverImageUrl?: SafeUrlString;
  readonly gallery?: readonly SafeUrlString[];
  readonly startDate: ISODateString;
  readonly endDate?: ISODateString;
}

// ---------------------------------------------------------------------------
// Video
// ---------------------------------------------------------------------------

export type VideoProvider = "youtube" | "vimeo" | "self-hosted";

export interface Video extends VaultEntryBase {
  readonly kind: "video";
  readonly provider: VideoProvider;
  /** Provider-assigned video ID, or filename/path for `"self-hosted"`. */
  readonly videoId: string;
  readonly url: SafeUrlString;
  readonly thumbnailUrl?: SafeUrlString;
  readonly durationSeconds?: number;
  readonly publishedAt: ISODateString;
}

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

export type PDFCategory =
  | "certificate"
  | "report"
  | "whitepaper"
  | "transcript"
  | "reference"
  | "other";

export interface PDFDocument extends VaultEntryBase {
  readonly kind: "pdf";
  readonly category: PDFCategory;
  readonly fileUrl: SafeUrlString;
  readonly fileSizeBytes?: number;
  readonly pageCount?: number;
}

// ---------------------------------------------------------------------------
// Link
// ---------------------------------------------------------------------------

export type LinkCategory =
  | "social"
  | "publication"
  | "press"
  | "portfolio"
  | "contact"
  | "other";

export interface LinkEntry extends VaultEntryBase {
  readonly kind: "link";
  readonly url: SafeUrlString;
  readonly category: LinkCategory;
  /** Icon identifier resolved by the UI layer (e.g. a lucide-react icon name). */
  readonly icon?: string;
}

// ---------------------------------------------------------------------------
// Event
// ---------------------------------------------------------------------------

export type EventRole =
  | "speaker"
  | "organizer"
  | "panelist"
  | "mentor"
  | "participant"
  | "attendee";

export type EventFormat = "in-person" | "virtual" | "hybrid";

export interface Event extends VaultEntryBase {
  readonly kind: "event";
  readonly eventName: string;
  readonly role: EventRole;
  readonly format: EventFormat;
  readonly location?: string;
  readonly startDate: ISODateString;
  readonly endDate?: ISODateString;
  readonly url?: SafeUrlString;
}

// ---------------------------------------------------------------------------
// Leadership
// ---------------------------------------------------------------------------

export interface Leadership extends VaultEntryBase {
  readonly kind: "leadership";
  readonly organization: string;
  readonly role: string;
  readonly startDate: ISODateString;
  /** Omit for an ongoing role. */
  readonly endDate?: ISODateString;
  readonly achievements?: readonly string[];
  readonly organizationUrl?: SafeUrlString;
}

// ---------------------------------------------------------------------------
// Experience
// ---------------------------------------------------------------------------

export type EmploymentType =
  | "full-time"
  | "part-time"
  | "internship"
  | "contract"
  | "freelance"
  | "volunteer";

export interface Experience extends VaultEntryBase {
  readonly kind: "experience";
  readonly company: string;
  readonly role: string;
  readonly employmentType: EmploymentType;
  readonly location?: string;
  readonly remote?: boolean;
  readonly startDate: ISODateString;
  /** Omit for current employment. */
  readonly endDate?: ISODateString;
  readonly achievements?: readonly string[];
  readonly technologies?: readonly string[];
  readonly companyUrl?: SafeUrlString;
}

// ---------------------------------------------------------------------------
// Education
// ---------------------------------------------------------------------------

export type DegreeType =
  | "high-school"
  | "associate"
  | "bachelor"
  | "master"
  | "doctorate"
  | "certificate"
  | "diploma"
  | "bootcamp";

export interface Education extends VaultEntryBase {
  readonly kind: "education";
  readonly institution: string;
  readonly degree: DegreeType;
  readonly fieldOfStudy: string;
  readonly startDate: ISODateString;
  readonly endDate?: ISODateString;
  readonly gpa?: number;
  readonly achievements?: readonly string[];
  readonly institutionUrl?: SafeUrlString;
}

// ---------------------------------------------------------------------------
// Award
// ---------------------------------------------------------------------------

export type AwardLevel =
  | "international"
  | "national"
  | "regional"
  | "institutional"
  | "organizational";

export interface Award extends VaultEntryBase {
  readonly kind: "award";
  readonly issuer: string;
  readonly level?: AwardLevel;
  readonly awardedAt: ISODateString;
  readonly credentialUrl?: SafeUrlString;
  readonly certificateFileUrl?: SafeUrlString;
}

// ---------------------------------------------------------------------------
// Discriminated union over every vault entry kind
// ---------------------------------------------------------------------------

export type VaultEntry =
  | CV
  | Project
  | Video
  | PDFDocument
  | LinkEntry
  | Event
  | Leadership
  | Experience
  | Education
  | Award;
