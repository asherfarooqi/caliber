/**
 * Private leagues over Supabase (schema: supabase/migrations/0002_leagues.sql).
 * Loaded lazily with the account module; nothing here runs for signed-out
 * visitors. Every member's newest saved card is posted to their leagues when
 * they open them, so a board is as fresh as its members' last tests.
 */
import { loadAccount } from './account-lite';
import { read as readHistory } from './history';
import { trackEvent } from './analytics';
import type { MemberRow } from './league-rank';

export type LeagueKind = 'friends' | 'school' | 'team' | 'gym';

export const KIND_LABEL: Record<LeagueKind, string> = {
  friends: 'Friends',
  school: 'School',
  team: 'Team',
  gym: 'Gym',
};

export interface League {
  id: string;
  name: string;
  kind: LeagueKind;
  code: string;
  owner: string;
  created_at: string;
}

export interface LeagueBoard {
  league: League;
  members: MemberRow[];
  me: string;
}

async function db() {
  const m = await loadAccount();
  const c = m.getClient();
  const { data } = await c.auth.getSession();
  const uid = data.session?.user?.id ?? null;
  return { c, uid };
}

function latestCard(): { q: string; t: number } | null {
  return readHistory()[0] ?? null;
}

function friendly(msg: string | undefined): string {
  const m = (msg ?? '').toLowerCase();
  if (m.includes('no league')) return 'No league with that code. Check it and try again.';
  if (m.includes('full')) return 'That league is full.';
  if (m.includes('limit')) return 'You already run 10 leagues.';
  if (m.includes('sign in')) return 'Sign in first.';
  if (m.includes('display_name') || m.includes('check')) return 'That name is too short or too long.';
  return 'Something went wrong. Try again.';
}

/* --------------------------------- Profile --------------------------------- */

export async function getDisplayName(): Promise<string | null> {
  const { c, uid } = await db();
  if (!uid) return null;
  const { data } = await c.from('profiles').select('display_name').eq('user_id', uid).maybeSingle();
  return (data?.display_name as string | undefined) ?? null;
}

export async function setDisplayName(name: string): Promise<{ error: string | null }> {
  const { c, uid } = await db();
  if (!uid) return { error: 'Sign in first.' };
  const { error } = await c.from('profiles').upsert({ user_id: uid, display_name: name.trim(), updated_at: new Date().toISOString() });
  return { error: error ? friendly(error.message) : null };
}

/* --------------------------------- Leagues --------------------------------- */

export async function myLeagues(): Promise<League[]> {
  const { c, uid } = await db();
  if (!uid) return [];
  const { data, error } = await c
    .from('league_members')
    .select('leagues(id,name,kind,code,owner,created_at)')
    .eq('user_id', uid)
    .order('joined_at', { ascending: false });
  if (error || !data) return [];
  return (data as unknown as { leagues: League | null }[]).map((r) => r.leagues).filter((l): l is League => !!l);
}

export async function createLeague(name: string, kind: LeagueKind): Promise<{ league: League | null; error: string | null }> {
  const { c } = await db();
  const card = latestCard();
  const { data, error } = await c.rpc('create_league', { p_name: name.trim(), p_kind: kind, p_card_q: card?.q ?? null, p_card_t: card?.t ?? null });
  if (error) return { league: null, error: friendly(error.message) };
  trackEvent('league_created', { kind });
  return { league: data as League, error: null };
}

export async function joinLeague(code: string): Promise<{ league: League | null; error: string | null }> {
  const { c } = await db();
  const card = latestCard();
  const { data, error } = await c.rpc('join_league', { p_code: code, p_card_q: card?.q ?? null, p_card_t: card?.t ?? null });
  if (error) return { league: null, error: friendly(error.message) };
  trackEvent('league_joined', {});
  return { league: data as League, error: null };
}

export async function previewLeague(code: string): Promise<{ name: string; kind: LeagueKind; members: number } | null> {
  const { c } = await db();
  const { data } = await c.rpc('league_preview', { p_code: code });
  const row = Array.isArray(data) ? data[0] : null;
  return row ? { name: row.name, kind: row.kind, members: Number(row.members) } : null;
}

/** Post my newest card to every league I'm in (baseline stays the card I joined with). */
export async function postLatestCard(): Promise<void> {
  const card = latestCard();
  const { c, uid } = await db();
  if (!card || !uid) return;
  const { data } = await c.from('league_members').select('league_id,card_t,base_q').eq('user_id', uid);
  for (const row of (data ?? []) as { league_id: string; card_t: number | null; base_q: string | null }[]) {
    if (row.card_t !== null && row.card_t >= card.t) continue;
    const patch: Record<string, unknown> = { card_q: card.q, card_t: card.t };
    if (!row.base_q) Object.assign(patch, { base_q: card.q, base_t: card.t });
    await c.from('league_members').update(patch).eq('league_id', row.league_id).eq('user_id', uid);
  }
}

export async function loadBoard(id: string): Promise<LeagueBoard | null> {
  const { c, uid } = await db();
  if (!uid) return null;
  const { data: league } = await c.from('leagues').select('*').eq('id', id).maybeSingle();
  if (!league) return null;
  const { data: rows } = await c.from('league_members').select('user_id,card_q,card_t,base_q,base_t').eq('league_id', id);
  const ids = (rows ?? []).map((r) => r.user_id as string);
  const { data: profiles } = ids.length ? await c.from('profiles').select('user_id,display_name').in('user_id', ids) : { data: [] };
  const names = new Map((profiles ?? []).map((p) => [p.user_id as string, p.display_name as string]));
  const members: MemberRow[] = (rows ?? []).map((r, i) => ({
    user_id: r.user_id as string,
    card_q: (r.card_q as string | null) ?? null,
    card_t: r.card_t === null ? null : Number(r.card_t),
    base_q: (r.base_q as string | null) ?? null,
    base_t: r.base_t === null ? null : Number(r.base_t),
    name: names.get(r.user_id as string) ?? `Lifter ${i + 1}`,
  }));
  return { league: league as League, members, me: uid };
}

export async function leaveLeague(id: string): Promise<boolean> {
  const { c, uid } = await db();
  if (!uid) return false;
  const { error } = await c.from('league_members').delete().eq('league_id', id).eq('user_id', uid);
  if (!error) trackEvent('league_left', {});
  return !error;
}

export async function removeMember(id: string, userId: string): Promise<boolean> {
  const { c } = await db();
  const { error } = await c.from('league_members').delete().eq('league_id', id).eq('user_id', userId);
  if (!error) trackEvent('league_member_removed', {});
  return !error;
}

export async function deleteLeague(id: string): Promise<boolean> {
  const { c } = await db();
  const { error } = await c.from('leagues').delete().eq('id', id);
  if (!error) trackEvent('league_deleted', {});
  return !error;
}
