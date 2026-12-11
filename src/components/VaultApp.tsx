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
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-background focus:px-3 focus:py-2 focus:text-sm"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
        <div className="ed-shell flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3">
          <a href="#main-content" className="group flex items-baseline gap-3" aria-label={`${data.identity.name} — back to top`}>
            <span className="font-serif text-lg leading-none tracking-tight text-foreground">{data.identity.name}</span>
            <span className="ed-eyebrow hidden transition-colors group-hover:text-accent md:inline">Portfolio &amp; Archive</span>
          </a>
          <div className="flex items-center gap-3">
            <ErrorBoundary label="Track switcher">
              <TrackSwitcher tracks={data.tracks} value={track} onChange={setTrack} />
            </ErrorBoundary>
            <ErrorBoundary label="Theme toggle">
              <ThemeToggle />
            </ErrorBoundary>
          </div>
        </div>
      </header>
      {/*
        Bottom padding keeps whichever section ends up last (section order
        is admin-configurable, so it isn't always "contact") from sitting
        flush against the viewport edge — the fixed dev-mode diagnostics
        badge (see devIndicators in next.config.ts) floats over page
        content at a fixed screen corner regardless of scroll position,
        and would otherwise overlap the final section's form fields/buttons.
        `ed-counter-root` resets the CSS counter that numbers each section
        head (§ 01, § 02…) in rendered order.
      */}
      <main id="main-content" tabIndex={-1} className="ed-counter-root flex-1 focus:outline-none">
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
      <footer className="border-t border-border pb-24">
        <div className="ed-shell flex flex-wrap items-baseline justify-between gap-4 py-10">
          <p className="font-serif text-base text-foreground">{data.identity.name}</p>
          <p className="ed-eyebrow">Portfolio · Document vault · Kept by hand</p>
        </div>
      </footer>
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
      <p className="ed-eyebrow animate-pulse">Opening the archive…</p>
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
