/**
 * URL state for shareable result links (§6.2/6.3). A result encodes to
 * /r?... so the exact card can be rebuilt with no onboarding, and the same
 * denormalized params (pc, ar) drive the per-result link preview in /api/r.
 *
 * Weights are stored in kg (the scoring unit) for lossless reconstruction;
 * the chosen display unit is carried separately.
 */
import type { Population, Sex } from '../data/standards';
import { LIFT_BY_ID, type LiftId } from '../data/standards';
import { isScored } from '../data/standards';
import type { IronRankResult, ResolvedInput } from './result';
import { buildResult } from './result';
import { AGE_MAX, AGE_MIN, BW_MAX_KG, BW_MIN_KG, LIFT_MAX_KG, MAX_REPS } from '../state/quizReducer';

const SEX_TO: Record<Sex, string> = { male: 'm', female: 'f' };
const SEX_FROM: Record<string, Sex> = { m: 'male', f: 'female' };
const POP_TO: Record<Population, string> = { general: 'gen', gym: 'gym', serious: 'ser' };
const POP_FROM: Record<string, Population> = {
  gen: 'general',
  gym: 'gym',
  ser: 'serious',
};

const r2 = (n: number): string => String(Math.round(n * 100) / 100);

export function encodeResult(result: IronRankResult): string {
  const { input, composite, dots } = result;
  const p = new URLSearchParams();
  p.set('s', SEX_TO[input.sex]);
  p.set('a', String(input.age));
  p.set('u', input.unit);
  p.set('w', r2(input.bodyweightKg));
  p.set('p', POP_TO[input.population]);
  p.set(
    'L',
    input.entries.map((e) => `${e.id}~${r2(e.weightKg)}~${e.reps}`).join(','),
  );
  // Denormalized for OG / fast preview.
  p.set('sc', String(composite.strengthScore));
  p.set('ti', composite.overallTier);
  p.set('pc', String(Math.round(composite.overallPct * 10) / 10));
  if (result.archetype) p.set('ar', result.archetype.id);
  if (dots) {
    p.set('do', String(Math.round(dots.score)));
    p.set('dl', dots.label);
  }
  return p.toString();
}

export function resultPath(result: IronRankResult): string {
  return `/r?${encodeResult(result)}`;
}

export function resultUrl(result: IronRankResult, origin: string): string {
  return `${origin}/r?${encodeResult(result)}`;
}

/** Parse query params back into resolved scoring input. Returns null if invalid. */
export function decodeInput(params: URLSearchParams): ResolvedInput | null {
  const sex = SEX_FROM[params.get('s') ?? ''];
  const population = POP_FROM[params.get('p') ?? ''];
  const age = Math.round(Number(params.get('a')));
  const bodyweightKg = Number(params.get('w'));
  const unit = params.get('u');
  const L = params.get('L') ?? '';
  if (!sex || !population) return null;
  // Same bounds the quiz enforces — a hand-edited link can't produce a card
  // the app itself would never have generated.
  if (!Number.isFinite(age) || age < AGE_MIN || age > AGE_MAX) return null;
  if (!Number.isFinite(bodyweightKg) || bodyweightKg < BW_MIN_KG || bodyweightKg > BW_MAX_KG) return null;

  const seen = new Set<string>();
  const entries = L.split(',')
    .map((chunk) => {
      const [id, w, repsRaw] = chunk.split('~');
      // Same cap as the stepper (MAX_REPS) so a shared link reproduces the card exactly.
      const reps = Math.max(1, Math.min(MAX_REPS, Math.round(Number(repsRaw)) || 1));
      return { id: id as LiftId, weightKg: Number(w), reps };
    })
    .filter((e) => {
      const meta = e.id ? LIFT_BY_ID[e.id] : undefined;
      if (!meta || seen.has(e.id)) return false;
      if (!Number.isFinite(e.weightKg) || e.weightKg > LIFT_MAX_KG) return false;
      if (meta.addedLoad ? e.weightKg < 0 : e.weightKg <= 0) return false;
      seen.add(e.id);
      return true;
    });
  // A card needs at least one ranked lift, or every number on it is zero.
  if (!entries.some((e) => isScored(e.id))) return null;

  return {
    sex,
    age,
    bodyweightKg,
    population,
    unit: unit === 'lb' ? 'lb' : 'kg',
    entries,
  };
}

/** Decode a full result from a URL (recomputes from inputs — authoritative). */
export function decodeResult(params: URLSearchParams): IronRankResult | null {
  const input = decodeInput(params);
  if (!input) return null;
  return buildResult(input);
}

/* --------------------------- Challenge / head-to-head ------------------------- *
 * The peer loop runs entirely on URL state — no accounts, no backend.
 *   /r?<X>            → X's result (solo)
 *   /r?<X>&vs=<Y>     → X-vs-Y head-to-head (Y encoded into one param)
 *   ...&c=1           → framed as a challenge to the opener ("beat this")
 * ----------------------------------------------------------------------------- */

const VS = 'vs';
const CHALLENGE = 'c';

/** True when the link was sent as a challenge ("beat this"), not a plain result. */
export function isChallenge(params: URLSearchParams): boolean {
  return params.get(CHALLENGE) === '1';
}

/** Decode the opponent carried in a head-to-head link (the `vs` blob), or null. */
export function decodeOpponent(params: URLSearchParams): IronRankResult | null {
  const raw = params.get(VS);
  if (!raw) return null;
  try {
    return decodeResult(new URLSearchParams(raw));
  } catch {
    return null;
  }
}

/** `/r?...` path for a result, carrying an opponent for the head-to-head view. */
export function resultPathVs(result: IronRankResult, opponent: IronRankResult | null): string {
  const base = resultPath(result);
  return opponent ? `${base}&${VS}=${encodeURIComponent(encodeResult(opponent))}` : base;
}

/** Full shareable link (no challenge flag). Carries an opponent if head-to-head. */
export function shareLink(
  result: IronRankResult,
  origin: string,
  opponent?: IronRankResult | null,
): string {
  const base = resultUrl(result, origin);
  return opponent ? `${base}&${VS}=${encodeURIComponent(encodeResult(opponent))}` : base;
}

/** The challenge link — a shareable link flagged so the opener is dared to beat it. */
export function challengeLink(
  result: IronRankResult,
  origin: string,
  opponent?: IronRankResult | null,
): string {
  return `${shareLink(result, origin, opponent)}&${CHALLENGE}=1`;
}

/* ------------------------------ "Is this mine?" ------------------------------ *
 * A /r link can be the visitor's own result (refresh, Back/Forward) or someone
 * else's (copied URL, a verdict sent back by a rival). We remember the inputs of
 * results generated on this device so the page can frame itself correctly:
 * your own card gets share actions; someone else's becomes an invitation.
 * Population is excluded: it's a view toggle, not part of who you are.
 * ----------------------------------------------------------------------------- */

const OWN_KEY = 'caliber_own_v1';
const OWN_MAX = 20; // matches the My card history

export function inputKey(input: ResolvedInput): string {
  const L = input.entries.map((e) => `${e.id}~${r2(e.weightKg)}~${e.reps}`).join(',');
  return [SEX_TO[input.sex], input.age, r2(input.bodyweightKg), L].join('|');
}

export function rememberOwn(input: ResolvedInput): void {
  try {
    const key = inputKey(input);
    const list = ownKeys().filter((k) => k !== key);
    list.unshift(key);
    window.localStorage.setItem(OWN_KEY, JSON.stringify(list.slice(0, OWN_MAX)));
  } catch {
    /* storage blocked — shared-link framing falls back to "someone else's" */
  }
}

function ownKeys(): string[] {
  try {
    const raw = window.localStorage.getItem(OWN_KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

export function isOwn(input: ResolvedInput | null | undefined): boolean {
  if (!input) return false;
  return ownKeys().includes(inputKey(input));
}

/** URL for the same result viewed against another population (no reload). */
export function withPopulation(params: URLSearchParams, result: IronRankResult): string {
  const next = new URLSearchParams(encodeResult(result));
  for (const k of [VS, CHALLENGE]) {
    const v = params.get(k);
    if (v) next.set(k, v);
  }
  return `/r?${next.toString()}`;
}

/* ------------------------------ Share attribution ---------------------------- *
 * Every link a user sends carries a random share id + utm tags, so the viral
 * loop is measurable: shares per result → opens per share (distinct sid on
 * challenge_viewed / result_viewed) → completions per open.
 * ----------------------------------------------------------------------------- */

export function newShareId(): string {
  try {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  } catch {
    return Math.random().toString(36).slice(2, 12);
  }
}

export function tagShareUrl(url: string, medium: 'challenge' | 'verdict' | 'wrapped', sid: string): string {
  const u = new URL(url);
  u.searchParams.set('sid', sid);
  u.searchParams.set('utm_source', 'caliber_share');
  u.searchParams.set('utm_medium', medium);
  return u.toString();
}
