import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase access is server-only in this app — no Client Component ever
 * talks to Supabase directly, so there is deliberately no
 * `NEXT_PUBLIC_SUPABASE_URL` / anon key anywhere. Every read/write goes
 * through a Next.js Route Handler first, using the **service role** key,
 * which bypasses Row Level Security — RLS is enabled on every table with
 * no policies, so a public/anon key (even if one existed) could not read
 * or write any of them anyway. See `supabase/schema.sql`.
 */
export function getSupabaseConfig(): { readonly url: string; readonly serviceRoleKey: string } | null {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    return null;
  }
  return { url, serviceRoleKey };
}

// Cached per config so a credential change (e.g. between test runs) doesn't
// stick to a stale client; keyed on the url+key pair rather than created
// fresh every call, which would reopen a connection per request.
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
