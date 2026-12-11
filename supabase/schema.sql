-- Run once in Supabase -> SQL Editor -> New query -> paste this whole file -> Run.
--
-- Access model: every table has Row Level Security enabled with NO
-- policies defined. That means the public/anon key can read or write
-- *nothing* in any of them — only the server-side service role key
-- (SUPABASE_SERVICE_ROLE_KEY, used exclusively in Next.js Route Handlers,
-- never shipped to the browser) can, because the service role bypasses
-- RLS entirely. This app never uses a public Supabase key.

-- ---------------------------------------------------------------------------
-- vault_items: one row per item added through the /admin dashboard
-- (projects, videos, PDFs, links, events, CVs). Hand-authored and
-- CLI-added entries stay in version-controlled source (src/data/profileData.ts)
-- and are never written here — this table is admin-dashboard-only.
-- ---------------------------------------------------------------------------
create table if not exists vault_items (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table vault_items enable row level security;

-- ---------------------------------------------------------------------------
-- profile: a single settings row (id = 1) holding everything else the
-- dashboard edits — custom sections, core/custom section visibility and
-- order, and profile overrides (headline, summary, location, contact
-- links, role tracks, hero config including the uploaded portrait URL).
-- ---------------------------------------------------------------------------
create table if not exists profile (
  id int primary key default 1,
  data jsonb not null,
  constraint profile_single_row check (id = 1)
);
alter table profile enable row level security;

-- ---------------------------------------------------------------------------
-- contact_messages: every submission through the public contact form,
-- plus the /admin Messages inbox (read/unread, delete).
-- ---------------------------------------------------------------------------
create table if not exists contact_messages (
  id text primary key,
  created_at timestamptz not null default now(),
  name text,
  email text,
  topic text check (topic in ('tech', 'pr-events', 'video', 'other')),
  message text not null check (char_length(message) between 1 and 5000),
  read boolean not null default false
);
create index if not exists contact_messages_created_at_idx on contact_messages (created_at desc);
alter table contact_messages enable row level security;

-- ---------------------------------------------------------------------------
-- Storage: create a bucket named "vault-assets" by hand (Storage -> New
-- bucket in the dashboard — the SQL API can't create buckets). Mark it
-- PUBLIC: the app calls getPublicUrl(), which only resolves to a working
-- link on a public bucket. Uploaded filenames are always server-generated
-- random strings (never the original filename), so making the bucket
-- public does not expose anything guessable or sensitive.
-- ---------------------------------------------------------------------------
