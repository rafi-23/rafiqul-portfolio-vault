import "server-only";

import { profileData } from "@/data/profileData";
import { readOverrides } from "./vaultStorage";
import type { Identity } from "@/types/profile";
import type { CoreSectionId, ProfileOverrides, ResolvedProfileData, SectionSetting } from "@/types/adminStore";

const DEFAULT_CORE_SECTION_ORDER: readonly CoreSectionId[] = [
  "hero",
  "cvs",
  "career",
  "education-awards",
  "vault-explorer",
  "contact",
];

function mergeIdentity(base: Identity, overrides: ProfileOverrides): Identity {
  return {
    ...base,
    headline: overrides.headline ?? base.headline,
    summary: overrides.summary ?? base.summary,
    location: overrides.location ?? base.location,
    contactLinks: overrides.contactLinks ?? base.contactLinks,
  };
}

function defaultSectionSettings(customSectionIds: readonly string[]): SectionSetting[] {
  const core: SectionSetting[] = DEFAULT_CORE_SECTION_ORDER.map((id, index) => ({
    kind: "core",
    id,
    visible: true,
    order: index,
  }));
  const custom: SectionSetting[] = customSectionIds.map((id, index) => ({
    kind: "custom",
    id,
    visible: true,
    order: core.length + index,
  }));
  return [...core, ...custom];
}

/**
 * Merges the static, build-time `profileData` with the runtime admin
 * overrides into what the public page actually renders. Call this from a
 * Server Component (`src/app/page.tsx`) — never from a Client Component,
 * since `readOverrides` does filesystem I/O.
 */
export async function resolveProfileData(): Promise<ResolvedProfileData> {
  const overrides = await readOverrides();

  const sectionSettings =
    overrides.sectionSettings.length > 0
      ? overrides.sectionSettings
      : defaultSectionSettings(overrides.customSections.map((section) => section.id));

  return {
    ...profileData,
    identity: mergeIdentity(profileData.identity, overrides.profileOverrides),
    tracks: overrides.profileOverrides.tracks ?? profileData.tracks,
    hero: {
      greeting: "Hello!",
      ...overrides.profileOverrides.hero,
      portraitUrl: overrides.profileOverrides.hero?.portraitUrl ?? profileData.identity.avatarUrl,
    },
    entries: [...profileData.entries, ...overrides.vaultItems],
    customSections: overrides.customSections,
    sectionSettings,
  };
}
