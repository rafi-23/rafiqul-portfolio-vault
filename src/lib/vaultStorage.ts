import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import crypto from "node:crypto";
import path from "node:path";
import { parseAdminOverrides } from "@/data/adminSchema";
import { isSafeUrl } from "@/security/urlGuard";
import { getSupabaseClient, getSupabaseConfig } from "./supabaseClient";
import type { AdminOverrides } from "@/types/adminStore";
import type { VaultEntry } from "@/types/vault";

/**
 * Persistence adapter for everything the `/admin` dashboard changes:
 * profile overrides, vault items, custom sections, and uploaded files.
 *
 * Backend is chosen per-call by environment, not at module load, so a
 * single running process always reflects whatever `SUPABASE_URL` /
 * `SUPABASE_SERVICE_ROLE_KEY` are currently set to:
 *
 * - Both set → Supabase: one row per admin-added item in `vault_items`,
 *   everything else (custom sections, section settings, profile
 *   overrides) in a single-row `profile` table, files in the
 *   `vault-assets` Storage bucket. This is the only path that survives
 *   Vercel's read-only production filesystem.
 * - Otherwise → local disk: JSON state in `data/vault-store.json`, files
 *   in `public/uploads/`. Works out of the box for local dev; does NOT
 *   persist on Vercel in production (see `isPersistentStorageAvailable`).
 *
 * Every admin API route goes through `readOverrides`/`writeOverrides`/
 * `uploadAsset` here rather than touching either backend directly — this
 * is the only module that needs to change to add a third backend later.
 * See `supabase/schema.sql` for the exact table definitions.
 */

export const EMPTY_OVERRIDES: AdminOverrides = {
  vaultItems: [],
  customSections: [],
  sectionSettings: [],
  profileOverrides: {},
};

const LOCAL_OVERRIDES_PATH = path.join(process.cwd(), "data", "vault-store.json");
const LOCAL_UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

const VAULT_ITEMS_TABLE = "vault_items";
const PROFILE_TABLE = "profile";
/** Single-row table — every read/write targets this one id. */
const PROFILE_ROW_ID = 1;
const SUPABASE_BUCKET = "vault-assets";

/** Resolution base for the local upload path when checking it with `isSafeUrl` — see vaultSchema.ts's identical use. */
const ASSET_BASE_URL = "https://example.com";

/**
 * Local disk works everywhere except Vercel's read-only production
 * filesystem — a write there either throws or silently vanishes on the
 * next cold start. Callers (the upload route, the dashboard) use this to
 * fail loudly instead of pretending a write succeeded.
 */
export function isPersistentStorageAvailable(): boolean {
  if (getSupabaseConfig()) {
    return true;
  }
  return !(Boolean(process.env.VERCEL) && process.env.NODE_ENV === "production");
}

// ---------------------------------------------------------------------------
// Vault state: `vault_items` (one row per admin-added item) + `profile`
// (one row holding custom sections, section settings, profile overrides)
// ---------------------------------------------------------------------------

export async function readOverrides(): Promise<AdminOverrides> {
  const supabaseConfig = getSupabaseConfig();
  return supabaseConfig ? readOverridesFromSupabase(supabaseConfig) : readOverridesFromDisk();
}

/** Re-validates on the way out too — a caller that built this object incorrectly fails loudly here, not with silently bad persisted data. */
export async function writeOverrides(overrides: AdminOverrides): Promise<void> {
  const validated = parseAdminOverrides(overrides);
  const supabaseConfig = getSupabaseConfig();
  if (supabaseConfig) {
    await writeOverridesToSupabase(supabaseConfig, validated);
    return;
  }
  await writeOverridesToDisk(validated);
}

async function readOverridesFromDisk(): Promise<AdminOverrides> {
  let raw: string;
  try {
    raw = await readFile(LOCAL_OVERRIDES_PATH, "utf8");
  } catch {
    return EMPTY_OVERRIDES;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.error(`[vaultStorage] ${LOCAL_OVERRIDES_PATH} contains invalid JSON — ignoring it and using empty overrides.`);
    return EMPTY_OVERRIDES;
  }

  try {
    return parseAdminOverrides(parsed);
  } catch (error) {
    console.error(`[vaultStorage] ${LOCAL_OVERRIDES_PATH} failed schema validation — ignoring it:`, error);
    return EMPTY_OVERRIDES;
  }
}

async function writeOverridesToDisk(overrides: AdminOverrides): Promise<void> {
  await mkdir(path.dirname(LOCAL_OVERRIDES_PATH), { recursive: true });
  await writeFile(LOCAL_OVERRIDES_PATH, JSON.stringify(overrides, null, 2), "utf8");
}

interface ProfileRowData {
  readonly customSections?: AdminOverrides["customSections"];
  readonly sectionSettings?: AdminOverrides["sectionSettings"];
  readonly profileOverrides?: AdminOverrides["profileOverrides"];
}

async function readOverridesFromSupabase(config: { readonly url: string; readonly serviceRoleKey: string }): Promise<AdminOverrides> {
  const client = await getSupabaseClient(config);

  const [itemsResult, profileResult] = await Promise.all([
    client.from(VAULT_ITEMS_TABLE).select("data"),
    client.from(PROFILE_TABLE).select("data").eq("id", PROFILE_ROW_ID).maybeSingle<{ data: unknown }>(),
  ]);

  if (itemsResult.error) {
    console.error(`[vaultStorage] Supabase read from "${VAULT_ITEMS_TABLE}" failed — using empty overrides:`, itemsResult.error.message);
    return EMPTY_OVERRIDES;
  }
  if (profileResult.error) {
    console.error(`[vaultStorage] Supabase read from "${PROFILE_TABLE}" failed — using empty overrides:`, profileResult.error.message);
    return EMPTY_OVERRIDES;
  }

  const vaultItems = (itemsResult.data ?? []).map((row) => row.data as unknown);
  const profileRow = (profileResult.data?.data ?? {}) as ProfileRowData;

  try {
    return parseAdminOverrides({
      vaultItems,
      customSections: profileRow.customSections ?? [],
      sectionSettings: profileRow.sectionSettings ?? [],
      profileOverrides: profileRow.profileOverrides ?? {},
    });
  } catch (parseError) {
    console.error(`[vaultStorage] Data in "${VAULT_ITEMS_TABLE}"/"${PROFILE_TABLE}" failed schema validation — using empty overrides:`, parseError);
    return EMPTY_OVERRIDES;
  }
}

/**
 * Full replace, matching the local-disk backend's semantics: the caller
 * always sends the complete current state, so `vault_items` is cleared
 * and re-inserted wholesale rather than diffed.
 */
async function writeOverridesToSupabase(
  config: { readonly url: string; readonly serviceRoleKey: string },
  overrides: AdminOverrides,
): Promise<void> {
  const client = await getSupabaseClient(config);

  const { error: deleteError } = await client.from(VAULT_ITEMS_TABLE).delete().not("id", "is", null);
  if (deleteError) {
    throw new Error(`[vaultStorage] Supabase clear of "${VAULT_ITEMS_TABLE}" failed: ${deleteError.message}`);
  }

  if (overrides.vaultItems.length > 0) {
    const rows = overrides.vaultItems.map((item: VaultEntry) => ({ id: item.id, data: item }));
    const { error: insertError } = await client.from(VAULT_ITEMS_TABLE).insert(rows);
    if (insertError) {
      throw new Error(`[vaultStorage] Supabase insert into "${VAULT_ITEMS_TABLE}" failed: ${insertError.message}`);
    }
  }

  const profileRow: ProfileRowData = {
    customSections: overrides.customSections,
    sectionSettings: overrides.sectionSettings,
    profileOverrides: overrides.profileOverrides,
  };
  const { error: profileError } = await client.from(PROFILE_TABLE).upsert({ id: PROFILE_ROW_ID, data: profileRow });
  if (profileError) {
    throw new Error(`[vaultStorage] Supabase write to "${PROFILE_TABLE}" failed: ${profileError.message}`);
  }
}

// ---------------------------------------------------------------------------
// Uploaded assets (PDFs, images, video, etc.)
// ---------------------------------------------------------------------------

export interface UploadAssetInput {
  /** File bytes — already read from the incoming `FormData` by the caller. */
  readonly buffer: Buffer;
  /** Extension without a leading dot, e.g. `"pdf"` — the caller has already validated the MIME type this came from. */
  readonly extension: string;
  readonly contentType: string;
}

export interface UploadAssetResult {
  readonly url: string;
}

/**
 * Stores one already-validated file (size/MIME checks are the caller's
 * job — see `src/app/api/admin/upload/route.ts`) under a fresh random
 * filename, never the client-supplied one, and returns a URL that has
 * already passed `isSafeUrl`.
 */
export async function uploadAsset(input: UploadAssetInput): Promise<UploadAssetResult> {
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${input.extension}`;
  const supabaseConfig = getSupabaseConfig();
  const url = supabaseConfig
    ? await uploadAssetToSupabase(supabaseConfig, filename, input)
    : await uploadAssetToDisk(filename, input);

  if (!isSafeUrl(url, { base: ASSET_BASE_URL })) {
    // Should be unreachable (Supabase Storage returns https:, the local
    // path is always root-relative) — fail loudly rather than hand back
    // a URL that `safeUrlSchema()` would reject anyway once saved.
    throw new Error(`[vaultStorage] Generated upload URL failed the safe-URL check: ${url}`);
  }
  return { url };
}

async function uploadAssetToDisk(filename: string, input: UploadAssetInput): Promise<string> {
  await mkdir(LOCAL_UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(LOCAL_UPLOAD_DIR, filename), input.buffer);
  return `/uploads/${filename}`;
}

async function uploadAssetToSupabase(
  config: { readonly url: string; readonly serviceRoleKey: string },
  filename: string,
  input: UploadAssetInput,
): Promise<string> {
  const client = await getSupabaseClient(config);
  const { error } = await client.storage.from(SUPABASE_BUCKET).upload(filename, input.buffer, {
    contentType: input.contentType,
    upsert: false,
  });
  if (error) {
    throw new Error(`[vaultStorage] Supabase Storage upload to "${SUPABASE_BUCKET}" failed: ${error.message}`);
  }

  const { data } = client.storage.from(SUPABASE_BUCKET).getPublicUrl(filename);
  return data.publicUrl;
}
