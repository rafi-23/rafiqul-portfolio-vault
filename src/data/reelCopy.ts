/**
 * Presentation copy for the visual-reel hero, the live motion stage and
 * the running tickers. Kept here (not inline in components) so wording
 * about the real work — Playwright/QA, n8n workflow automation, PUNAB
 * event & press coordination, Airloom video editing — lives in one place.
 *
 * Deliberately qualitative: no counts, dates, ratings or outcomes are
 * asserted here. Anything numeric on the page comes from vault data, and
 * anything dated must go through the vault with `sourceStatus` (see
 * CLAUDE.md "Data integrity").
 */

import type { TrackId } from "@/types/profile";

export interface ReelChapter {
  /** `"behind"` scrolls to the showcase band instead of switching track. */
  readonly target: TrackId | "behind";
  readonly number: string;
  readonly title: string;
  readonly logline: string;
}

export const REEL_CHAPTERS: readonly ReelChapter[] = [
  {
    target: "all",
    number: "#01",
    title: "Full Reel",
    logline: "Both cuts together — QA & automation on one side, events, press & video on the other.",
  },
  {
    target: "tech-product-data",
    number: "#02",
    title: "Tech Cut",
    logline: "Playwright test suites, hands-on QA, and n8n workflow automation.",
  },
  {
    target: "events-media-leadership",
    number: "#03",
    title: "PR & Stage Cut",
    logline: "PUNAB event and press coordination, and video editing for Airloom.",
  },
  {
    target: "behind",
    number: "#04",
    title: "Behind the Work",
    logline: "The pillars, the records, and the selected work behind both cuts.",
  },
];

/** Short on-screen name for each track in reel framing. */
export const REEL_CUT_NAME: Readonly<Record<TrackId, string>> = {
  all: "Full Reel",
  "tech-product-data": "Tech Cut",
  "events-media-leadership": "PR & Stage Cut",
};

export const TECH_TICKER: readonly string[] = [
  "$ npx playwright test --reporter=list",
  "QA ▸ regression pass, cross-browser",
  "n8n ▸ trigger → transform → notify",
  "workflow automation: webhook → sheet → alert",
  "bug filed → reproduced → verified fixed",
  "telemetry ▸ streaming",
];

export const PR_TICKER: readonly string[] = [
  "ON AIR · PR & Stage",
  "PUNAB ▸ event run-of-show",
  "press coordination → media briefings",
  "cue sheet ▸ stand by → go",
  "campaign reel ▸ signal out",
  "Airloom ▸ cut → grade → export",
  "stage · press · community",
  "signal out → audiences in",
];

export const STAGE_COPY = {
  tech: {
    name: "Tech Desk",
    channels: "Playwright · QA · n8n",
    blurb: "Writing Playwright tests, running QA passes, and wiring n8n automations.",
    chips: ["playwright ✓", "QA pass", "n8n ▸ run", "200 OK"],
  },
  pr: {
    name: "PR & Stage",
    channels: "Press · Cue sheets · Campaign reel",
    blurb: "Coordinating PUNAB events and press from the cue sheet, and cutting campaign video for Airloom.",
    relays: ["PRESS", "CUES", "REEL"],
  },
} as const;
