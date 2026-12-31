-- One save per account: words, removed words and progress. Run after 001, in Neon's SQL Editor,
-- once on each branch. Safe to run again: it only creates what is missing.

create table if not exists saves (
  user_id uuid primary key references users (id) on delete cascade,
  -- json, not jsonb: jsonb refuses some characters that JSON allows.
  data json not null,
  -- Goes up by one with every write. A device can only write over the version it has read.
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
