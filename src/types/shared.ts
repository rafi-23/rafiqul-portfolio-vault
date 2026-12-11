/**
 * Primitive type aliases shared between `src/types/vault.ts` and
 * `src/types/profile.ts`. Split out to avoid a circular import between
 * those two files while keeping both pure (zero runtime imports).
 */

/** Calendar date or timestamp in ISO 8601 form, e.g. `"2024-05-01"`. */
export type ISODateString = string;

/**
 * A URL that originates from data rather than a hardcoded internal route.
 * Must be validated with `isSafeUrl`/`getSafeEmbedUrl` before use.
 */
export type SafeUrlString = string;

/** The role-oriented lens a visitor can filter the whole site through. */
export type TrackId = "all" | "tech-product-data" | "events-media-leadership";
