/**
 * Profile-level types: identity, contact, role tracks, curated CV profiles,
 * and editorial design tokens. Distinct from `src/types/vault.ts`, which
 * models the individual entries (projects, CVs, awards, ...) stored in the
 * vault — these types describe the page-level shell around that vault.
 *
 * Pure type declarations, zero runtime imports, same rules as vault.ts.
 */

import type { SafeUrlString, TrackId } from "./shared";
import type { VaultEntry } from "./vault";

export type { TrackId };

// ---------------------------------------------------------------------------
// Role tracks
// ---------------------------------------------------------------------------

export interface RoleTrack {
  readonly id: TrackId;
  readonly label: string;
  readonly description: string;
}

// ---------------------------------------------------------------------------
// Identity & contact
// ---------------------------------------------------------------------------

export type ContactLinkKind = "email" | "phone" | "social" | "website";

export interface ContactLink {
  readonly id: string;
  readonly label: string;
  readonly url: SafeUrlString;
  readonly kind: ContactLinkKind;
}

export interface Identity {
  readonly name: string;
  readonly headline: string;
  readonly location?: string;
  readonly summary: string;
  readonly avatarUrl?: SafeUrlString;
  readonly contactLinks: readonly ContactLink[];
}

// ---------------------------------------------------------------------------
// Curated CV profiles
// ---------------------------------------------------------------------------

/**
 * A curated "lens" onto the vault's CV material for a given track — bundles
 * a headline/summary with pointers to the underlying vault entries (a `CV`
 * document, and/or a script/transcript `PDFDocument` and a `Video`) rather
 * than duplicating their content. At least one of `cvEntryId`/`videoEntryId`
 * should be set — a profile can be video-led with no standalone CV file.
 */
export interface CVProfile {
  readonly id: string;
  readonly trackIds: readonly TrackId[];
  readonly headline: string;
  readonly summary: string;
  /** References a `CV` vault entry's `id`. */
  readonly cvEntryId?: string;
  /** References a `PDFDocument` vault entry's `id` (e.g. a video script/transcript). */
  readonly scriptDocumentId?: string;
  /** References a `Video` vault entry's `id`. */
  readonly videoEntryId?: string;
  readonly keySkills: readonly string[];
}

// ---------------------------------------------------------------------------
// Editorial design tokens
// ---------------------------------------------------------------------------

export interface TypographyToken {
  readonly role: "sans" | "serif" | "mono";
  /** CSS custom property name this font is bound to, e.g. `"--font-editorial-sans"`. */
  readonly cssVariable: string;
  readonly fontFamily: string;
  readonly recommendation: string;
}

export interface ColorToken {
  readonly name: string;
  readonly light: string;
  readonly dark: string;
  readonly usage: string;
}

export interface MotionToken {
  readonly name: string;
  readonly durationMs: number;
  readonly easing: string;
  readonly usage: string;
}

export interface DesignTokens {
  readonly typography: readonly TypographyToken[];
  readonly palette: readonly ColorToken[];
  readonly motion: readonly MotionToken[];
}

// ---------------------------------------------------------------------------
// Top-level profile data shape
// ---------------------------------------------------------------------------

export interface ProfileData {
  readonly identity: Identity;
  readonly tracks: readonly RoleTrack[];
  readonly cvProfiles: readonly CVProfile[];
  readonly designTokens: DesignTokens;
  readonly entries: readonly VaultEntry[];
}
