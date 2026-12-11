/**
 * Runtime validation for admin-dashboard-managed state (custom sections,
 * section settings, profile overrides, and the overrides file as a
 * whole). Every admin API route parses its input through these schemas
 * before persisting anything via `src/lib/vaultStorage.ts` — the dashboard
 * is a trusted-but-still-validated client, not an exception to the
 * "validate at every boundary" rule in CLAUDE.md.
 */

import { z } from "zod";
import { contactLinkSchema, dateStringSchema, roleTrackSchema, safeUrlSchema, vaultEntrySchema } from "./vaultSchema";
import type {
  AdminOverrides,
  CoreSectionId,
  CustomSection,
  CustomSectionEntry,
  HeroSettings,
  ProfileOverrides,
  SectionLayout,
  SectionSetting,
} from "@/types/adminStore";

const sectionLayoutSchema: z.ZodType<SectionLayout> = z.enum(["cards", "list", "timeline", "media-grid"]);

export const customSectionEntrySchema: z.ZodType<CustomSectionEntry> = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1).optional(),
  date: dateStringSchema.optional(),
  tags: z.array(z.string().min(1)).optional(),
  url: safeUrlSchema().optional(),
  pdfUrl: safeUrlSchema().optional(),
  videoUrl: safeUrlSchema().optional(),
});

export const customSectionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().min(1).optional(),
  layout: sectionLayoutSchema,
  visible: z.boolean(),
  order: z.number().int(),
  entries: z.array(customSectionEntrySchema),
}) satisfies z.ZodType<CustomSection>;

const coreSectionIdSchema: z.ZodType<CoreSectionId> = z.enum([
  "hero",
  "cvs",
  "career",
  "education-awards",
  "vault-explorer",
  "contact",
]);

export const sectionSettingSchema: z.ZodType<SectionSetting> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("core"), id: coreSectionIdSchema, visible: z.boolean(), order: z.number().int() }),
  z.object({ kind: z.literal("custom"), id: z.string().min(1), visible: z.boolean(), order: z.number().int() }),
]);

export const heroSettingsSchema: z.ZodType<HeroSettings> = z.object({
  greeting: z.string().trim().min(1).max(40).optional(),
  role: z.string().trim().min(1).max(120).optional(),
  portraitUrl: safeUrlSchema().optional(),
  quote: z.string().trim().min(1).max(280).optional(),
  rating: z.number().min(0).max(5).optional(),
  ratingLabel: z.string().trim().min(1).max(80).optional(),
  statValue: z.string().trim().min(1).max(24).optional(),
  statLabel: z.string().trim().min(1).max(80).optional(),
});

export const profileOverridesSchema: z.ZodType<ProfileOverrides> = z.object({
  headline: z.string().min(1).max(200).optional(),
  summary: z.string().min(1).max(2000).optional(),
  location: z.string().min(1).max(100).optional(),
  contactLinks: z.array(contactLinkSchema).optional(),
  tracks: z.array(roleTrackSchema).min(1).optional(),
  hero: heroSettingsSchema.optional(),
});

export const adminOverridesSchema: z.ZodType<AdminOverrides> = z.object({
  vaultItems: z.array(vaultEntrySchema),
  customSections: z.array(customSectionSchema),
  sectionSettings: z.array(sectionSettingSchema),
  profileOverrides: profileOverridesSchema,
});

/** Input for creating a custom section — the server assigns `id`, `order`, `visible`, and `entries`. */
export const createCustomSectionInputSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().min(1).optional(),
  layout: sectionLayoutSchema,
});

/** Input for updating a custom section — `id` comes from the URL, everything else is optional. */
export const updateCustomSectionInputSchema = customSectionSchema.omit({ id: true }).partial();

export function parseAdminOverrides(raw: unknown): AdminOverrides {
  const result = adminOverridesSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid admin overrides data:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
