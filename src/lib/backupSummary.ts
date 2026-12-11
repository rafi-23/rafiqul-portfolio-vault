import { z } from "zod";
import type { AdminOverrides } from "@/types/adminStore";

export interface BackupSummary {
  readonly vaultItems: number;
  readonly customSections: number;
  readonly sectionSettings: number;
  /** Top-level profile override fields that are set (e.g. "hero", "identity"). */
  readonly profileFields: readonly string[];
}

/** Counts what a validated backup contains, for the admin import preview. */
export function summarizeOverrides(overrides: AdminOverrides): BackupSummary {
  return {
    vaultItems: overrides.vaultItems.length,
    customSections: overrides.customSections.length,
    sectionSettings: overrides.sectionSettings.length,
    profileFields: Object.entries(overrides.profileOverrides)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([key]) => key)
      .sort(),
  };
}

const backupSummarySchema = z.object({
  vaultItems: z.number().int().nonnegative(),
  customSections: z.number().int().nonnegative(),
  sectionSettings: z.number().int().nonnegative(),
  profileFields: z.array(z.string()),
});

/** Shape of `POST /api/admin/import` replies, parsed on the client before use. */
export const importResponseSchema = z.union([
  z.object({ ok: z.literal(true), mode: z.enum(["validate", "replace"]), summary: backupSummarySchema }),
  z.object({
    ok: z.literal(false),
    error: z.string().optional(),
    issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
]);

export type ImportResponse = z.infer<typeof importResponseSchema>;
