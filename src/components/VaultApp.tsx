"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import type { CoreSectionId, ResolvedProfileData } from "@/types/adminStore";
import type { TrackId } from "@/types/profile";
import type { VaultEntry } from "@/types/vault";
import { CareerSection } from "./CareerSection";
import { ContactSection } from "./ContactSection";
import { CustomSectionRenderer } from "./CustomSectionRenderer";
import { CVSection } from "./CVSection";
import { EducationAwardsSection } from "./EducationAwardsSection";
import { ErrorBoundary } from "./ErrorBoundary";
import { EvidenceViewerModal } from "./EvidenceViewerModal";
import { Hero } from "./Hero";
import { ProfileDataProvider, useProfileData } from "./ProfileDataContext";
import { ThemeToggle } from "./ThemeToggle";
import { TrackSwitcher } from "./TrackSwitcher";
import { VaultExplorerSection } from "./VaultExplorerSection";

function VaultAppInner() {
  const { data } = useProfileData();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const trackParam = searchParams.get("track");
  const track: TrackId =
    trackParam === "tech-product-data" || trackParam === "events-media-leadership" ? trackParam : "all";

  const [selectedEntry, setSelectedEntry] = useState<VaultEntry | null>(null);

  function setTrack(next: TrackId) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") {
      params.delete("track");
    } else {
      params.set("track", next);
    }
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  const coreRenderers: Record<CoreSectionId, () => ReactNode> = {
    hero: () => <Hero track={track} onSelectEntry={setSelectedEntry} />,
    cvs: () => <CVSection onSelectEntry={setSelectedEntry} />,
    career: () => <CareerSection track={track} />,
    "education-awards": () => <EducationAwardsSection track={track} />,
    "vault-explorer": () => <VaultExplorerSection track={track} onSelectEntry={setSelectedEntry} />,
    contact: () => <ContactSection />,
  };

  const orderedSections = [...data.sectionSettings].filter((setting) => setting.visible).sort((a, b) => a.order - b.order);

  return (
    <>
      <header className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/95 px-6 py-3 backdrop-blur">
        <ErrorBoundary label="Track switcher">
          <TrackSwitcher tracks={data.tracks} value={track} onChange={setTrack} />
        </ErrorBoundary>
        <ErrorBoundary label="Theme toggle">
          <ThemeToggle />
        </ErrorBoundary>
      </header>
      {/*
        Bottom padding keeps whichever section ends up last (section order
        is admin-configurable, so it isn't always "contact") from sitting
        flush against the viewport edge — the fixed dev-mode diagnostics
        badge (see devIndicators in next.config.ts) floats over page
        content at a fixed screen corner regardless of scroll position,
        and would otherwise overlap the final section's form fields/buttons.
      */}
      <main className="pb-24">
        {orderedSections.map((setting) => {
          if (setting.kind === "core") {
            return (
              <ErrorBoundary key={`core-${setting.id}`} label={setting.id}>
                {coreRenderers[setting.id]()}
              </ErrorBoundary>
            );
          }
          const section = data.customSections.find((candidate) => candidate.id === setting.id);
          return section ? (
            <ErrorBoundary key={`custom-${setting.id}`} label={section.title}>
              <CustomSectionRenderer section={section} />
            </ErrorBoundary>
          ) : null;
        })}
      </main>
      <ErrorBoundary label="Evidence viewer">
        <EvidenceViewerModal entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
      </ErrorBoundary>
    </>
  );
}

interface VaultAppProps {
  readonly initialData: ResolvedProfileData;
}

/**
 * A `null` Suspense fallback would render as a truly blank page while
 * `VaultAppInner` (which reads `useSearchParams`) is suspended — this
 * fallback makes sure something is always visible instead.
 */
function AppLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <p className="font-mono text-sm text-foreground/50">Loading…</p>
    </div>
  );
}

export function VaultApp({ initialData }: VaultAppProps) {
  return (
    <ErrorBoundary label="Portfolio app">
      <ProfileDataProvider data={initialData}>
        <Suspense fallback={<AppLoadingFallback />}>
          <VaultAppInner />
        </Suspense>
      </ProfileDataProvider>
    </ErrorBoundary>
  );
}
