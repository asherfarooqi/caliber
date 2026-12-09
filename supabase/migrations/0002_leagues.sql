-- Caliber private leagues: leaderboards for a friend group, school, team or gym.
-- Invite-only: a league is invisible until you join it with its code.
-- Run after 0001_accounts.sql, once, in the Supabase SQL editor (or `supabase db push`).

-- Public-facing name, separate from the private caliber_state row.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 24),
  updated_at timestamptz not null default now()
);

create table if not exists public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 40),
  kind text not null default 'friends' check (kind in ('friends', 'school', 'team', 'gym')),
  -- 6 characters from an unambiguous alphabet, made by create_league().
  code text not null unique,
  owner uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.league_members (
  league_id uuid not null references public.leagues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The member's newest card (encodeResult query). Scores are recomputed from
  -- the lifts on every read, so a hand-edited score field can't exist.
  card_q text check (card_q is null or char_length(card_q) < 2000),
  card_t bigint,
  -- The card they had when they joined: the baseline for "most improved".
  base_q text check (base_q is null or char_length(base_q) < 2000),
  base_t bigint,
  joined_at timestamptz not null default now(),
  primary key (league_id, user_id)
);

create index if not exists league_members_user on public.league_members (user_id);

-- Membership check that bypasses RLS (avoids policies that query themselves).
create or replace function public.is_league_member(lid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from league_members where league_id = lid and user_id = auth.uid());
$$;

create or replace function public.shares_league_with(uid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from league_members a join league_members b on a.league_id = b.league_id
    where a.user_id = auth.uid() and b.user_id = uid
  );
$$;

alter table public.profiles enable row level security;
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;

-- Profiles: you, and people you share a league with.
drop policy if exists "profiles: read" on public.profiles;
create policy "profiles: read" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or public.shares_league_with(user_id));
drop policy if exists "profiles: insert own" on public.profiles;
create policy "profiles: insert own" on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Leagues: members read; the owner renames or deletes. Creating and joining go
-- through the functions below.
drop policy if exists "leagues: members read" on public.leagues;
create policy "leagues: members read" on public.leagues for select to authenticated
  using (public.is_league_member(id));
drop policy if exists "leagues: owner update" on public.leagues;
create policy "leagues: owner update" on public.leagues for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
drop policy if exists "leagues: owner delete" on public.leagues;
create policy "leagues: owner delete" on public.leagues for delete to authenticated
  using (owner = (select auth.uid()));

-- Members: members read each other; you update your own card; you leave, or
-- the owner removes you.
drop policy if exists "members: read" on public.league_members;
create policy "members: read" on public.league_members for select to authenticated
  using (public.is_league_member(league_id));
drop policy if exists "members: update own" on public.league_members;
create policy "members: update own" on public.league_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "members: leave or kick" on public.league_members;
create policy "members: leave or kick" on public.league_members for delete to authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.leagues l where l.id = league_id and l.owner = (select auth.uid()))
  );

-- Create a league and join it as owner. Returns the new league.
create or replace function public.create_league(p_name text, p_kind text, p_card_q text, p_card_t bigint)
returns public.leagues language plpgsql security definer set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
  l public.leagues;
  owned int;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select count(*) into owned from leagues where owner = auth.uid();
  if owned >= 10 then raise exception 'league limit reached'; end if;
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from leagues where code = c);
  end loop;
  insert into leagues (name, kind, code, owner) values (btrim(p_name), coalesce(p_kind, 'friends'), c, auth.uid())
    returning * into l;
  insert into league_members (league_id, user_id, card_q, card_t, base_q, base_t)
    values (l.id, auth.uid(), p_card_q, p_card_t, p_card_q, p_card_t);
  return l;
end;
$$;

-- Join by invite code (case-insensitive). Returns the league; joining twice is a no-op.
create or replace function public.join_league(p_code text, p_card_q text, p_card_t bigint)
returns public.leagues language plpgsql security definer set search_path = public as $$
declare
  l public.leagues;
  n int;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select * into l from leagues where code = upper(btrim(p_code));
  if l.id is null then raise exception 'no league with that code'; end if;
  select count(*) into n from league_members where league_id = l.id;
  if n >= 200 and not exists (select 1 from league_members where league_id = l.id and user_id = auth.uid()) then
    raise exception 'league is full';
  end if;
  insert into league_members (league_id, user_id, card_q, card_t, base_q, base_t)
    values (l.id, auth.uid(), p_card_q, p_card_t, p_card_q, p_card_t)
    on conflict (league_id, user_id) do nothing;
  return l;
end;
$$;

-- What a join link shows before joining: name, kind and size only.
create or replace function public.league_preview(p_code text)
returns table (name text, kind text, members bigint) language sql security definer stable set search_path = public as $$
  select l.name, l.kind, (select count(*) from league_members m where m.league_id = l.id)
  from leagues l where l.code = upper(btrim(p_code));
$$;

revoke all on function public.create_league(text, text, text, bigint) from public, anon;
revoke all on function public.join_league(text, text, bigint) from public, anon;
revoke all on function public.league_preview(text) from public;
grant execute on function public.create_league(text, text, text, bigint) to authenticated;
grant execute on function public.join_league(text, text, bigint) to authenticated;
grant execute on function public.league_preview(text) to anon, authenticated;
