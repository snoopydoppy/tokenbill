-- Supabase schema for postmodel.ai/tokenbill (zero-PII leaderboard)
-- Stores ONLY aggregate numbers; never repo names, emails, or prompts.

create table if not exists public.tokenbill_receipts (
  id text primary key,
  handle text not null default 'anonymous',
  year integer not null default 2026,
  api_cost_usd numeric(12, 2) not null check (api_cost_usd >= 0 and api_cost_usd <= 5000000),
  sub_paid_usd numeric(10, 2) not null check (sub_paid_usd >= 0 and sub_paid_usd <= 500000),
  roi numeric(8, 2) not null,
  total_tokens bigint not null check (total_tokens >= 0),
  git_commits integer not null default 0 check (git_commits >= 0),
  tier integer not null check (tier between 1 and 7),
  tier_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_tokenbill_api_desc
  on public.tokenbill_receipts (year, api_cost_usd desc);

alter table public.tokenbill_receipts enable row level security;

-- Public read for leaderboard & receipt pages
create policy "Public read tokenbill receipts"
  on public.tokenbill_receipts for select
  using (true);

-- Inserts happen via server-side API route using service role key (rate-limited + sanity-checked)
