"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MotionConfig } from "framer-motion";
import { Suspense, useState, type ReactNode } from "react";
import { PROOF_PARAM, proofIdSchema } from "@/lib/proofMeta";
import type { CoreSectionId, ResolvedProfileData } from "@/types/adminStore";
import type { TrackId } from "@/types/profile";
import type { VaultEntry } from "@/types/vault";
import { BackgroundCurtain, useCurtainIntensity } from "./BackgroundCurtain";
import { CareerSection } from "./CareerSection";
import { ContactSection } from "./ContactSection";
import { CustomSectionRenderer } from "./CustomSectionRenderer";
import { CVSection } from "./CVSection";
import { DualCharacterMotionStage } from "./DualCharacterMotionStage";
import { EducationAwardsSection } from "./EducationAwardsSection";
import { ErrorBoundary } from "./ErrorBoundary";
import { EvidenceViewerModal } from "./EvidenceViewerModal";
import { Hero } from "./Hero";
import { ProfileDataProvider, useProfileData } from "./ProfileDataContext";
import { SafeLink } from "./SafeLink";
import { ShowcaseBand } from "./ShowcaseBand";
import { SiteNav, type SiteNavItem } from "./SiteNav";
import { VaultExplorerSection } from "./VaultExplorerSection";

/** In-page anchor each core section is wrapped in (nav + CTA targets). */
const CORE_ANCHORS: Record<CoreSectionId, string> = {
  hero: "top",
  cvs: "resume",
  career: "experience",
  "education-awards": "education",
  "vault-explorer": "vault",
  contact: "contact",
};

function VaultAppInner() {
  const { data, index } = useProfileData();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const trackParam = searchParams.get("track");
  const track: TrackId =
    trackParam === "tech-product-data" || trackParam === "events-media-leadership" ? trackParam : "all";

  // `?proof=<id>` deep-links straight into the evidence viewer (shared via
  // "Copy Proof Link"). `undefined` = defer to the URL; once the visitor
  // opens/closes something locally, local state wins so the modal reacts
  // instantly instead of waiting on the router transition.
  const proofParam = proofIdSchema.safeParse(searchParams.get(PROOF_PARAM));
  const linkedEntry = proofParam.success ? (index.getEntryById(proofParam.data) ?? null) : null;
  const [localEntry, setLocalEntry] = useState<VaultEntry | null | undefined>(undefined);
  const selectedEntry = localEntry === undefined ? linkedEntry : localEntry;

  function setSelectedEntry(entry: VaultEntry | null): void {
    setLocalEntry(entry);
    // Native replaceState keeps the URL shareable without a server round
    // trip; Next.js syncs it into useSearchParams.
    const url = new URL(window.location.href);
    if (entry) {
      url.searchParams.set(PROOF_PARAM, entry.id);
    } else {
      url.searchParams.delete(PROOF_PARAM);
    }
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }
  const [curtainIntensity] = useCurtainIntensity();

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

  const orderedSections = [...data.sectionSettings].filter((setting) => setting.visible).sort((a, b) => a.order - b.order);
  const visibleCore = new Set<CoreSectionId>(
    orderedSections.flatMap((setting) => (setting.kind === "core" ? [setting.id] : [])),
  );
  const anchorIf = (id: CoreSectionId): string | undefined => (visibleCore.has(id) ? CORE_ANCHORS[id] : undefined);

  const vaultAnchor = anchorIf("vault-explorer");
  const contactAnchor = anchorIf("contact");
  // CVSection renders nothing without CV profiles, so "Resume" falls back
  // to the experience timeline rather than linking to an empty anchor.
  const resumeAnchor = data.cvProfiles.length > 0 ? (anchorIf("cvs") ?? anchorIf("career")) : anchorIf("career");

  const navItems: SiteNavItem[] = [
    ...(visibleCore.has("hero")
      ? [
          { anchor: "about", label: "About" },
          { anchor: "tracks", label: "Tracks" },
        ]
      : []),
    ...(vaultAnchor ? [{ anchor: vaultAnchor, label: "Vault" }] : []),
    ...(resumeAnchor ? [{ anchor: resumeAnchor, label: "Resume" }] : []),
    ...(contactAnchor ? [{ anchor: contactAnchor, label: "Contact" }] : []),
  ];

  const coreRenderers: Record<CoreSectionId, () => ReactNode> = {
    hero: () => (
      <>
        <Hero track={track} onTrackChange={setTrack} vaultAnchor={vaultAnchor} contactAnchor={contactAnchor} behindAnchor="tracks" />
        <ErrorBoundary label="Motion stage">
          <DualCharacterMotionStage track={track} onTrackChange={setTrack} />
        </ErrorBoundary>
        <ShowcaseBand track={track} onTrackChange={setTrack} onSelectEntry={setSelectedEntry} vaultAnchor={vaultAnchor} />
      </>
    ),
    cvs: () => <CVSection onSelectEntry={setSelectedEntry} />,
    career: () => <CareerSection track={track} />,
    "education-awards": () => <EducationAwardsSection track={track} />,
    "vault-explorer": () => <VaultExplorerSection track={track} onTrackChange={setTrack} onSelectEntry={setSelectedEntry} />,
    contact: () => <ContactSection />,
  };

  return (
    // `data-track` drives the track atmosphere colours and `data-curtain`
    // the background curtain's intensity (see globals.css); `display:
    // contents` keeps this wrapper out of layout entirely.
    <div data-track={track} data-curtain={curtainIntensity} className="trk-root contents">
      <BackgroundCurtain />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-background focus:px-4 focus:py-2 focus:text-sm"
      >
        Skip to content
      </a>
      <ErrorBoundary label="Navigation">
        <SiteNav name={data.identity.name} items={navItems} />
      </ErrorBoundary>
      {/*
        Bottom padding on the footer keeps whichever section ends up last
        (section order is admin-configurable) clear of the fixed dev-mode
        diagnostics badge (see devIndicators in next.config.ts).
        `ed-counter-root` resets the CSS counter that numbers each section
        head (01, 02…) in rendered order. When the hero is hidden, top
        padding keeps the first section clear of the floating navbar.
      */}
      <main
        id="main-content"
        tabIndex={-1}
        className={`ed-counter-root flex-1 focus:outline-none ${visibleCore.has("hero") ? "" : "pt-24"}`}
      >
        {orderedSections.map((setting) => {
          if (setting.kind === "core") {
            return (
              <ErrorBoundary key={`core-${setting.id}`} label={setting.id}>
                <div id={CORE_ANCHORS[setting.id]}>{coreRenderers[setting.id]()}</div>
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
      <footer className="sc-obsidian relative mt-8 overflow-hidden rounded-t-[36px] pb-24">
        <div aria-hidden="true" className="sc-mesh pointer-events-none absolute inset-0" />
        <div className="ed-shell relative flex flex-wrap items-end justify-between gap-8 pt-14">
          <div>
            <p className="text-[clamp(1.75rem,1.3rem+1.8vw,2.75rem)] font-bold leading-tight tracking-tight text-white">
              {data.identity.name}
              <span className="text-track transition-colors duration-500">.</span>
            </p>
            <p className="mt-2 max-w-md text-sm text-white/60">{data.identity.headline}</p>
          </div>
          {data.identity.contactLinks.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {data.identity.contactLinks.map((link) => (
                <li key={link.id}>
                  <SafeLink
                    href={link.url}
                    allowedProtocols={["https:", "mailto:", "tel:"]}
                    className="sc-glass inline-flex rounded-full px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-track hover:text-track"
                  >
                    {link.label}
                  </SafeLink>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="ed-shell relative mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/50">
          <p>
            © {new Date().getFullYear()} {data.identity.name}
          </p>
          <p>Portfolio · Document vault</p>
        </div>
      </footer>
      <ErrorBoundary label="Evidence viewer">
        <EvidenceViewerModal entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
      </ErrorBoundary>
    </div>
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
        <MotionConfig reducedMotion="user">
          <Suspense fallback={<AppLoadingFallback />}>
            <VaultAppInner />
          </Suspense>
        </MotionConfig>
      </ProfileDataProvider>
    </ErrorBoundary>
  );
}
