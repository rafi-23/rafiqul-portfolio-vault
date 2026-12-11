/**
 * Interactive CLI for adding a new vault entry (`npm run vault:add`).
 *
 * Every entry is validated against `vaultEntrySchema` (the same schema
 * `profileData.ts` validates against at load time) and every URL/path
 * against `isSafeUrl` before anything is written. The new entry is
 * inserted into `src/data/profileData.ts`'s CLI-owned `cliAddedEntries`
 * array (anchored on the `CLI_APPEND_MARKER` comment) rather than the
 * hand-authored entries above it, then `npx tsc --noEmit` is run as a
 * final safety check — if it fails, the file is reverted automatically so
 * a bad entry can never be left in a broken state.
 */

import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { execSync } from "node:child_process";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { z } from "zod";

import { ASSET_BASE_URL, dateStringSchema, vaultEntrySchema } from "../src/data/vaultSchema";
import { isSafeUrl } from "../src/security/urlGuard";
import { profileData } from "../src/data/profileData";
import type {
  CVFormat,
  EventFormat,
  EventRole,
  ExternalLink,
  LinkCategory,
  PDFCategory,
  ProjectStatus,
  VaultEntry,
  VideoProvider,
} from "../src/types/vault";
import type { TrackId } from "../src/types/profile";

const PROJECT_ROOT = process.cwd();
const PROFILE_DATA_PATH = path.join(PROJECT_ROOT, "src", "data", "profileData.ts");
const APPEND_MARKER = "// CLI_APPEND_MARKER";

const CLI_KINDS = ["project", "video", "pdf", "link", "event", "cv"] as const;
type CliKind = (typeof CLI_KINDS)[number];

const rl = createInterface({ input: process.stdin, output: process.stdout });

async function ask(question: string, defaultValue = ""): Promise<string> {
  const suffix = defaultValue ? ` [${defaultValue}]` : "";
  const answer = (await rl.question(`${question}${suffix}: `)).trim();
  return answer || defaultValue;
}

async function askRequired(question: string): Promise<string> {
  for (;;) {
    const answer = (await rl.question(`${question}: `)).trim();
    if (answer) {
      return answer;
    }
    console.log("  This field is required.");
  }
}

async function askChoice<T extends string>(question: string, choices: readonly T[], defaultChoice?: T): Promise<T> {
  for (;;) {
    const answer = (await ask(`${question} (${choices.join(" | ")})`, defaultChoice ?? "")).toLowerCase();
    const match = choices.find((choice) => choice.toLowerCase() === answer);
    if (match) {
      return match;
    }
    console.log(`  Please enter one of: ${choices.join(", ")}`);
  }
}

async function askYesNo(question: string, defaultValue: boolean): Promise<boolean> {
  const answer = await ask(`${question} (y/n)`, defaultValue ? "y" : "n");
  return answer.toLowerCase().startsWith("y");
}

async function askDate(question: string, defaultValue: string): Promise<string> {
  for (;;) {
    const answer = await ask(question, defaultValue);
    if (dateStringSchema.safeParse(answer).success) {
      return answer;
    }
    console.log("  Enter a date as YYYY, YYYY-MM, or YYYY-MM-DD.");
  }
}

function warnIfLocalFileMissing(url: string): void {
  if (!url.startsWith("/")) {
    return;
  }
  const diskPath = path.join(PROJECT_ROOT, "public", url);
  if (!existsSync(diskPath)) {
    console.log(`  Note: no file exists yet at public${url} — add it there, or this link will 404 until you do.`);
  }
}

async function askUrl(question: string, allowedProtocols: readonly string[]): Promise<string> {
  for (;;) {
    const answer = await askRequired(question);
    if (isSafeUrl(answer, { base: ASSET_BASE_URL, allowedProtocols })) {
      warnIfLocalFileMissing(answer);
      return answer;
    }
    console.log("  That URL isn't allowed — use https:// or a root-relative path like /pdfs/your-file.pdf.");
  }
}

async function askOptionalUrl(question: string, allowedProtocols: readonly string[]): Promise<string | undefined> {
  const answer = await ask(question);
  if (!answer) {
    return undefined;
  }
  if (!isSafeUrl(answer, { base: ASSET_BASE_URL, allowedProtocols })) {
    console.log("  That URL isn't allowed — skipping it.");
    return undefined;
  }
  warnIfLocalFileMissing(answer);
  return answer;
}

function slugify(input: string): string {
  const slug = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "item";
}

function toList(input: string): string[] {
  return input
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function parseTracks(answer: string): TrackId[] {
  const normalized = answer.toLowerCase();
  const tracks = new Set<TrackId>();
  if (normalized.includes("tech")) {
    tracks.add("tech-product-data");
  }
  if (normalized.includes("event")) {
    tracks.add("events-media-leadership");
  }
  if (normalized.includes("both") || normalized.includes("all")) {
    tracks.add("tech-product-data");
    tracks.add("events-media-leadership");
  }
  if (tracks.size === 0) {
    tracks.add("tech-product-data");
  }
  return Array.from(tracks);
}

interface BaseFields {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly tags?: string[];
  readonly highlights?: string[];
  readonly visibility: "public";
  readonly trackIds: TrackId[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

async function buildEntry(kind: CliKind, base: BaseFields, date: string): Promise<VaultEntry> {
  switch (kind) {
    case "cv": {
      const format = await askChoice<CVFormat>("Format", ["pdf", "docx"]);
      const fileUrl = await askUrl("File path (e.g. /cvs/your-file.pdf) or URL", ["https:"]);
      const language = await ask("Language (BCP 47)", "en");
      const version = await ask("Version label", date);
      const isPrimary = await askYesNo("Is this the primary CV for its track?", false);
      return { ...base, kind: "cv", format, fileUrl, language, version, isPrimary };
    }
    case "pdf": {
      const category = await askChoice<PDFCategory>("Category", [
        "certificate",
        "report",
        "whitepaper",
        "transcript",
        "reference",
        "other",
      ]);
      const fileUrl = await askUrl("File path (e.g. /pdfs/your-file.pdf) or URL", ["https:"]);
      return { ...base, kind: "pdf", category, fileUrl };
    }
    case "link": {
      const category = await askChoice<LinkCategory>("Category", [
        "social",
        "publication",
        "press",
        "portfolio",
        "contact",
        "other",
      ]);
      const url = await askUrl("URL", ["https:", "mailto:", "tel:"]);
      return { ...base, kind: "link", category, url };
    }
    case "video": {
      const provider = await askChoice<VideoProvider>("Provider", ["youtube", "vimeo", "self-hosted"]);
      const url = await askUrl("Video URL or path", ["https:"]);
      const videoId = await ask("Video ID", slugify(base.title));
      return { ...base, kind: "video", provider, url, videoId, publishedAt: date };
    }
    case "event": {
      const eventName = await ask("Event name", base.title);
      const role = await askChoice<EventRole>("Your role", [
        "speaker",
        "organizer",
        "panelist",
        "mentor",
        "participant",
        "attendee",
      ]);
      const format = await askChoice<EventFormat>("Format", ["in-person", "virtual", "hybrid"]);
      const location = await ask("Location (optional)");
      const url = await askOptionalUrl("Event URL (optional)", ["https:"]);
      return {
        ...base,
        kind: "event",
        eventName,
        role,
        format,
        location: location || undefined,
        startDate: date,
        url,
      };
    }
    case "project": {
      const role = await askRequired("Your role on this project");
      const status = await askChoice<ProjectStatus>("Status", ["live", "in-progress", "archived", "concept"]);
      const techStack = toList(await ask("Tech stack (comma-separated, optional)"));
      const linkUrl = await askOptionalUrl("Primary link URL (optional)", ["https:"]);
      const links: ExternalLink[] = linkUrl ? [{ label: "Link", url: linkUrl, kind: "other" }] : [];
      return {
        ...base,
        kind: "project",
        slug: slugify(base.title),
        role,
        status,
        techStack,
        links,
        startDate: date,
      };
    }
  }
}

/** Converts a validated entry object into a TS object-literal snippet matching the rest of profileData.ts's style. */
function serializeEntry(entry: VaultEntry): string {
  const json = JSON.stringify(entry, null, 2);
  const withUnquotedKeys = json.replace(/"([A-Za-z_][A-Za-z0-9_]*)":/g, "$1:");
  return withUnquotedKeys
    .split("\n")
    .map((line, index) => (index === 0 ? line : `  ${line}`))
    .join("\n");
}

async function insertEntry(entry: VaultEntry): Promise<string> {
  const original = await readFile(PROFILE_DATA_PATH, "utf8");
  if (!original.includes(APPEND_MARKER)) {
    throw new Error(`Could not find ${APPEND_MARKER} in ${PROFILE_DATA_PATH} — aborting without changes.`);
  }
  const updated = original.replace(APPEND_MARKER, `${serializeEntry(entry)},\n  ${APPEND_MARKER}`);
  await writeFile(PROFILE_DATA_PATH, updated, "utf8");
  return original;
}

async function main(): Promise<void> {
  console.log("Add a new vault item");
  console.log("---------------------\n");

  const kind = await askChoice<CliKind>("Type", CLI_KINDS);
  const title = await askRequired("Title");
  const trackAnswer = await ask("Tracks — comma-separated (tech, events, or both)", "tech");
  const trackIds = parseTracks(trackAnswer);
  const today = new Date().toISOString().slice(0, 10);
  const date = await askDate("Date", today);
  const summary = await askRequired("Summary");
  const tags = toList(await ask("Tags (comma-separated, optional)"));
  const highlights = toList(await ask("Highlights (comma-separated, optional)"));

  const id = `${kind}-${slugify(title)}`;
  if (profileData.entries.some((existing) => existing.id === id)) {
    console.log(`\nAn entry with id "${id}" already exists — aborting without changes.`);
    rl.close();
    process.exitCode = 1;
    return;
  }

  const base: BaseFields = {
    id,
    title,
    description: summary,
    tags: tags.length > 0 ? tags : undefined,
    highlights: highlights.length > 0 ? highlights : undefined,
    visibility: "public",
    trackIds,
    createdAt: date,
    updatedAt: date,
  };

  const entry = await buildEntry(kind, base, date);

  const result = vaultEntrySchema.safeParse(entry);
  if (!result.success) {
    console.log("\nThis entry failed validation — nothing was written:\n");
    console.log(z.prettifyError(result.error));
    rl.close();
    process.exitCode = 1;
    return;
  }

  console.log("\nReady to write:\n");
  console.log(serializeEntry(result.data));
  const confirmed = await askYesNo("\nWrite this entry to src/data/profileData.ts?", true);
  if (!confirmed) {
    console.log("Cancelled — nothing was written.");
    rl.close();
    return;
  }

  const originalFileContent = await insertEntry(result.data);
  console.log(`\nAdded "${title}" (${id}). Verifying with \`npx tsc --noEmit\`...\n`);

  try {
    execSync("npx tsc --noEmit", { cwd: PROJECT_ROOT, stdio: "inherit" });
    console.log("\nType-check passed. Run `npm run dev` to see it live.");
  } catch {
    console.log("\nType-check FAILED after the insert — reverting src/data/profileData.ts.");
    await writeFile(PROFILE_DATA_PATH, originalFileContent, "utf8");
    process.exitCode = 1;
  }

  rl.close();
}

main().catch((error: unknown) => {
  console.error("\nUnexpected error:", error instanceof Error ? error.message : error);
  rl.close();
  process.exitCode = 1;
});
