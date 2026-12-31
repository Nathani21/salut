-- Accounts and sessions. Run in Neon's SQL Editor, once on each branch (dev and main).
-- Safe to run again: it only creates what is missing.

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  -- Google's permanent number for the account. No name or email is kept.
  google_sub text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  -- SHA-256 of the token in the visitor's cookie, so a copy of this table signs nobody in.
  token_hash text primary key,
  user_id uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists sessions_user_id on sessions (user_id);
create index if not exists sessions_expires_at on sessions (expires_at);
