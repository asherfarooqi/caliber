-- Caliber accounts: one row per signed-in user holding what was device-only.
-- Auth users live in Supabase's auth.users (email + one-time code).
-- Run once in the Supabase SQL editor (or `supabase db push`).

create table if not exists public.caliber_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Same shape as localStorage caliber_history_v1: [{ "q": <encodeResult query>, "t": <ms> }], newest first, max 20.
  history jsonb not null default '[]'::jsonb,
  -- ms of the latest "Clear" on any device; cards saved before it are dropped on sync.
  history_cleared_at bigint not null default 0,
  -- Same shape as localStorage caliber_goal_v1: a Goal, or { "cleared": true, "t": <ms> }.
  goal jsonb,
  updated_at timestamptz not null default now()
);

alter table public.caliber_state enable row level security;

-- Each person can only see and write their own row. The anon key alone reads nothing.
drop policy if exists "own row: select" on public.caliber_state;
create policy "own row: select" on public.caliber_state
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "own row: insert" on public.caliber_state;
create policy "own row: insert" on public.caliber_state
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "own row: update" on public.caliber_state;
create policy "own row: update" on public.caliber_state
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Keep rows small: 20 cards of ~300 bytes each fits easily under this.
alter table public.caliber_state drop constraint if exists caliber_state_size;
alter table public.caliber_state add constraint caliber_state_size
  check (pg_column_size(history) < 65536 and coalesce(pg_column_size(goal), 0) < 4096);
