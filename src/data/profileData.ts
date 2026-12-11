/**
 * Structured profile & vault content for Md Rafiqul Islam.
 *
 * This is a deliberately minimal starter baseline — identity, role tracks,
 * and editorial design tokens only. Real content (projects, CVs, PDFs,
 * videos, links, events, career history, custom sections) is entered and
 * managed at runtime through `/admin` (see `src/lib/vaultStorage.ts` and
 * `src/lib/resolveProfileData.ts`, which merges those admin overrides on
 * top of this base at request time) rather than hand-authored here. Use
 * `npm run vault:add` only for content that should ship as part of the
 * repo itself (rare — most editing should happen in `/admin`).
 *
 * If a future hand-authored or CLI-added entry's dates/details genuinely
 * aren't confirmed yet, mark it `sourceStatus: "pending-verification"` and
 * use the `PENDING_DATE` sentinel below — never a guessed real-looking
 * date. UI components already gate on this via `isPending`/`formatEntryDate`
 * in `src/lib/vaultQuery.ts`.
 *
 * This module parses `rawProfileData` through `profileDataSchema` at module
 * load time (`parseProfileData`), so a malformed edit here fails the build
 * or dev-server start immediately with a precise field-level error.
 */

import { parseProfileData } from "./vaultSchema";
import type { VaultEntry } from "@/types/vault";
import type { ProfileData } from "@/types/profile";

/**
 * Sentinel date for entries awaiting source verification. Obviously not a
 * real date (year 1900) so an unguarded render is immediately recognizable
 * as a bug rather than silently misleading. Always gate on `sourceStatus`
 * before displaying a date — see `isPending`/`formatEntryDate` in
 * `src/lib/vaultQuery.ts`.
 */
export const PENDING_DATE = "1900-01-01";

/**
 * Sentinel file/link for an entry whose proof (PDF, CV file, video, link)
 * hasn't been attached yet — e.g. an Admin Studio item saved with the Link
 * box left blank. Such entries are always saved with
 * `sourceStatus: "pending-verification"`, and renderers check
 * `hasResource()` (src/lib/vaultQuery.ts) so this path is never shown or
 * linked as if it were a real file.
 */
export const PENDING_RESOURCE_URL = "/pending-source";

const handAuthoredEntries: readonly VaultEntry[] = [];

/**
 * Entries appended by `npm run vault:add` (scripts/add-vault-item.ts). The
 * CLI inserts new object literals directly above the closing bracket below
 * by anchoring on the `CLI_APPEND_MARKER` comment — keep this array's
 * shape simple (a flat array literal, one object per entry) so the script
 * can find that anchor reliably. Hand-edits here are fine as long as the
 * marker comment stays intact and last.
 */
const cliAddedEntries: VaultEntry[] = [
  // CLI_APPEND_MARKER — do not remove this comment; new entries are inserted directly above it.
];

const entries: readonly VaultEntry[] = [...handAuthoredEntries, ...cliAddedEntries];

// ---------------------------------------------------------------------------
// Raw profile data (validated below)
// ---------------------------------------------------------------------------

const rawProfileData: ProfileData = {
  identity: {
    name: "Md Rafiqul Islam",
    headline: "Working across Events, Media & Leadership and Tech, Product & Data",
    location: "Bangladesh",
    summary:
      "Md Rafiqul Islam works across two connected tracks: hands-on event production, brand activation, and media leadership; and software/data work spanning product, QA, and analytics. Projects, CVs, and career history are managed and kept current through the admin dashboard.",
    contactLinks: [
      {
        id: "contact-email",
        label: "Email",
        url: "mailto:nextgenit.international@gmail.com",
        kind: "email",
      },
    ],
  },
  tracks: [
    {
      id: "all",
      label: "All",
      description: "Everything across both tracks.",
    },
    {
      id: "tech-product-data",
      label: "Tech, Product & Data",
      description: "Playwright test automation, QA, n8n workflow automation, and data/product work.",
    },
    {
      id: "events-media-leadership",
      label: "Events, Media & Leadership",
      description: "PUNAB event and press coordination, brand activation, community leadership, and video editing for Airloom.",
    },
  ],
  // Curated "lens" profiles onto specific CV/video vault entries — add
  // these from /admin (or here) once at least one `cv`/`video` entry
  // exists for them to point at; each needs a matching `cvEntryId` or
  // `videoEntryId`. Empty until then so CVSection has nothing orphaned to
  // render (see the `cvProfiles.length === 0` guard in CVSection.tsx).
  cvProfiles: [],
  designTokens: {
    typography: [
      {
        role: "sans",
        cssVariable: "--font-display-sans",
        fontFamily: "Urbanist",
        recommendation:
          "A geometric, high-contrast-friendly sans for display headlines, body copy, and UI — bold weights carry the showcase hero; regular weights stay readable for long-form text.",
      },
      {
        role: "serif",
        cssVariable: "--font-display-sans",
        fontFamily: "Urbanist",
        recommendation:
          "Section and card titles (historically a serif) now share the display sans at semibold/bold weight, so every heading speaks with the same confident voice.",
      },
      {
        role: "mono",
        cssVariable: "--font-display-mono",
        fontFamily: "IBM Plex Mono",
        recommendation:
          "A humanist-leaning monospace for metadata, dates, tags, and code-adjacent labels — technical without feeling like a terminal theme.",
      },
    ],
    palette: [
      {
        name: "background",
        light: "#FCFAF7",
        dark: "#0F0F0F",
        usage: "Page background — warm ivory canvas in light mode, near-black in dark mode.",
      },
      {
        name: "foreground",
        light: "#171717",
        dark: "#F5F2EE",
        usage: "Primary text — obsidian ink on ivory, warm white on dark.",
      },
      {
        name: "surface",
        light: "#F5F1EB",
        dark: "#1A1A1A",
        usage: "Cards, panels, and the modal surface.",
      },
      {
        name: "border",
        light: "#E8E1D7",
        dark: "#2B2B2B",
        usage: "Hairline borders and dividers.",
      },
      {
        name: "accent",
        light: "#B84E17",
        dark: "#FD853A",
        usage: "Text-safe orange for links, active states, and focus rings. The bright brand amber (#FD853A / #FEB273) is used as a fill — buttons, the hero half-circle — never as small text on ivory.",
      },
      {
        name: "accent-foreground",
        light: "#171717",
        dark: "#171717",
        usage: "Text/icons placed directly on the amber brand fill (obsidian on amber, 7.3:1).",
      },
    ],
    motion: [
      {
        name: "track-transition",
        durationMs: 220,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        usage: "Track switcher content cross-fade and hero metric updates.",
      },
      {
        name: "modal",
        durationMs: 180,
        easing: "ease-out",
        usage: "Evidence viewer modal open/close.",
      },
      {
        name: "hover-lift",
        durationMs: 150,
        easing: "ease-out",
        usage: "Card hover micro-interaction — opacity/translate only, never a scale pop or bounce.",
      },
    ],
  },
  entries,
};

export const profileData: ProfileData = parseProfileData(rawProfileData);

export default profileData;
