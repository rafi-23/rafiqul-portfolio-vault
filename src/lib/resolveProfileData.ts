import "server-only";

import { profileData } from "@/data/profileData";
import { normalizeSectionSettings } from "./sectionSettings";
import { readOverrides } from "./vaultStorage";
import type { Identity } from "@/types/profile";
import type { ProfileOverrides, ResolvedProfileData } from "@/types/adminStore";

function mergeIdentity(base: Identity, overrides: ProfileOverrides): Identity {
  return {
    ...base,
    headline: overrides.headline ?? base.headline,
    summary: overrides.summary ?? base.summary,
    location: overrides.location ?? base.location,
    contactLinks: overrides.contactLinks ?? base.contactLinks,
  };
}

/**
 * Merges the static, build-time `profileData` with the runtime admin
 * overrides into what the public page actually renders. Call this from a
 * Server Component (`src/app/page.tsx`) — never from a Client Component,
 * since `readOverrides` does filesystem I/O.
 */
export async function resolveProfileData(): Promise<ResolvedProfileData> {
  const overrides = await readOverrides();

  const sectionSettings = normalizeSectionSettings(overrides.sectionSettings, overrides.customSections);

  return {
    ...profileData,
    identity: mergeIdentity(profileData.identity, overrides.profileOverrides),
    tracks: overrides.profileOverrides.tracks ?? profileData.tracks,
    hero: {
      greeting: "Hello!",
      ...overrides.profileOverrides.hero,
      portraitUrl: overrides.profileOverrides.hero?.portraitUrl ?? profileData.identity.avatarUrl,
    },
    // `private` entries are dropped here, server-side, so they never reach
    // the client payload; `unlisted` ones stay addressable by id (e.g. a
    // CV profile's cvEntryId) but are kept out of listings by vaultQuery.
    entries: [...profileData.entries, ...overrides.vaultItems].filter((entry) => entry.visibility !== "private"),
    // Only sections that will actually render are shipped to the client.
    customSections: overrides.customSections.filter((section) =>
      sectionSettings.some((setting) => setting.kind === "custom" && setting.id === section.id && setting.visible),
    ),
    sectionSettings,
  };
}
