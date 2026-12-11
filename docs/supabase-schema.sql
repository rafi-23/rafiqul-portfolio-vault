-- Run once in Supabase → SQL editor. Server-only access via the service
-- role key; Row Level Security is enabled with NO policies, so the public
-- anon key can't read or write either table.

-- Vault state: profile overrides, vault items, custom sections (one row).
create table if not exists portfolio_vault (
  id int primary key default 1,
  data jsonb not null,
  constraint single_row check (id = 1)
);
alter table portfolio_vault enable row level security;

-- Contact form inbox.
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

-- Storage: create a PUBLIC bucket named "vault-assets" (Storage → New bucket).
