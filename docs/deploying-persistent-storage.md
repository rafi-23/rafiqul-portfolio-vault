# Persisting admin data, uploads and contact messages on Vercel

> **Quick start:** run `docs/supabase-schema.sql` in Supabase, create a
> public `vault-assets` bucket, then set `SUPABASE_URL` and
> `SUPABASE_SERVICE_ROLE_KEY` (template: `.env.example`).

## Contact messages

The contact form saves every message through `src/lib/messageStore.ts`,
using the same backend rule:

- Supabase configured → `contact_messages` table (see the SQL file).
- Otherwise, locally → `data/contact-messages.json` (gitignored).
- Vercel production **without** Supabase → the form returns `503` and
  asks visitors to use the contact links, so a message is never silently
  lost. The Admin Studio **Messages** tab shows which backend is active.

All `/admin` persistence — profile overrides, vault items, custom
sections, and uploaded files — goes through one adapter:
`src/lib/vaultStorage.ts`. It picks a backend per call, based on whether
`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set:

- **Both set → Supabase.** JSON state lives in a `portfolio_vault` table
  (one row, `id = 1`); uploaded files go to a `vault-assets` Storage
  bucket. This is the only path that survives Vercel's production
  filesystem, which is read-only outside `/tmp` and doesn't persist `/tmp`
  itself between invocations or deploys.
- **Neither set → local disk.** JSON state in `data/vault-store.json`,
  files in `public/uploads/`. Works out of the box for local dev and any
  traditional long-running Node server — but not on Vercel in production,
  where `/api/admin/upload` returns `501` rather than silently losing a
  file (`isPersistentStorageAvailable()` in `vaultStorage.ts`).

Nothing else needs to change to switch backends — every admin API route
already calls `readOverrides`/`writeOverrides`/`uploadAsset` from
`vaultStorage.ts` rather than touching either backend directly.

## Setting up Supabase

1. Create a project at [supabase.com](https://supabase.com); note the
   project URL and the **service role** key (Project Settings → API) —
   service role, not the public `anon` key, since this runs server-only.
2. **Database** — SQL editor → create the one-row overrides table:

   ```sql
   create table portfolio_vault (
     id int primary key default 1,
     data jsonb not null,
     constraint single_row check (id = 1)
   );
   ```

   No seed row needed — `readOverrides()` returns an empty-overrides
   default when the table has no row yet, and the first admin save
   inserts it via `upsert`.
3. **Storage** → New bucket → `vault-assets`. Mark it **public** (the
   dashboard calls `getPublicUrl`, which only resolves to a working link
   on a public bucket; if you need a private bucket instead, switch
   `uploadAssetToSupabase` in `vaultStorage.ts` to `createSignedUrl` and
   persist the signed URL's expiry alongside it).
4. Set these in your environment (`.env.local` locally; Vercel → Project
   Settings → Environment Variables in production):

   ```env
   SUPABASE_URL=https://<project>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
   ```

5. Nothing else to install or wire — `@supabase/supabase-js` is already a
   dependency, and `vaultStorage.ts` imports it lazily (only when these
   two env vars are actually set), so leaving them unset keeps local dev
   on the disk backend with zero Supabase calls ever made.

## After switching

- Every URL `uploadAsset()` returns is checked against `isSafeUrl`
  (`src/security/urlGuard.ts`) before the route hands it back — Supabase
  Storage's `getPublicUrl` and the local `/uploads/...` path both already
  satisfy it, so this should never reject in practice; if it ever does,
  that's `vaultStorage.ts` failing loudly on purpose rather than handing
  back a URL `safeUrlSchema()` would reject later anyway.
- `ADMIN_PASSCODE` and the session-cookie checks in `src/proxy.ts` are
  unrelated to this switch and need no changes — storage backend and
  admin auth are independent.
