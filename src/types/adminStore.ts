/**
 * Types for admin-dashboard-managed runtime state: custom sections, core
 * section visibility/order, and profile-field overrides. Distinct from
 * `src/types/vault.ts`/`profile.ts` (the static, build-time base content)
 * — these describe what `src/lib/vaultStorage.ts` persists and what
 * `src/lib/resolveProfileData.ts` merges on top of that base at request
 * time. Pure type declarations, zero runtime imports.
 */

import type { ISODateString, SafeUrlString } from "./shared";
import type { ContactLink, ProfileData, RoleTrack } from "./profile";
import type { VaultEntry } from "./vault";

export type SectionLayout = "cards" | "list" | "timeline" | "media-grid";

export interface CustomSectionEntry {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly date?: ISODateString;
  readonly tags?: readonly string[];
  readonly url?: SafeUrlString;
  readonly pdfUrl?: SafeUrlString;
  readonly videoUrl?: SafeUrlString;
}

export interface CustomSection {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly layout: SectionLayout;
  readonly visible: boolean;
  readonly order: number;
  readonly entries: readonly CustomSectionEntry[];
}

/** The fixed, built-in sections every portfolio ships with. */
export type CoreSectionId = "hero" | "cvs" | "career" | "education-awards" | "vault-explorer" | "contact";

/** Visibility/order for a core section (`kind: "core"`) or a custom section (`kind: "custom"`, by `sectionId`). */
export type SectionSetting =
  | { readonly kind: "core"; readonly id: CoreSectionId; readonly visible: boolean; readonly order: number }
  | { readonly kind: "custom"; readonly id: string; readonly visible: boolean; readonly order: number };

/**
 * Admin-editable hero presentation: the greeting pill, the highlighted
 * role line, the portrait, and the two flanking callouts (a rating on the
 * left, a milestone stat on the right). Every field is optional — a
 * callout with nothing set simply doesn't render, so nothing is invented
 * ahead of real content. Saved as a whole (full replace), like `tracks`.
 */
export interface HeroSettings {
  /** Small outlined pill above the headline, e.g. "Hello!". */
  readonly greeting?: string;
  /** Role text highlighted in the brand accent under the name. */
  readonly role?: string;
  /** Hero portrait — an uploaded `/uploads/...` path or an `https:` URL. */
  readonly portraitUrl?: SafeUrlString;
  /** Short quote/statement shown in the left callout. */
  readonly quote?: string;
  /** 0–5 star rating shown in the left callout. */
  readonly rating?: number;
  readonly ratingLabel?: string;
  /** Right callout headline figure, e.g. "8+" or "2019". */
  readonly statValue?: string;
  readonly statLabel?: string;
}

/**
 * Partial overrides for editable identity/hero/contact/track fields — only
 * set fields are overridden. `tracks`, like `contactLinks`, is a full
 * replace when present (the admin UI always sends the complete list it
 * edited, not a diff).
 */
export interface ProfileOverrides {
  readonly headline?: string;
  readonly summary?: string;
  readonly location?: string;
  readonly contactLinks?: readonly ContactLink[];
  readonly tracks?: readonly RoleTrack[];
  readonly hero?: HeroSettings;
}

/** Everything the admin dashboard can change, persisted by `src/lib/vaultStorage.ts`. */
export interface AdminOverrides {
  readonly vaultItems: readonly VaultEntry[];
  readonly customSections: readonly CustomSection[];
  readonly sectionSettings: readonly SectionSetting[];
  readonly profileOverrides: ProfileOverrides;
}

/**
 * The static base `ProfileData` with admin overrides merged in — what the
 * public page actually renders from. Built by
 * `src/lib/resolveProfileData.ts` at request time.
 */
export interface ResolvedProfileData extends ProfileData {
  readonly hero: HeroSettings;
  readonly customSections: readonly CustomSection[];
  readonly sectionSettings: readonly SectionSetting[];
}
