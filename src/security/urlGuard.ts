/**
 * Centralized URL allow-listing and embed-URL sanitization.
 *
 * Every externally-sourced URL rendered into the DOM as an `href`, `src`, or
 * iframe target — i.e. anything that ultimately came from a data file, CMS,
 * or user input rather than a hardcoded internal route — must pass through
 * `isSafeUrl` (for plain links) or `getSafeEmbedUrl` (for embeddable media)
 * before use. This module is the single choke point responsible for
 * rejecting `javascript:`, `data:`, `vbscript:`, and other script-executing
 * URL schemes, so link-rendering components should never re-implement their
 * own scheme checks.
 */

/** Protocols that are always rejected, even if a caller's allowlist includes them. */
const ALWAYS_BLOCKED_PROTOCOLS: ReadonlySet<string> = new Set([
  "javascript:",
  "data:",
  "vbscript:",
  "file:",
  "blob:",
  "about:",
]);

/** The strict default allowlist: external links and assets must be HTTPS. */
const DEFAULT_ALLOWED_PROTOCOLS: readonly string[] = ["https:"];

/** `rel` value required on every link that opens an external origin. */
export const SAFE_EXTERNAL_LINK_REL = "noopener noreferrer" as const;

export interface IsSafeUrlOptions {
  /**
   * Protocols permitted in addition to the strict HTTPS-only default.
   * Entries in `ALWAYS_BLOCKED_PROTOCOLS` are rejected even if listed here.
   */
  readonly allowedProtocols?: readonly string[];
  /**
   * Base URL used to resolve relative references (e.g. `/docs/cv.pdf`).
   * Omit to reject relative URLs outright, which is the correct default for
   * anything sourced from external/untrusted data.
   */
  readonly base?: string;
}

/**
 * Returns `true` only if `url` parses cleanly and uses an allowed protocol.
 * Defaults to an HTTPS-only allowlist; callers must opt in explicitly (e.g.
 * `allowedProtocols: ["https:", "mailto:"]`) to permit anything else.
 */
export function isSafeUrl(url: string, options: IsSafeUrlOptions = {}): boolean {
  if (typeof url !== "string" || url.trim().length === 0) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = options.base ? new URL(url, options.base) : new URL(url);
  } catch {
    return false;
  }

  const protocol = parsed.protocol.toLowerCase();

  if (ALWAYS_BLOCKED_PROTOCOLS.has(protocol)) {
    return false;
  }

  const allowed = options.allowedProtocols ?? DEFAULT_ALLOWED_PROTOCOLS;
  return allowed.some((candidate) => candidate.toLowerCase() === protocol);
}

export type EmbedKind = "youtube" | "pdf";

const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_HOSTNAMES: ReadonlySet<string> = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "youtu.be",
]);

function extractYouTubeVideoId(parsed: URL): string | null {
  const hostname = parsed.hostname.toLowerCase();
  if (!YOUTUBE_HOSTNAMES.has(hostname)) {
    return null;
  }

  if (hostname === "youtu.be") {
    const id = parsed.pathname.slice(1);
    return YOUTUBE_VIDEO_ID_PATTERN.test(id) ? id : null;
  }

  const embedMatch = /^\/embed\/([^/]+)$/.exec(parsed.pathname);
  if (embedMatch) {
    return YOUTUBE_VIDEO_ID_PATTERN.test(embedMatch[1]) ? embedMatch[1] : null;
  }

  const shortsMatch = /^\/shorts\/([^/]+)$/.exec(parsed.pathname);
  if (shortsMatch) {
    return YOUTUBE_VIDEO_ID_PATTERN.test(shortsMatch[1]) ? shortsMatch[1] : null;
  }

  if (parsed.pathname === "/watch") {
    const id = parsed.searchParams.get("v");
    return id && YOUTUBE_VIDEO_ID_PATTERN.test(id) ? id : null;
  }

  return null;
}

/**
 * Resolves an arbitrary, potentially untrusted URL to a canonical, safe
 * embed URL for the given media kind, or `null` if it cannot be verified.
 *
 * - `"youtube"`: accepts any standard YouTube URL shape (watch, youtu.be,
 *   /embed/, /shorts/) and returns a privacy-enhanced
 *   `https://www.youtube-nocookie.com/embed/<id>` URL.
 * - `"pdf"`: validates the URL is HTTPS and otherwise safe, returning it
 *   unchanged. The embedding page's CSP (`frame-src`/`object-src`) and the
 *   image/asset remote-pattern allowlist in `next.config.ts` govern which
 *   origins may actually be rendered.
 */
export function getSafeEmbedUrl(url: string, kind: EmbedKind): string | null {
  if (typeof url !== "string" || url.trim().length === 0) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  if (parsed.protocol.toLowerCase() !== "https:") {
    return null;
  }

  if (kind === "youtube") {
    const videoId = extractYouTubeVideoId(parsed);
    return videoId ? `https://www.youtube-nocookie.com/embed/${videoId}` : null;
  }

  return isSafeUrl(url) ? parsed.toString() : null;
}
