/**
 * Runtime validation for every shape in the vault and the profile shell
 * around it. `profileData.ts` parses its raw data object through
 * `profileDataSchema` at module load time, so a malformed entry fails the
 * build/dev-server start immediately with a precise, field-level error
 * instead of surfacing as a confusing runtime bug in a component later.
 */

import { z } from "zod";
import { isSafeUrl, type IsSafeUrlOptions } from "@/security/urlGuard";
import type {
  Award,
  AwardLevel,
  CV,
  CVFormat,
  Education,
  DegreeType,
  EmploymentType,
  Event,
  EventFormat,
  EventRole,
  Experience,
  ExternalLink,
  ExternalLinkKind,
  Leadership,
  LinkCategory,
  LinkEntry,
  PDFCategory,
  PDFDocument,
  Project,
  ProjectStatus,
  SourceStatus,
  VaultEntry,
  VaultVisibility,
  Video,
  VideoProvider,
} from "@/types/vault";
import type {
  ColorToken,
  ContactLink,
  ContactLinkKind,
  CVProfile,
  DesignTokens,
  Identity,
  MotionToken,
  ProfileData,
  RoleTrack,
  TrackId,
  TypographyToken,
} from "@/types/profile";

/**
 * Resolution base for root-relative asset paths (e.g. `/documents/cv.pdf`)
 * when checking them with `isSafeUrl`. This is never rendered or fetched —
 * it only lets the HTTPS-only allowlist apply uniformly to both absolute
 * external URLs and the site's own self-hosted files. `example.com` is the
 * IANA/RFC 2606-reserved documentation domain, chosen specifically so it
 * can never resolve to a real, unintended origin.
 */
export const ASSET_BASE_URL = "https://example.com";

export function safeUrlSchema(options: IsSafeUrlOptions = {}) {
  return z.string().refine((value) => isSafeUrl(value, { base: ASSET_BASE_URL, ...options }), {
    message:
      "URL must be HTTPS (or a root-relative path) and use an allowed protocol — see src/security/urlGuard.ts",
  });
}

const httpsOrMailtoUrlSchema = safeUrlSchema({ allowedProtocols: ["https:", "mailto:", "tel:"] });

/** Accepts `"YYYY"`, `"YYYY-MM"`, or `"YYYY-MM-DD"`. */
export const dateStringSchema = z
  .string()
  .regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, "Expected an ISO 8601 date: YYYY, YYYY-MM, or YYYY-MM-DD");

const visibilitySchema: z.ZodType<VaultVisibility> = z.enum(["public", "unlisted", "private"]);
const sourceStatusSchema: z.ZodType<SourceStatus> = z.enum(["confirmed", "pending-verification"]);
const trackIdSchema: z.ZodType<TrackId> = z.enum(["all", "tech-product-data", "events-media-leadership"]);

const baseFields = {
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  tags: z.array(z.string().min(1)).optional(),
  highlights: z.array(z.string().min(1)).optional(),
  place: z.string().min(1).max(160).optional(),
  visibility: visibilitySchema,
  trackIds: z.array(trackIdSchema).min(1, "An entry must belong to at least one track"),
  featured: z.boolean().optional(),
  order: z.number().int().optional(),
  sourceStatus: sourceStatusSchema.optional(),
  createdAt: dateStringSchema,
  updatedAt: dateStringSchema,
};

// ---------------------------------------------------------------------------
// CV
// ---------------------------------------------------------------------------

const cvFormatSchema: z.ZodType<CVFormat> = z.enum(["pdf", "docx"]);

export const cvSchema = z.object({
  ...baseFields,
  kind: z.literal("cv"),
  language: z.string().min(1),
  version: z.string().min(1),
  format: cvFormatSchema,
  fileUrl: safeUrlSchema(),
  fileSizeBytes: z.number().positive().optional(),
  isPrimary: z.boolean(),
}) satisfies z.ZodType<CV>;

// ---------------------------------------------------------------------------
// Project
// ---------------------------------------------------------------------------

const projectStatusSchema: z.ZodType<ProjectStatus> = z.enum([
  "live",
  "in-progress",
  "archived",
  "concept",
]);

const externalLinkKindSchema: z.ZodType<ExternalLinkKind> = z.enum([
  "repository",
  "live-demo",
  "case-study",
  "documentation",
  "other",
]);

const externalLinkSchema: z.ZodType<ExternalLink> = z.object({
  label: z.string().min(1),
  url: safeUrlSchema(),
  kind: externalLinkKindSchema,
});

export const projectSchema = z.object({
  ...baseFields,
  kind: z.literal("project"),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "slug must be lowercase kebab-case"),
  role: z.string().min(1).optional(),
  status: projectStatusSchema,
  techStack: z.array(z.string().min(1)),
  links: z.array(externalLinkSchema),
  coverImageUrl: safeUrlSchema().optional(),
  gallery: z.array(safeUrlSchema()).optional(),
  startDate: dateStringSchema,
  endDate: dateStringSchema.optional(),
}) satisfies z.ZodType<Project>;

// ---------------------------------------------------------------------------
// Video
// ---------------------------------------------------------------------------

const videoProviderSchema: z.ZodType<VideoProvider> = z.enum(["youtube", "vimeo", "self-hosted"]);

export const videoSchema = z.object({
  ...baseFields,
  kind: z.literal("video"),
  provider: videoProviderSchema,
  videoId: z.string().min(1),
  url: safeUrlSchema(),
  thumbnailUrl: safeUrlSchema().optional(),
  durationSeconds: z.number().positive().optional(),
  publishedAt: dateStringSchema,
}) satisfies z.ZodType<Video>;

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

const pdfCategorySchema: z.ZodType<PDFCategory> = z.enum([
  "certificate",
  "report",
  "whitepaper",
  "transcript",
  "reference",
  "other",
]);

export const pdfDocumentSchema = z.object({
  ...baseFields,
  kind: z.literal("pdf"),
  category: pdfCategorySchema,
  fileUrl: safeUrlSchema(),
  fileSizeBytes: z.number().positive().optional(),
  pageCount: z.number().int().positive().optional(),
}) satisfies z.ZodType<PDFDocument>;

// ---------------------------------------------------------------------------
// Link
// ---------------------------------------------------------------------------

const linkCategorySchema: z.ZodType<LinkCategory> = z.enum([
  "social",
  "publication",
  "press",
  "portfolio",
  "contact",
  "other",
]);

export const linkEntrySchema = z.object({
  ...baseFields,
  kind: z.literal("link"),
  url: safeUrlSchema({ allowedProtocols: ["https:", "mailto:", "tel:"] }),
  category: linkCategorySchema,
  icon: z.string().min(1).optional(),
}) satisfies z.ZodType<LinkEntry>;

// ---------------------------------------------------------------------------
// Event
// ---------------------------------------------------------------------------

const eventRoleSchema: z.ZodType<EventRole> = z.enum([
  "speaker",
  "organizer",
  "panelist",
  "mentor",
  "participant",
  "attendee",
]);

const eventFormatSchema: z.ZodType<EventFormat> = z.enum(["in-person", "virtual", "hybrid"]);

export const eventSchema = z.object({
  ...baseFields,
  kind: z.literal("event"),
  eventName: z.string().min(1),
  role: eventRoleSchema,
  format: eventFormatSchema,
  location: z.string().min(1).optional(),
  startDate: dateStringSchema,
  endDate: dateStringSchema.optional(),
  url: safeUrlSchema().optional(),
}) satisfies z.ZodType<Event>;

// ---------------------------------------------------------------------------
// Leadership
// ---------------------------------------------------------------------------

export const leadershipSchema = z.object({
  ...baseFields,
  kind: z.literal("leadership"),
  organization: z.string().min(1),
  role: z.string().min(1),
  startDate: dateStringSchema,
  endDate: dateStringSchema.optional(),
  achievements: z.array(z.string().min(1)).optional(),
  organizationUrl: safeUrlSchema().optional(),
}) satisfies z.ZodType<Leadership>;

// ---------------------------------------------------------------------------
// Experience
// ---------------------------------------------------------------------------

const employmentTypeSchema: z.ZodType<EmploymentType> = z.enum([
  "full-time",
  "part-time",
  "internship",
  "contract",
  "freelance",
  "volunteer",
]);

export const experienceSchema = z.object({
  ...baseFields,
  kind: z.literal("experience"),
  company: z.string().min(1),
  role: z.string().min(1),
  employmentType: employmentTypeSchema,
  location: z.string().min(1).optional(),
  remote: z.boolean().optional(),
  startDate: dateStringSchema,
  endDate: dateStringSchema.optional(),
  achievements: z.array(z.string().min(1)).optional(),
  technologies: z.array(z.string().min(1)).optional(),
  companyUrl: safeUrlSchema().optional(),
}) satisfies z.ZodType<Experience>;

// ---------------------------------------------------------------------------
// Education
// ---------------------------------------------------------------------------

const degreeTypeSchema: z.ZodType<DegreeType> = z.enum([
  "high-school",
  "associate",
  "bachelor",
  "master",
  "doctorate",
  "certificate",
  "diploma",
  "bootcamp",
]);

export const educationSchema = z.object({
  ...baseFields,
  kind: z.literal("education"),
  institution: z.string().min(1),
  degree: degreeTypeSchema,
  fieldOfStudy: z.string().min(1),
  startDate: dateStringSchema,
  endDate: dateStringSchema.optional(),
  gpa: z.number().min(0).max(5).optional(),
  achievements: z.array(z.string().min(1)).optional(),
  institutionUrl: safeUrlSchema().optional(),
}) satisfies z.ZodType<Education>;

// ---------------------------------------------------------------------------
// Award
// ---------------------------------------------------------------------------

const awardLevelSchema: z.ZodType<AwardLevel> = z.enum([
  "international",
  "national",
  "regional",
  "institutional",
  "organizational",
]);

export const awardSchema = z.object({
  ...baseFields,
  kind: z.literal("award"),
  issuer: z.string().min(1),
  level: awardLevelSchema.optional(),
  awardedAt: dateStringSchema,
  credentialUrl: safeUrlSchema().optional(),
  certificateFileUrl: safeUrlSchema().optional(),
}) satisfies z.ZodType<Award>;

// ---------------------------------------------------------------------------
// Discriminated union over every vault entry kind
// ---------------------------------------------------------------------------

export const vaultEntrySchema: z.ZodType<VaultEntry> = z.discriminatedUnion("kind", [
  cvSchema,
  projectSchema,
  videoSchema,
  pdfDocumentSchema,
  linkEntrySchema,
  eventSchema,
  leadershipSchema,
  experienceSchema,
  educationSchema,
  awardSchema,
]);

// ---------------------------------------------------------------------------
// Profile shell: identity, tracks, CV profiles, design tokens
// ---------------------------------------------------------------------------

export const roleTrackSchema: z.ZodType<RoleTrack> = z.object({
  id: trackIdSchema,
  label: z.string().min(1),
  description: z.string().min(1),
});

const contactLinkKindSchema: z.ZodType<ContactLinkKind> = z.enum([
  "email",
  "phone",
  "social",
  "website",
]);

export const contactLinkSchema: z.ZodType<ContactLink> = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  url: httpsOrMailtoUrlSchema,
  kind: contactLinkKindSchema,
});

const identitySchema: z.ZodType<Identity> = z.object({
  name: z.string().min(1),
  headline: z.string().min(1),
  location: z.string().min(1).optional(),
  summary: z.string().min(1),
  avatarUrl: safeUrlSchema().optional(),
  contactLinks: z.array(contactLinkSchema),
});

const cvProfileSchema: z.ZodType<CVProfile> = z
  .object({
    id: z.string().min(1),
    trackIds: z.array(trackIdSchema).min(1),
    headline: z.string().min(1),
    summary: z.string().min(1),
    cvEntryId: z.string().min(1).optional(),
    scriptDocumentId: z.string().min(1).optional(),
    videoEntryId: z.string().min(1).optional(),
    keySkills: z.array(z.string().min(1)),
  })
  .refine((profile) => Boolean(profile.cvEntryId ?? profile.videoEntryId), {
    message: "A CV profile needs at least one of cvEntryId or videoEntryId",
  });

const typographyTokenSchema: z.ZodType<TypographyToken> = z.object({
  role: z.enum(["sans", "serif", "mono"]),
  cssVariable: z.string().min(1),
  fontFamily: z.string().min(1),
  recommendation: z.string().min(1),
});

const colorTokenSchema: z.ZodType<ColorToken> = z.object({
  name: z.string().min(1),
  light: z.string().min(1),
  dark: z.string().min(1),
  usage: z.string().min(1),
});

const motionTokenSchema: z.ZodType<MotionToken> = z.object({
  name: z.string().min(1),
  durationMs: z.number().positive(),
  easing: z.string().min(1),
  usage: z.string().min(1),
});

const designTokensSchema: z.ZodType<DesignTokens> = z.object({
  typography: z.array(typographyTokenSchema),
  palette: z.array(colorTokenSchema),
  motion: z.array(motionTokenSchema),
});

export const profileDataSchema: z.ZodType<ProfileData> = z.object({
  identity: identitySchema,
  tracks: z.array(roleTrackSchema).min(1),
  cvProfiles: z.array(cvProfileSchema),
  designTokens: designTokensSchema,
  entries: z.array(vaultEntrySchema),
});

/**
 * Parses and validates the raw profile data object, throwing a single
 * readable error listing every failing field if the data is malformed.
 * Call this once at module scope in `profileData.ts` — never on every
 * render — so a bad edit fails fast at build/dev-server start.
 */
export function parseProfileData(raw: unknown): ProfileData {
  const result = profileDataSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid profile data in src/data/profileData.ts:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
