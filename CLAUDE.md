# CLAUDE.md

Engineering standards for this repository. These rules are mandatory for any
code generated or modified here, by a human or an agent. If a change
conflicts with a rule below, fix the change — don't relax the rule.

## Project

A production-grade portfolio & document vault: a personal site that also
serves as a structured, strongly-typed repository of CVs, projects, videos,
PDFs, links, events, leadership roles, work experience, education, and
awards.

**Stack:** Next.js 16 (App Router, Turbopack), TypeScript 5 (`strict`),
Tailwind CSS v4, Framer Motion, Zod.

## Next.js 16 notes

This project was scaffolded on Next.js 16.5.1, which has real breaking
changes relative to older training data and documentation. Before writing
App Router code, be aware:

- `params` and `searchParams` in `page.tsx`/`layout.tsx`/`route.ts`, and
  `cookies()`/`headers()`/`draftMode()`, are **async** (`Promise`-wrapped).
  There is no synchronous fallback. Use the generated `PageProps<'/route'>`
  / `LayoutProps<'/route'>` helpers (`npx next typegen`) for type-safe
  access.
- `middleware.ts` has been renamed `proxy.ts` (the `middleware` export/file
  convention is deprecated). It must live **next to `app/`** — since this
  project's app directory is `src/app`, the file is `src/proxy.ts`, not a
  project-root `proxy.ts` (that silently never runs; Next won't warn you).
  Proxy defaults to the **Node.js runtime** here (unlike old Edge-only
  Middleware), so `node:crypto` etc. are available in it.
- `images.remotePatterns` entries must specify `protocol`, `hostname`, and
  `pathname`/`search` explicitly — an omitted field is treated as a wildcard
  and is a lint-worthy security smell, not just a style nit.
- `experimental.cacheComponents` (Cache Components / PPR) is **deliberately
  disabled** in `next.config.ts`. It's a real architectural commitment (every
  piece of dynamic data needs an explicit `<Suspense>` boundary or the build
  fails) and should only be turned on as its own planned migration, not
  incidentally.
- When genuinely unsure whether an API behaves the way training data
  suggests, check `node_modules/next/dist/docs/` before guessing — it ships
  the exact docs for the installed version.

## Folder structure

```text
src/
  app/          Routes only: page.tsx, layout.tsx, loading.tsx, error.tsx,
                route.ts, metadata. No business logic, no data shaping —
                call into src/data and src/lib instead.
  components/   Reusable UI. Typed props, no implicit `any`. Prefer small,
                composable, presentational components; keep data-fetching
                components at Server Component boundaries.
  data/         Typed accessors for vault content (CVs, projects, etc.).
                Every exported accessor validates its payload against a
                zod schema from src/lib before returning — never casts
                unvalidated input to a src/types shape with `as`.
  lib/          Framework-agnostic utilities and zod schemas. No JSX, no
                `next/*` imports that tie it to a rendering context.
  types/        Pure TypeScript interfaces/types (see src/types/vault.ts).
                Zero runtime imports — no zod, no React — so these files
                can be imported anywhere without pulling in behavior.
  security/     Security-critical runtime helpers (URL allow-listing,
                sanitization). Treat changes here as higher-scrutiny:
                they exist specifically to prevent an XSS/open-redirect
                class of bug.
  proxy.ts      Route guard (see "Next.js 16 notes" — must stay at this
                level, next to app/, not the project root).
scripts/        One-off Node/tsx CLI tools (e.g. add-vault-item.ts). Not
                part of the Next.js build; run via `npm run <script>`.
data/           Runtime-written JSON state (admin-overrides.json). Not
                source code — see "Admin dashboard & runtime overrides".
```

## TypeScript rules

- `strict: true` in `tsconfig.json` is non-negotiable. Never weaken it and
  never add `// @ts-ignore`/`// @ts-expect-error` without a comment
  explaining why the error is expected and safe to suppress.
- `any` is forbidden. Use `unknown` plus narrowing, or a generic. If a
  third-party type is genuinely missing, write a minimal local `.d.ts`
  rather than reaching for `any`.
- Every exported function has an explicit return type — don't rely on
  inference across a module boundary.
- `interface` for object shapes that represent an entity or component props
  (and may be extended, as every type in `src/types/vault.ts` is via
  `VaultEntryBase`); `type` for unions, intersections, and mapped types.
- Prefer `readonly` on fields and arrays for data that isn't mutated after
  creation.
- Anything entering the app from outside the type system — a content file,
  a future CMS payload, a form submission, a query param — is parsed with a
  `zod` schema at the boundary before it is used as its corresponding
  `src/types` shape. Casting unvalidated external data with `as` is a bug,
  not a shortcut.

## Data integrity: `sourceStatus`

Every `VaultEntryBase` carries an optional `sourceStatus`. Data entered
before it's been confirmed against a real source document (a CV PDF, an
official record) must be marked `sourceStatus: "pending-verification"` and
use the `PENDING_DATE` sentinel (`src/data/profileData.ts`) for any date
field that isn't actually known — never a plausible-looking guessed date.
UI components must check `isPending()`/`sourceStatus` (see
`src/lib/vaultQuery.ts`) before rendering a date and show a
`PendingBadge` instead of silently presenting unverified specifics as
fact. When a real source document becomes available, update the entry's
fields and remove `sourceStatus` (or set it to `"confirmed"`).

## Admin dashboard & runtime overrides

The public page does **not** read the static `profileData` singleton
directly for rendering. `src/app/page.tsx` is `force-dynamic` and calls
`resolveProfileData()` (`src/lib/resolveProfileData.ts`) on every request,
merging the static, build-time `profileData` with runtime admin overrides
(`src/lib/adminStore.ts`) into a `ResolvedProfileData`, which it passes to
`<VaultApp initialData={...}>`. Every rendering component reads that data
via `useProfileData()` (`src/components/ProfileDataContext.tsx`) — **never**
`import { profileData } from "@/data/profileData"` directly in a component
that needs to reflect admin edits. `src/lib/vaultQuery.ts` is a pure
`createVaultIndex(entries, cvProfiles)` factory for exactly this reason: it
has to work on either the static base data or the resolved/merged data.

**Auth:** `/api/admin/*` (except `/api/admin/login`) is guarded centrally
in `src/proxy.ts` via a signed, stateless session cookie
(`src/lib/adminSession.ts` — HMAC over an expiry, constant-time-compared).
Requires `ADMIN_PASSCODE` in the environment; `SESSION_SECRET` is
recommended for production (falls back to `ADMIN_PASSCODE` if unset). The
`/admin` page checks the same cookie server-side and renders a login form
or the dashboard — it isn't proxy-redirected, to avoid a redirect loop for
anonymous visitors.

**Persistence caveat (same pattern as uploads below):**
`src/lib/adminStore.ts` persists admin overrides as JSON at
`data/admin-overrides.json` on the local filesystem. This works for local
dev and any traditional long-running server. It does **not** work on a
read-only-filesystem serverless platform (e.g. Vercel) in production —
writes there won't persist across invocations/deploys. Swap
`readOverrides`/`writeOverrides` for a real store (Vercel KV, Supabase,
etc.) before deploying there; every admin route goes through that one
module. `/api/admin/upload` actively **refuses** to write
(`501`) when it detects `VERCEL=1` in production, rather than silently
losing uploaded files.

## Security-by-default rules

- **No raw HTML injection.** `dangerouslySetInnerHTML` is forbidden by
  default. The only exception is content sanitized with `DOMPurify`
  immediately before use, with the `sanitize()` call and the
  `dangerouslySetInnerHTML` consuming it in the same function — never
  sanitize "upstream" and trust the result later.
- **URL allow-listing is mandatory.** Every externally-sourced URL rendered
  as an `href`, `src`, or iframe target must pass through `isSafeUrl` or
  `getSafeEmbedUrl` from `src/security/urlGuard.ts`. The default allowlist
  is `https:` only; `javascript:`, `data:`, `vbscript:`, `file:`, `blob:`,
  and `about:` are always rejected, even if a caller's options try to allow
  them. Fields typed `SafeUrlString` in `src/types/vault.ts` carry this
  obligation — hardcoded internal routes (`/about`, `next/link` targets)
  don't need it.
- **External links get `rel="noopener noreferrer"`.** Use the
  `SAFE_EXTERNAL_LINK_REL` constant exported from `urlGuard.ts` rather than
  a hardcoded string, and only set `target="_blank"` when intentionally
  leaving the app.
- **No secrets or PII in the client bundle.** Anything under
  `NEXT_PUBLIC_*` is public by definition — never put a real secret there.
  Non-public secrets are read from `process.env` only inside server-only
  code (Server Components, Route Handlers, Server Actions) and are never
  threaded through props into a Client Component.
- **Validate at every boundary.** Form submissions, query params, route
  params, and data-file contents are all validated with a `zod` schema
  where they enter the system, before any downstream code touches them —
  no hand-rolled ad-hoc checks standing in for a schema.
- **No string-built queries.** This project has no database today; if one
  is added, parameterized queries are mandatory and string-interpolating
  user input into a query or shell command is forbidden.
- **Keep the security headers intact.** `next.config.ts`'s
  `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security`
  headers are load-bearing. Any CSP change must be justified by a concrete
  new origin or feature and should tighten scope rather than loosen it
  (e.g. a specific hostname, never a bare `*`).

## Performance & SEO rules

- Use semantic HTML (`nav`, `main`, `header`, `footer`, `article`,
  `section`) — reach for a generic `div` only when no semantic element
  fits.
- Every user-reachable route ships real metadata (title, description,
  OpenGraph, Twitter card) via a static `metadata` export or
  `generateMetadata`. No route is left with placeholder/boilerplate titles.
- All images go through `next/image`. Remote sources must be added to
  `images.remotePatterns` in `next.config.ts` with explicit
  `protocol`/`hostname`/`pathname` — no wildcard hosts.
- Every interactive element is reachable and operable via keyboard (visible
  focus states, correct tab order, no click-only handlers), and non-text
  content has accurate `aria-label`/`alt` text. Framer Motion animations
  must respect `prefers-reduced-motion`.
- Fonts load via `next/font`; third-party scripts load via `next/script`
  with a strategy appropriate to their priority — nothing blocks first
  render unnecessarily.

## Environment variables

- `ADMIN_PASSCODE` — required to use `/admin`. Without it, login returns
  `503` and the admin area is effectively disabled.
- `SESSION_SECRET` — optional; signs admin session cookies. Falls back to
  `ADMIN_PASSCODE` if unset. Set a dedicated value in production.
- `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` — optional locally, required
  for production on Vercel. **Server-only** — there is deliberately no
  `NEXT_PUBLIC_SUPABASE_*` variant anywhere; no Client Component ever talks
  to Supabase directly. When set, vault items (`vault_items` table),
  profile/section settings (`profile` table), uploads (`vault-assets`
  bucket), and contact messages (`contact_messages` table,
  `src/lib/messageStore.ts`) persist in Supabase (SQL: `supabase/schema.sql`);
  otherwise they use `data/*.json` + `public/uploads/` on local disk.
  Template: `.env.example`.

## Commands

```sh
npm run dev       # Turbopack dev server
npm run build     # production build
npm run start     # run the production build
npm run lint      # eslint
npm run vault:add # interactive CLI to add a vault entry (writes to src/data/profileData.ts)
```
