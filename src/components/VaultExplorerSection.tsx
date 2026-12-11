"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { EXPLORER_KINDS, type ExplorerKind } from "@/lib/vaultQuery";
import type { TrackId } from "@/types/profile";
import type { VaultEntry } from "@/types/vault";
import { useProfileData } from "./ProfileDataContext";
import { VaultCard } from "./VaultCard";

interface VaultExplorerSectionProps {
  readonly track: TrackId;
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

export function VaultExplorerSection({ track, onSelectEntry }: VaultExplorerSectionProps) {
  const { index } = useProfileData();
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

  const results = useMemo(
    () => index.queryVaultEntries({ track, type, tag, year, query }),
    [index, track, type, tag, year, query],
  );

  const availableTags = index.getAvailableTags();
  const availableYears = index.getAvailableYears();

  return (
    <section aria-labelledby="vault-heading" className="border-b border-border">
      <div className="mx-auto max-w-5xl px-6 py-14">
        <h2 id="vault-heading" className="text-2xl font-semibold text-foreground">
          Work & Evidence Vault
        </h2>

        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            updateParam("q", draftQuery || undefined);
          }}
          className="mt-6 flex flex-wrap gap-2"
        >
          <label htmlFor="vault-search" className="sr-only">
            Search the vault
          </label>
          <input
            id="vault-search"
            type="search"
            value={draftQuery}
            onChange={(event) => setDraftQuery(event.target.value)}
            placeholder="Search titles, descriptions, tags…"
            className="min-w-0 flex-1 rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-foreground/40"
          />
          <button type="submit" className="rounded-md border border-border px-3 py-2 text-sm font-medium text-foreground hover:border-accent">
            Search
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {TYPE_OPTIONS.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={type === kind}
              onClick={() => updateParam("type", kind === "all" ? undefined : kind)}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                type === kind ? "border-accent bg-accent text-accent-foreground" : "border-border text-foreground/80 hover:border-accent"
              }`}
            >
              {TYPE_LABELS[kind]}
            </button>
          ))}
        </div>

        {(availableTags.length > 0 || availableYears.length > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {availableYears.length > 0 && (
              <select
                aria-label="Filter by year"
                value={year ?? ""}
                onChange={(event) => updateParam("year", event.target.value || undefined)}
                className="rounded-md border border-border bg-surface px-2 py-1 text-sm text-foreground"
              >
                <option value="">Any year</option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            )}
            {availableTags.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tag === t}
                onClick={() => updateParam("tag", tag === t ? undefined : t)}
                className={`rounded-full border px-2.5 py-1 font-mono text-xs transition-colors ${
                  tag === t ? "border-accent text-accent" : "border-border text-foreground/60 hover:border-accent"
                }`}
              >
                #{t}
              </button>
            ))}
          </div>
        )}

        <p className="mt-4 font-mono text-xs text-foreground/50">
          {results.length} result{results.length === 1 ? "" : "s"}
        </p>

        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((entry) => (
            <VaultCard key={entry.id} entry={entry} onSelect={onSelectEntry} />
          ))}
        </div>

        {results.length === 0 && <p className="mt-6 text-sm text-foreground/60">No matching entries.</p>}
      </div>
    </section>
  );
}
