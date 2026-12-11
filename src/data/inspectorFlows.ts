/**
 * Step-through content for the motion stage's desk inspectors.
 *
 * These are *sample* walkthroughs of how the work is structured — a
 * Playwright check, an n8n workflow, a PUNAB event run-of-show, an Airloom
 * edit — not records of a specific dated deliverable, so they carry no
 * dates, client names beyond the organisations already on the profile, or
 * metrics. The UI labels them "Sample" for exactly that reason.
 */

export interface InspectorStep {
  readonly id: string;
  /** Short stage name shown in the stepper, e.g. "Trigger". */
  readonly label: string;
  /** One-line headline for the stage. */
  readonly title: string;
  readonly detail: string;
  /** What this stage checks or hands off — shown as a short list. */
  readonly checks: readonly string[];
  /** Monospace snippet for this stage (code, config, or a cue line). */
  readonly snippet: string;
}

export interface InspectorFlow {
  readonly id: string;
  /** Tab label. */
  readonly label: string;
  /** What the copy button copies, e.g. "snippet" or "press brief". */
  readonly copyNoun: string;
  readonly intro: string;
  readonly steps: readonly InspectorStep[];
}

export const TECH_FLOWS: readonly InspectorFlow[] = [
  {
    id: "playwright",
    label: "Playwright check",
    copyNoun: "snippet",
    intro: "How a release check is staged: open the page, assert what a visitor must see, and fail loudly with evidence.",
    steps: [
      {
        id: "arrange",
        label: "Arrange",
        title: "Start from a known state",
        detail: "Each test gets a fresh browser context and seeds only the data it needs, so a failure points at the feature, not at leftovers from another test.",
        checks: ["Fresh context per test", "Seed data through the API, not the UI", "Base URL from config, never hard-coded"],
        snippet: `test.beforeEach(async ({ page, request }) => {
  await request.post("/api/test/seed", { data: { fixture: "vault-basic" } });
  await page.goto("/");
});`,
      },
      {
        id: "act",
        label: "Act",
        title: "Drive it like a visitor",
        detail: "Locators use roles and accessible names, so the test also proves the page is usable with a keyboard and a screen reader.",
        checks: ["getByRole over CSS selectors", "Keyboard path covered (Tab / Enter / Esc)", "No fixed sleeps — rely on auto-waiting"],
        snippet: `await page.getByRole("searchbox", { name: "Search the vault" }).fill("playwright");
await page.getByRole("button", { name: /Open evidence/ }).first().click();`,
      },
      {
        id: "assert",
        label: "Assert",
        title: "Assert outcomes, not implementation",
        detail: "Web-first assertions retry until the UI settles, which removes most flakiness without padding the suite with waits.",
        checks: ["Dialog visible with the right heading", "URL reflects state (?q=…)", "No console errors during the run"],
        snippet: `const dialog = page.getByRole("dialog");
await expect(dialog).toBeVisible();
await expect(dialog.getByRole("heading", { level: 2 })).toContainText("Playwright");
await expect(page).toHaveURL(/q=playwright/);`,
      },
      {
        id: "report",
        label: "Report",
        title: "Leave evidence behind",
        detail: "On failure the run keeps a trace, a screenshot and the video, so a bug report links straight to what happened instead of a description of it.",
        checks: ["Trace on first retry", "Screenshot + video on failure", "HTML report attached to the CI run"],
        snippet: `// playwright.config.ts
use: { trace: "on-first-retry", screenshot: "only-on-failure", video: "retain-on-failure" },
reporter: [["html", { open: "never" }], ["list"]],`,
      },
    ],
  },
  {
    id: "n8n",
    label: "n8n workflow",
    copyNoun: "flow summary",
    intro: "A small automation in the shape most of them take: something happens, the data is cleaned and checked, and the right people hear about it.",
    steps: [
      {
        id: "trigger",
        label: "Trigger",
        title: "Webhook or schedule starts the run",
        detail: "A form submission or a timed check fires the workflow. The trigger only receives — every decision happens in later nodes, so the flow is easy to replay.",
        checks: ["Webhook path is unguessable", "Test URL vs production URL kept separate", "Schedule set in the workspace timezone"],
        snippet: `[Webhook] POST /webhook/<flow-id>
  → respond: "Immediately" (200 OK)
[Schedule] every weekday 09:00 (Asia/Dhaka)`,
      },
      {
        id: "normalize",
        label: "Normalize",
        title: "Clean the payload into one shape",
        detail: "A Set/Code node trims strings, lower-cases emails and maps differently named fields onto one schema, so every later node reads the same keys.",
        checks: ["Required fields present", "Emails trimmed and lower-cased", "Dates converted to ISO 8601"],
        snippet: `// Code node — normalize
return items.map(({ json }) => ({
  json: {
    name: String(json.name ?? "").trim(),
    email: String(json.email ?? "").trim().toLowerCase(),
    receivedAt: new Date().toISOString(),
  },
}));`,
      },
      {
        id: "assert",
        label: "Assert",
        title: "Branch on what's actually true",
        detail: "An IF node routes bad records to a review branch instead of letting them through silently. The QA habit applies here too: check, then act.",
        checks: ["Invalid → review branch, not dropped", "Duplicates filtered on email", "Error workflow attached to the flow"],
        snippet: `[IF] {{ $json.email.includes("@") && $json.name.length > 1 }}
  true  → continue
  false → [Sheet: Needs review] + skip`,
      },
      {
        id: "alert",
        label: "Alert / Output",
        title: "Tell the right people, once",
        detail: "Valid records land in the sheet or CRM and a short message goes to the team channel. Failures go to a separate alert so they're never missed in the noise.",
        checks: ["Write to sheet / CRM", "One summary message, not one per row", "Failures alert a separate channel"],
        snippet: `[Google Sheets] append → "Leads"
[Slack / Email] "{{ $items().length }} new entries processed"
[Error Trigger] → alert #automation-alerts`,
      },
    ],
  },
];

export const PR_FLOWS: readonly InspectorFlow[] = [
  {
    id: "run-of-show",
    label: "PUNAB run-of-show",
    copyNoun: "press brief",
    intro: "How an event day is run from the cue sheet: everything before doors, the live desk while it happens, and the press recap after.",
    steps: [
      {
        id: "pre-event",
        label: "Pre-Event",
        title: "Lock the sheet before doors",
        detail: "Speakers, timings, mic plan and the media list are confirmed and written into one cue sheet that every volunteer works from.",
        checks: ["Cue sheet shared with every lead", "Media invite + press kit sent", "Run-through with speakers and AV"],
        snippet: `CUE 00  T-60  Doors / registration desk open
CUE 01  T-15  Speakers seated · mics checked
CUE 02  T-00  Host opens · welcome remarks`,
      },
      {
        id: "live-desk",
        label: "Live Desk",
        title: "Call cues, keep the room on time",
        detail: "The live desk calls \"stand by\" and \"go\" from the sheet, keeps sessions to time, and logs quotes and photo moments for the recap as they happen.",
        checks: ["Stand by → Go for each cue", "Timekeeper signals to speakers", "Quotes + photo moments logged live"],
        snippet: `CUE 04  STAND BY  Panel walk-on · lights up
CUE 04  GO        Moderator intro
NOTE    14:32  Quote logged for recap · photo set 2`,
      },
      {
        id: "post-event",
        label: "Post-Event Press Recap",
        title: "Recap goes out while it's still news",
        detail: "A short release with the key quotes and approved photos goes to media and the organisation's channels, followed by thank-you notes to speakers and partners.",
        checks: ["Release + approved photos to media", "Social recap on the organisation's channels", "Thank-you notes to speakers and partners"],
        snippet: `PRESS RECAP — <event name>
What: <one-line summary>
Who: <speakers / partners>
Quote: "<approved quote>"
Photos: <approved folder link>`,
      },
    ],
  },
  {
    id: "video-cut",
    label: "Airloom video cut",
    copyNoun: "edit note",
    intro: "Editing notes for a short campaign cut: earn the first seconds, keep the rhythm, and make it work with the sound off.",
    steps: [
      {
        id: "hook",
        label: "Hook",
        title: "Earn the first three seconds",
        detail: "Open on the most visual moment or the clearest promise, not a logo. If the viewer can't tell what this is about by second three, the cut starts over.",
        checks: ["Strongest shot first", "Promise or question on screen", "Logo moves to the end card"],
        snippet: `00:00–00:03  HOOK   strongest visual + on-screen line
00:03–00:05  SETUP  who / what, in one shot`,
      },
      {
        id: "pacing",
        label: "Pacing",
        title: "Cut on the beat, not the clock",
        detail: "Shots are trimmed to the music's rhythm and to the action inside them; any shot that doesn't add new information is cut.",
        checks: ["Cuts land on the beat", "No shot repeats information", "Vertical 9:16 + horizontal 16:9 exports"],
        snippet: `Edit pass 2: trim dead air · J/L cuts on dialogue
Avg shot 1.5–2.5s · hold longer on the payoff`,
      },
      {
        id: "audio-captions",
        label: "Audio / Captions",
        title: "Works with the sound off",
        detail: "Dialogue is levelled and the music ducks under speech; burned-in captions carry the message for the many people who watch muted.",
        checks: ["Music ducked under dialogue", "Burned-in captions, high contrast", "Loudness checked before export"],
        snippet: `Audio: dialogue first · music −12 dB under speech
Captions: 2 lines max · safe margins · burned-in`,
      },
    ],
  },
];

/** Plain-text summary of a whole flow, for the copy button's "full flow" mode. */
export function flowSummary(flow: InspectorFlow): string {
  const lines = [flow.label, flow.intro, ""];
  flow.steps.forEach((step, position) => {
    lines.push(`${position + 1}. ${step.label} — ${step.title}`);
    step.checks.forEach((check) => lines.push(`   • ${check}`));
  });
  return lines.join("\n");
}

/** Plain-text block for one step: headline, checks, and its snippet. */
export function stepCopyText(flow: InspectorFlow, step: InspectorStep): string {
  return [`${flow.label} · ${step.label}: ${step.title}`, ...step.checks.map((check) => `• ${check}`), "", step.snippet].join("\n");
}
