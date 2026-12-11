/**
 * Indexing, filtering, and sorted retrieval over a set of vault entries.
 *
 * `createVaultIndex(entries, cvProfiles)` builds every index (by kind,
 * track, tag, year, id) exactly once from the given snapshot and returns
 * an object bound to it — "memoizable" means callers build one index per
 * data snapshot (typically via `useMemo` in `ProfileDataContext`) rather
 * than re-scanning the array on every query. This module has no implicit
 * global state: it operates purely on whatever `entries`/`cvProfiles` are
 * passed in, so it works equally for the static base data and the
 * request-time-merged `ResolvedProfileData` from admin overrides.
 */

import { PENDING_DATE, PENDING_RESOURCE_URL } from "@/data/profileData";
import type { CVProfile, TrackId } from "@/types/profile";
import type { VaultEntry, VaultEntryKind } from "@/types/vault";

/** The vault-entry kinds surfaced in the searchable Work & Evidence Vault. */
export const EXPLORER_KINDS = ["cv", "project", "video", "pdf", "link", "event"] as const;
export type ExplorerKind = (typeof EXPLORER_KINDS)[number];

function isExplorerKind(kind: VaultEntryKind): kind is ExplorerKind {
  return (EXPLORER_KINDS as readonly string[]).includes(kind);
}

export function isPending(entry: VaultEntry): boolean {
  return entry.sourceStatus === "pending-verification";
}

/** False for a missing value or the `PENDING_RESOURCE_URL` placeholder — i.e. there's no real file/link to show. */
export function hasResource(url: string | undefined): url is string {
  return typeof url === "string" && url.length > 0 && url !== PENDING_RESOURCE_URL;
}

/** The date field most relevant to an entry's kind, for sorting/year-faceting. */
function getPrimaryDate(entry: VaultEntry): string {
  switch (entry.kind) {
    case "project":
    case "experience":
    case "leadership":
    case "education":
    case "event":
      return entry.startDate;
    case "award":
      return entry.awardedAt;
    case "video":
      return entry.publishedAt;
    case "cv":
    case "pdf":
    case "link":
      return entry.createdAt;
  }
}

/** Year of an entry's primary date, or `null` when it is pending verification or unknown. */
export function getEntryYear(entry: VaultEntry): number | null {
  if (isPending(entry)) {
    return null;
  }
  const date = getPrimaryDate(entry);
  if (date === PENDING_DATE) {
    return null;
  }
  const year = Number(date.slice(0, 4));
  return Number.isFinite(year) ? year : null;
}

/** Human-readable label for an entry's primary date, honoring `sourceStatus`. */
export function formatEntryDate(entry: VaultEntry): string {
  if (isPending(entry)) {
    return "Pending verification";
  }
  return formatDateLabel(getPrimaryDate(entry));
}

/** Human-readable `start – end` (or `start – Present`) range, honoring `sourceStatus`. */
export function formatEntryDateRange(
  entry: VaultEntry & { readonly startDate: string; readonly endDate?: string },
): string {
  if (isPending(entry)) {
    return "Pending verification";
  }
  const start = formatDateLabel(entry.startDate);
  if (!entry.endDate) {
    return `${start} — Present`;
  }
  return `${start} — ${formatDateLabel(entry.endDate)}`;
}

function formatDateLabel(dateString: string): string {
  const [yearPart, monthPart, dayPart] = dateString.split("-");
  const year = Number(yearPart);
  if (!monthPart) {
    return String(year);
  }
  const month = Number(monthPart);
  const day = dayPart ? Number(dayPart) : undefined;
  const date = new Date(Date.UTC(year, month - 1, day ?? 1));
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: day ? "numeric" : undefined,
  }).format(date);
}

function matchesQuery(entry: VaultEntry, normalizedQuery: string): boolean {
  const haystack = [entry.title, entry.description, ...(entry.tags ?? [])].join(" ").toLowerCase();
  return haystack.includes(normalizedQuery);
}

function compareByRelevanceThenDate(normalizedQuery: string) {
  return (a: VaultEntry, b: VaultEntry): number => {
    if (normalizedQuery) {
      const rank = (entry: VaultEntry): number => (entry.title.toLowerCase().includes(normalizedQuery) ? 0 : 1);
      const rankDelta = rank(a) - rank(b);
      if (rankDelta !== 0) {
        return rankDelta;
      }
    }
    // Explicit admin-assigned order (see VaultEntryBase.order) wins over
    // date sort when both sides have one — lets the admin dashboard's
    // reorder controls curate display position for the items it manages,
    // while anything without an assigned order keeps falling back to date.
    if (a.order !== undefined && b.order !== undefined) {
      return a.order - b.order;
    }
    const yearA = getEntryYear(a);
    const yearB = getEntryYear(b);
    if (yearA === null && yearB === null) {
      return a.title.localeCompare(b.title);
    }
    if (yearA === null) {
      return 1;
    }
    if (yearB === null) {
      return -1;
    }
    return yearB - yearA;
  };
}

/** Sorts any subset of vault entries by their primary date, most recent first. */
export function sortByDateDesc<T extends VaultEntry>(items: readonly T[]): T[] {
  return items.slice().sort(compareByRelevanceThenDate(""));
}

// ---------------------------------------------------------------------------
// Index
// ---------------------------------------------------------------------------

/** A vault entry narrowed to one of the six kinds the Explorer surfaces. */
export type ExplorerEntry = Extract<VaultEntry, { kind: ExplorerKind }>;

export interface HeroMetric {
  readonly id: string;
  readonly label: string;
  readonly value: number;
}

export interface VaultQueryOptions {
  readonly track?: TrackId;
  readonly type?: ExplorerKind | "all";
  readonly tag?: string;
  readonly year?: number;
  readonly query?: string;
}

export interface VaultIndex {
  getEntryById(id: string): VaultEntry | undefined;
  getEntriesByKind<K extends VaultEntryKind>(kind: K): ReadonlyArray<Extract<VaultEntry, { kind: K }>>;
  getAvailableTags(): readonly string[];
  getAvailableYears(): readonly number[];
  getHeroMetrics(track: TrackId): readonly HeroMetric[];
  getFeaturedEntries(track: TrackId, limit?: number): readonly VaultEntry[];
  getRecommendedCvProfile(track: TrackId): CVProfile | null;
  queryVaultEntries(options?: VaultQueryOptions): readonly ExplorerEntry[];
}

function pushTo<K>(map: Map<K, VaultEntry[]>, key: K, entry: VaultEntry): void {
  const list = map.get(key);
  if (list) {
    list.push(entry);
  } else {
    map.set(key, [entry]);
  }
}

/** Builds a query/index object bound to one snapshot of entries + CV profiles. */
export function createVaultIndex(entries: readonly VaultEntry[], cvProfiles: readonly CVProfile[]): VaultIndex {
  const byId = new Map<string, VaultEntry>();
  const byKind = new Map<VaultEntryKind, VaultEntry[]>();
  const byTrack = new Map<TrackId, VaultEntry[]>();

  // Lookups by id see every non-private entry; every *listing* (kinds,
  // tracks, explorer, featured, metrics, tags/years) sees only public
  // ones. Private entries are excluded from both, defensively — they're
  // already stripped server-side in resolveProfileData.
  const listed = entries.filter((entry) => entry.visibility === "public");
  for (const entry of entries) {
    if (entry.visibility !== "private") {
      byId.set(entry.id, entry);
    }
  }
  for (const entry of listed) {
    pushTo(byKind, entry.kind, entry);
    // An entry filed under "all" belongs to every specific track too.
    const trackIds: readonly TrackId[] = entry.trackIds.includes("all")
      ? ["tech-product-data", "events-media-leadership"]
      : entry.trackIds;
    for (const trackId of trackIds) {
      pushTo(byTrack, trackId, entry);
    }
  }

  const explorerEntries = listed.filter((entry): entry is ExplorerEntry => isExplorerKind(entry.kind));

  const tagSet = new Set<string>();
  const yearSet = new Set<number>();
  for (const entry of explorerEntries) {
    for (const tag of entry.tags ?? []) {
      tagSet.add(tag);
    }
    const year = getEntryYear(entry);
    if (year !== null) {
      yearSet.add(year);
    }
  }
  const allTags = Array.from(tagSet).sort((a, b) => a.localeCompare(b));
  const allYears = Array.from(yearSet).sort((a, b) => b - a);

  function entriesForTrack(track: TrackId): readonly VaultEntry[] {
    if (track === "all") {
      return listed;
    }
    return byTrack.get(track) ?? [];
  }

  function getEntriesByKind<K extends VaultEntryKind>(kind: K): ReadonlyArray<Extract<VaultEntry, { kind: K }>> {
    const list = byKind.get(kind) ?? [];
    // Safe: `byKind` is built by grouping entries on their own `kind`
    // field, so every entry in `list` is guaranteed to have `kind === K`
    // at runtime even though TS can't prove it for a generic `K` here.
    return list as unknown as ReadonlyArray<Extract<VaultEntry, { kind: K }>>;
  }

  return {
    getEntryById(id) {
      return byId.get(id);
    },

    getEntriesByKind,

    getAvailableTags() {
      return allTags;
    },

    getAvailableYears() {
      return allYears;
    },

    getHeroMetrics(track) {
      const scoped = entriesForTrack(track);
      const countByKinds = (kinds: readonly VaultEntryKind[]): number =>
        scoped.filter((entry) => kinds.includes(entry.kind)).length;

      return [
        {
          id: "roles-leadership",
          label: "Roles & leadership positions",
          value: countByKinds(["experience", "leadership"]),
        },
        {
          id: "projects-productions",
          label: "Projects & productions",
          value: countByKinds(["project", "video"]),
        },
        {
          id: "awards",
          label: "Awards & honors",
          value: countByKinds(["award"]),
        },
      ];
    },

    getFeaturedEntries(track, limit = 4) {
      return entriesForTrack(track)
        .filter((entry) => entry.featured)
        .slice(0, limit);
    },

    getRecommendedCvProfile(track) {
      if (cvProfiles.length === 0) {
        return null;
      }
      if (track === "all") {
        return cvProfiles[0] ?? null;
      }
      return cvProfiles.find((profile) => profile.trackIds.includes(track)) ?? cvProfiles[0] ?? null;
    },

    queryVaultEntries(options = {}) {
      const track = options.track ?? "all";
      const type = options.type ?? "all";
      const normalizedQuery = options.query?.trim().toLowerCase() ?? "";

      return explorerEntries
        .filter((entry) => track === "all" || entry.trackIds.includes(track) || entry.trackIds.includes("all"))
        .filter((entry) => type === "all" || entry.kind === type)
        .filter((entry) => !options.tag || (entry.tags ?? []).includes(options.tag))
        .filter((entry) => options.year === undefined || getEntryYear(entry) === options.year)
        .filter((entry) => normalizedQuery === "" || matchesQuery(entry, normalizedQuery))
        .slice()
        .sort(compareByRelevanceThenDate(normalizedQuery));
    },
  };
}
