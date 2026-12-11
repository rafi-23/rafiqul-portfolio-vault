import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import crypto from "node:crypto";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseAdminOverrides } from "@/data/adminSchema";
import { isSafeUrl } from "@/security/urlGuard";
import type { AdminOverrides } from "@/types/adminStore";

/**
 * Persistence adapter for everything the `/admin` dashboard changes:
 * profile overrides, vault items, custom sections, and uploaded files.
 *
 * Backend is chosen per-call by environment, not at module load, so a
 * single running process always reflects whatever `SUPABASE_URL` /
 * `SUPABASE_SERVICE_ROLE_KEY` are currently set to:
 *
 * - Both set → Supabase: JSON state in the `portfolio_vault` table (one
 *   row, id 1), files in the `vault-assets` Storage bucket. This is the
 *   only path that survives Vercel's read-only production filesystem.
 * - Otherwise → local disk: JSON state in `data/vault-store.json`, files
 *   in `public/uploads/`. Works out of the box for local dev; does NOT
 *   persist on Vercel in production (see `isPersistentStorageAvailable`).
 *
 * Every admin API route goes through `readOverrides`/`writeOverrides`/
 * `uploadAsset` here rather than touching either backend directly — this
 * is the only module that needs to change to add a third backend later.
 * See `docs/deploying-persistent-storage.md` for Supabase project setup.
 */

export const EMPTY_OVERRIDES: AdminOverrides = {
  vaultItems: [],
  customSections: [],
  sectionSettings: [],
  profileOverrides: {},
};

const LOCAL_OVERRIDES_PATH = path.join(process.cwd(), "data", "vault-store.json");
const LOCAL_UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

const SUPABASE_TABLE = "portfolio_vault";
const SUPABASE_BUCKET = "vault-assets";
/** Single-row table — every read/write targets this one id. */
const SUPABASE_ROW_ID = 1;

/** Resolution base for the local upload path when checking it with `isSafeUrl` — see vaultSchema.ts's identical use. */
const ASSET_BASE_URL = "https://example.com";

export function getSupabaseConfig(): { readonly url: string; readonly serviceRoleKey: string } | null {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    return null;
  }
  return { url, serviceRoleKey };
}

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

// Cached per Supabase config so a credential change (e.g. between test
// runs) doesn't stick to a stale client; keyed on the url+key pair rather
// than created fresh every call, which would reopen a connection per request.
let cachedClient: { readonly key: string; readonly client: SupabaseClient } | null = null;

export async function getSupabaseClient(config: { readonly url: string; readonly serviceRoleKey: string }): Promise<SupabaseClient> {
  const key = `${config.url}:${config.serviceRoleKey}`;
  if (cachedClient?.key === key) {
    return cachedClient.client;
  }
  // Imported lazily so the package is never touched on the local-disk path
  // (and so a missing/misconfigured install can't break local dev at all).
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient(config.url, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  cachedClient = { key, client };
  return client;
}

// ---------------------------------------------------------------------------
// Vault JSON state (profile overrides, vault items, custom sections, section settings)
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

async function readOverridesFromSupabase(config: { readonly url: string; readonly serviceRoleKey: string }): Promise<AdminOverrides> {
  const client = await getSupabaseClient(config);
  const { data, error } = await client
    .from(SUPABASE_TABLE)
    .select("data")
    .eq("id", SUPABASE_ROW_ID)
    .maybeSingle<{ data: unknown }>();

  if (error) {
    console.error(`[vaultStorage] Supabase read from "${SUPABASE_TABLE}" failed — using empty overrides:`, error.message);
    return EMPTY_OVERRIDES;
  }
  if (!data) {
    return EMPTY_OVERRIDES;
  }

  try {
    return parseAdminOverrides(data.data);
  } catch (parseError) {
    console.error(`[vaultStorage] Row in "${SUPABASE_TABLE}" failed schema validation — using empty overrides:`, parseError);
    return EMPTY_OVERRIDES;
  }
}

async function writeOverridesToSupabase(
  config: { readonly url: string; readonly serviceRoleKey: string },
  overrides: AdminOverrides,
): Promise<void> {
  const client = await getSupabaseClient(config);
  const { error } = await client.from(SUPABASE_TABLE).upsert({ id: SUPABASE_ROW_ID, data: overrides });
  if (error) {
    throw new Error(`[vaultStorage] Supabase write to "${SUPABASE_TABLE}" failed: ${error.message}`);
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
