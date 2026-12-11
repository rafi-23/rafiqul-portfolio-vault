"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EXPLORER_KINDS, type ExplorerKind } from "@/lib/vaultQuery";
import type { TrackId } from "@/types/profile";
import type { VaultEntry } from "@/types/vault";
import { useProfileData } from "./ProfileDataContext";
import { SectionHeader } from "./SectionHeader";
import { VaultCard } from "./VaultCard";

interface VaultExplorerSectionProps {
  readonly track: TrackId;
  readonly onTrackChange: (next: TrackId) => void;
  readonly onSelectEntry: (entry: VaultEntry) => void;
}

const TYPE_LABELS: Record<ExplorerKind | "all", string> = {
  all: "All",
  cv: "CVs",
  project: "Projects",
  video: "Videos",
  pdf: "PDFs",
  link: "Links",
  event: "Events",
};

const TYPE_OPTIONS = ["all", ...EXPLORER_KINDS] as const;

/** Delay before a typed query is committed to the URL (instant search without a navigation per keystroke). */
const SEARCH_DEBOUNCE_MS = 250;

export function VaultExplorerSection({ track, onTrackChange, onSelectEntry }: VaultExplorerSectionProps) {
  const { data, index } = useProfileData();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const typeParam = searchParams.get("type");
  const type: ExplorerKind | "all" =
    typeParam && (EXPLORER_KINDS as readonly string[]).includes(typeParam) ? (typeParam as ExplorerKind) : "all";
  const tag = searchParams.get("tag") ?? undefined;
  const yearParam = searchParams.get("year");
  const year = yearParam ? Number(yearParam) : undefined;
  const query = searchParams.get("q") ?? "";

  const [draftQuery, setDraftQuery] = useState(query);

  function updateParam(key: string, value: string | undefined) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  useEffect(() => {
    const next = draftQuery.trim();
    if (next === query) {
      return;
    }
    const timer = window.setTimeout(() => updateParam("q", next || undefined), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
    // `updateParam` is recreated every render; the debounce only needs to
    // re-arm when the typed text or the committed query changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftQuery, query]);

  const results = useMemo(
    () => index.queryVaultEntries({ track, type, tag, year, query }),
    [index, track, type, tag, year, query],
  );

  const availableTags = index.getAvailableTags();
  const availableYears = index.getAvailableYears();

  const activeFilterCount = (type !== "all" ? 1 : 0) + (tag ? 1 : 0) + (year !== undefined ? 1 : 0) + (query ? 1 : 0);

  function clearFilters(): void {
    const params = new URLSearchParams(searchParams.toString());
    for (const key of ["type", "tag", "year", "q"]) {
      params.delete(key);
    }
    setDraftQuery("");
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  return (
    <section aria-labelledby="vault-heading" className="ed-section">
      <div className="ed-shell">
        <SectionHeader
          id="vault-heading"
          eyebrow="Archive"
          title="Work & Evidence Vault"
          lede="Projects, documents, recordings and events, each kept with its source so every claim can be opened and checked."
        />

        <div className="ed-panel p-5 sm:p-6">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              updateParam("q", draftQuery.trim() || undefined);
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <label htmlFor="vault-search" className="sr-only">
              Search the vault
            </label>
            <div className="relative min-w-0 flex-1">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                id="vault-search"
                type="search"
                value={draftQuery}
                onChange={(event) => setDraftQuery(event.target.value)}
                placeholder="Search titles, descriptions, tags…"
                className="ed-input py-2.5 pl-9"
              />
            </div>
            <button type="submit" className="ed-btn">
              Search
            </button>
          </form>

          <div className="mt-5 grid gap-4 md:grid-cols-[6rem_minmax(0,1fr)] md:items-baseline">
            <p className="ed-eyebrow" id="vault-track-label">
              Track
            </p>
            <div role="group" aria-labelledby="vault-track-label" className="flex flex-wrap gap-1.5">
              {data.tracks.map((candidate) => (
                <button
                  key={candidate.id}
                  type="button"
                  aria-pressed={track === candidate.id}
                  onClick={() => onTrackChange(candidate.id)}
                  className="ed-chip"
                >
                  {candidate.label}
                </button>
              ))}
            </div>

            <p className="ed-eyebrow" id="vault-type-label">
              Type
            </p>
            <div role="group" aria-labelledby="vault-type-label" className="flex flex-wrap gap-1.5">
              {TYPE_OPTIONS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={type === kind}
                  onClick={() => updateParam("type", kind === "all" ? undefined : kind)}
                  className="ed-chip"
                >
                  {TYPE_LABELS[kind]}
                </button>
              ))}
            </div>

            {availableYears.length > 0 && (
              <>
                <label htmlFor="vault-year" className="ed-eyebrow">
                  Year
                </label>
                <div>
                  <select
                    id="vault-year"
                    value={year ?? ""}
                    onChange={(event) => updateParam("year", event.target.value || undefined)}
                    className="ed-input ed-input-sm w-auto pr-8"
                  >
                    <option value="">Any year</option>
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {availableTags.length > 0 && (
              <>
                <p className="ed-eyebrow" id="vault-tag-label">
                  Subject
                </p>
                <div role="group" aria-labelledby="vault-tag-label" className="flex flex-wrap gap-1">
                  {availableTags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={tag === t}
                      onClick={() => updateParam("tag", tag === t ? undefined : t)}
                      className="ed-chip ed-chip-mono"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-baseline justify-between gap-3">
          <p className="ed-meta" aria-live="polite">
            <span className="text-foreground">{String(results.length).padStart(2, "0")}</span> record
            {results.length === 1 ? "" : "s"}
            {query && (
              <>
                {" "}
                matching <span className="text-foreground">&ldquo;{query}&rdquo;</span>
              </>
            )}
          </p>
          {activeFilterCount > 0 && (
            <button type="button" onClick={clearFilters} className="ed-action">
              Clear filters ({activeFilterCount})
            </button>
          )}
        </div>

        {results.length > 0 ? (
          <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((entry, position) => (
              <li key={entry.id} className="flex">
                <VaultCard entry={entry} onSelect={onSelectEntry} position={position + 1} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4 rounded-[1.5rem] border border-dashed border-rule px-6 py-14 text-center">
            <p className="font-serif text-xl text-foreground">Nothing filed under these criteria.</p>
            <p className="mt-2 text-sm text-muted">Try a broader search, or clear the filters to see the full archive.</p>
          </div>
        )}
      </div>
    </section>
  );
}
