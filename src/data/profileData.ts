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
      description: "Software, QA, data analytics, and product work.",
    },
    {
      id: "events-media-leadership",
      label: "Events, Media & Leadership",
      description: "Event production, brand activation, media, and community leadership.",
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
        cssVariable: "--font-editorial-sans",
        fontFamily: "Source Sans 3",
        recommendation:
          "An editorial, humanist sans for body copy and UI — warmer and less geometric than typical AI-generated-site defaults; pairs well with long-form career narrative text.",
      },
      {
        role: "serif",
        cssVariable: "--font-editorial-serif",
        fontFamily: "Newsreader",
        recommendation:
          "A text-optical serif for display headlines, section titles, and pull quotes — gives the archive a monograph/publication voice while body copy stays in the humanist sans.",
      },
      {
        role: "mono",
        cssVariable: "--font-editorial-mono",
        fontFamily: "IBM Plex Mono",
        recommendation:
          "A humanist-leaning monospace for metadata, dates, tags, and code-adjacent labels — technical without feeling like a terminal theme.",
      },
    ],
    palette: [
      {
        name: "background",
        light: "#FAF7F2",
        dark: "#1C1A18",
        usage: "Page background — warm paper in light mode, warm charcoal in dark mode.",
      },
      {
        name: "foreground",
        light: "#2A2623",
        dark: "#ECE6DC",
        usage: "Primary text.",
      },
      {
        name: "surface",
        light: "#F3EEE6",
        dark: "#262320",
        usage: "Cards, panels, and the modal surface.",
      },
      {
        name: "border",
        light: "#E2D9CB",
        dark: "#3A352F",
        usage: "Hairline borders and dividers.",
      },
      {
        name: "accent",
        light: "#A6552F",
        dark: "#D97D4A",
        usage: "The single measured accent — active states, links, focus rings. Used sparingly, never as a glow or gradient.",
      },
      {
        name: "accent-foreground",
        light: "#FFF8F0",
        dark: "#1C1A18",
        usage: "Text/icons placed directly on the accent color.",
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
