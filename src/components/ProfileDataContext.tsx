"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { createVaultIndex, type VaultIndex } from "@/lib/vaultQuery";
import type { ResolvedProfileData } from "@/types/adminStore";

interface ProfileDataContextValue {
  readonly data: ResolvedProfileData;
  readonly index: VaultIndex;
}

const ProfileDataContext = createContext<ProfileDataContextValue | null>(null);

interface ProfileDataProviderProps {
  readonly data: ResolvedProfileData;
  readonly children: ReactNode;
}

/**
 * Supplies the request-time-resolved profile data (static base +
 * admin overrides, merged in `src/lib/resolveProfileData.ts`) to every
 * rendering component below it, along with a `VaultIndex` built once per
 * data snapshot. Components read this via `useProfileData()` instead of
 * importing the static `profileData` singleton directly, so admin edits
 * actually show up without a rebuild.
 */
export function ProfileDataProvider({ data, children }: ProfileDataProviderProps) {
  const index = useMemo(() => createVaultIndex(data.entries, data.cvProfiles), [data]);
  const value = useMemo(() => ({ data, index }), [data, index]);
  return <ProfileDataContext.Provider value={value}>{children}</ProfileDataContext.Provider>;
}

export function useProfileData(): ProfileDataContextValue {
  const value = useContext(ProfileDataContext);
  if (!value) {
    throw new Error("useProfileData() must be used within a <ProfileDataProvider>.");
  }
  return value;
}
