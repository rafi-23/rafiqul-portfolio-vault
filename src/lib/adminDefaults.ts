import type { CustomSectionEntry } from "@/types/adminStore";
import { isSafeUrl, type IsSafeUrlOptions } from "@/security/urlGuard";

/**
 * Smart defaults for the Admin Studio forms.
 *
 * Every admin form field is optional: a blank or loosely typed value is
 * turned into a clean, schema-valid default here instead of blocking the
 * save. The server still validates the result with the same strict zod
 * schemas as before — these helpers only make the *input* forgiving, never
 * the stored data. Anything that can't be made safe (e.g. a
 * `javascript:` URL) is dropped and reported back as a notice.
 *
 * Pure functions, no JSX / framework imports (see CLAUDE.md `src/lib`).
 */

/** Same reserved base the vault schema uses to resolve root-relative paths. */
const URL_BASE = "https://example.com";

export interface CleanResult<T> {
  readonly value: T;
  /** Human-readable notes about anything that was defaulted or dropped. */
  readonly notices: readonly string[];
}

/** Trimmed text, or `undefined` when blank. */
export function optionalText(input: string | undefined): string | undefined {
  const value = (input ?? "").trim();
  return value === "" ? undefined : value;
}

/** Splits comma- (or newline-) separated input into trimmed, de-duplicated, non-empty items. */
export function toList(input: string, separator: RegExp = /[,\n]/): string[] {
  return [...new Set(input.split(separator).map((item) => item.trim()).filter((item) => item.length > 0))];
}

/** One item per line (bullets / dashes stripped) — for "Proof points". */
export function toLines(input: string): string[] {
  return toList(input.replace(/^[\s•\-*–]+/gm, ""), /\n/);
}

export function slugify(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "item";
}

/** `base`, or `base-2`, `base-3`… — whichever isn't already taken. */
export function uniqueId(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) {
    return base;
  }
  for (let suffix = 2; ; suffix += 1) {
    const candidate = `${base}-${suffix}`;
    if (!taken.has(candidate)) {
      return candidate;
    }
  }
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * Accepts "2024", "2024-5", "2024/05/12", "May 2024", "12 May 2024"… and
 * returns an ISO `YYYY`, `YYYY-MM` or `YYYY-MM-DD` string. Blank → `undefined`.
 * Unreadable input → `undefined` plus a notice (never a guessed date).
 */
export function normalizeDate(input: string | undefined, fieldLabel = "Year"): CleanResult<string | undefined> {
  const raw = (input ?? "").trim();
  if (raw === "") {
    return { value: undefined, notices: [] };
  }
  const pad = (n: number): string => String(n).padStart(2, "0");
  const validYear = (y: number): boolean => y >= 1900 && y <= 2100;

  const iso = /^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?$/.exec(raw);
  if (iso) {
    const [year, month, day] = [Number(iso[1]), iso[2] ? Number(iso[2]) : undefined, iso[3] ? Number(iso[3]) : undefined];
    if (validYear(year) && (month === undefined || (month >= 1 && month <= 12)) && (day === undefined || (day >= 1 && day <= 31))) {
      return { value: [String(year), month && pad(month), month && day && pad(day)].filter(Boolean).join("-"), notices: [] };
    }
  }

  const lower = raw.toLowerCase();
  const yearMatch = /\b(19\d{2}|20\d{2}|2100)\b/.exec(lower);
  if (yearMatch) {
    const monthIndex = MONTHS.findIndex((name) => lower.includes(name));
    const year = yearMatch[1];
    return { value: monthIndex >= 0 ? `${year}-${pad(monthIndex + 1)}` : year, notices: [] };
  }

  return { value: undefined, notices: [`${fieldLabel} "${raw}" wasn't a date — left blank.`] };
}

/**
 * Makes a typed link usable: adds `https://` to bare domains, upgrades
 * `http://`, keeps root-relative paths, and drops anything that still
 * fails the `isSafeUrl` allow-list (with a notice) rather than blocking.
 */
export function normalizeUrl(
  input: string | undefined,
  fieldLabel = "Link",
  options: Pick<IsSafeUrlOptions, "allowedProtocols"> = {},
): CleanResult<string | undefined> {
  let value = (input ?? "").trim();
  if (value === "") {
    return { value: undefined, notices: [] };
  }
  const allowsContact = options.allowedProtocols?.some((protocol) => protocol === "mailto:" || protocol === "tel:") ?? false;
  if (allowsContact && /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(value)) {
    value = `mailto:${value}`;
  } else if (/^http:\/\//i.test(value)) {
    value = `https://${value.slice(7)}`;
  } else if (!/^[a-z][a-z0-9+.-]*:/i.test(value) && !value.startsWith("/")) {
    value = `https://${value.replace(/^\/\//, "")}`;
  } else if (value.startsWith("//")) {
    value = `https:${value}`;
  }
  if (isSafeUrl(value, { base: URL_BASE, ...options })) {
    return { value, notices: [] };
  }
  return { value: undefined, notices: [`${fieldLabel} "${(input ?? "").trim()}" isn't a safe https link — it was left out.`] };
}

/** Rating 0–5 from loose input ("4.5", "4/5", "★★★★"); unreadable → undefined + notice. */
export function normalizeRating(input: string): CleanResult<number | undefined> {
  const raw = input.trim();
  if (raw === "") {
    return { value: undefined, notices: [] };
  }
  const stars = (raw.match(/★/g) ?? []).length;
  const number = stars > 0 ? stars : Number.parseFloat(raw.replace(",", "."));
  if (!Number.isFinite(number)) {
    return { value: undefined, notices: [`Rating "${raw}" isn't a number — the rating is hidden.`] };
  }
  const clamped = Math.min(5, Math.max(0, Math.round(number * 10) / 10));
  return {
    value: clamped,
    notices: clamped === number ? [] : [`Rating ${raw} was adjusted to ${clamped} (allowed range 0–5).`],
  };
}

/** Hostname of a URL without "www.", for default link labels. */
export function hostLabel(url: string): string | undefined {
  try {
    const parsed = new URL(url, URL_BASE);
    if (parsed.protocol === "mailto:") {
      return "Email";
    }
    if (parsed.protocol === "tel:") {
      return "Phone";
    }
    return parsed.hostname === "example.com" && url.startsWith("/") ? undefined : parsed.hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

/** YouTube video id from a watch / share / embed / shorts URL, if any. */
export function youtubeIdFrom(url: string): string | undefined {
  const match = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/.exec(url);
  return match?.[1];
}

/**
 * Cleans one custom-section card ("Custom Work Card"): fully blank cards are
 * dropped (`value: null`), a blank title becomes "Untitled card", dates and
 * links are normalized, and unsafe links are left out with a notice.
 */
export function cleanSectionEntry(entry: CustomSectionEntry, position: number): CleanResult<CustomSectionEntry | null> {
  const label = `Card ${position}`;
  const title = optionalText(entry.title);
  const description = optionalText(entry.description);
  const date = normalizeDate(entry.date, `${label} year`);
  const url = normalizeUrl(entry.url, `${label} link`);
  const pdfUrl = normalizeUrl(entry.pdfUrl, `${label} PDF`);
  const videoUrl = normalizeUrl(entry.videoUrl, `${label} video link`);
  const tags = (entry.tags ?? []).map((tag) => tag.trim()).filter((tag) => tag.length > 0);
  const notices = [...date.notices, ...url.notices, ...pdfUrl.notices, ...videoUrl.notices];

  const hasContent = Boolean(title || description || date.value || url.value || pdfUrl.value || videoUrl.value || tags.length > 0);
  if (!hasContent) {
    const typedSomething = [entry.date, entry.url, entry.pdfUrl, entry.videoUrl].some((value) => optionalText(value));
    return { value: null, notices: typedSomething ? notices : [] };
  }
  if (!title) {
    notices.push(`${label} had no title — saved as “Untitled card”.`);
  }
  const cleaned: CustomSectionEntry = {
    id: entry.id,
    title: title ?? "Untitled card",
    ...(description ? { description } : {}),
    ...(date.value ? { date: date.value } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    ...(url.value ? { url: url.value } : {}),
    ...(pdfUrl.value ? { pdfUrl: pdfUrl.value } : {}),
    ...(videoUrl.value ? { videoUrl: videoUrl.value } : {}),
  };
  return { value: cleaned, notices };
}
