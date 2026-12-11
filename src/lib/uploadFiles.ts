import { z } from "zod";

/**
 * Content types for the extensions the admin upload route accepts
 * (see `src/app/api/admin/upload/route.ts`). Shared with the
 * `/uploads/[file]` route that serves runtime uploads back.
 */
export const UPLOAD_CONTENT_TYPES: Readonly<Record<string, string>> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
};

/** Exactly the filename shape `uploadAsset` generates: `<ms timestamp>-<12 hex>.<ext>`. */
export const uploadFilenameSchema = z
  .string()
  .regex(/^\d{10,16}-[a-f0-9]{12}\.(pdf|docx|png|jpg|webp|mp4|webm)$/, "Invalid upload filename.");
