/**
 * Caliber Wrapped / Then vs Now: two sets of numbers from the same lifter,
 * "then" (January, or an older card saved on this device) and "now", compared
 * lift by lift. Like the head-to-head, everything rides in the URL:
 *
 *   /wrapped?<now>&then=<encoded then>&y=2026
 *
 * `y` marks a Wrapped made in recap season (December or January), so the card
 * says "Wrapped 2026" for whoever opens the link, whenever they open it.
 * Without it the same page is framed as plain "Then vs Now".
 */
import { LIFT_BY_ID, isScored, type LiftId } from '../data/standards';
import { ARCHETYPES, withArticle, type ArchetypeId } from '../data/archetypes';
import { buildResult, repopulate, type IronRankResult } from './result';
import type { LiftEntry } from './scoring';
import { oneRM } from './scoring';
import { decodeResult, encodeResult, inputKey } from './share';
import { clubsFor } from './clubs';
import { fromKg, type Unit } from './units';

export const THEN_PARAM = 'then';
export const YEAR_PARAM = 'y';
/** `m=2026-12` frames the same story as a monthly report. */
export const MONTH_PARAM = 'm';

/* ---------------------------------- Season ---------------------------------- */

export { season, seasonYear, type Season } from './season';
import { parseMonth, type Season } from './season';

function parseYear(raw: string | null): number | null {
  const y = Math.round(Number(raw));
  return raw && Number.isFinite(y) && y >= 2024 && y <= 2100 ? y : null;
}

/* ------------------------------------ URL ----------------------------------- */

export function wrappedPath(now: IronRankResult, then: IronRankResult, year: number | null, month: string | null = null): string {
  const y = month ? `&${MONTH_PARAM}=${month}` : year ? `&${YEAR_PARAM}=${year}` : '';
  return `/wrapped?${encodeResult(now)}&${THEN_PARAM}=${encodeURIComponent(encodeResult(then))}${y}`;
}

export function wrappedUrl(now: IronRankResult, then: IronRankResult, year: number | null, origin: string, month: string | null = null): string {
  return origin + wrappedPath(now, then, year, month);
}

/** Both sides of a /wrapped link, or null when either side doesn't decode. */
export function decodeWrapped(
  params: URLSearchParams,
): { now: IronRankResult; then: IronRankResult; year: number | null; month: string | null } | null {
  const now = decodeResult(params);
  const raw = params.get(THEN_PARAM);
  if (!now || !raw) return null;
  let then: IronRankResult | null = null;
  try {
    then = decodeResult(new URLSearchParams(raw));
  } catch {
    then = null;
  }
  if (!then || then.input.sex !== now.input.sex) return null;
  const month = parseMonth(params.get(MONTH_PARAM))?.key ?? null;
  return { now, then, year: month ? null : parseYear(params.get(YEAR_PARAM)), month };
}

/* -------------------------------- Comparison -------------------------------- */

export interface LiftChange {
  id: LiftId;
  name: string;
  scored: boolean;
  /** Estimated 1RM, rounded, in the lifter's unit. */
  thenMax: number;
  nowMax: number;
  /** nowMax − thenMax: the difference of the shown numbers, so they always add up. */
  delta: number;
  /** Change as a share of the earlier max, e.g. 0.22 for +22%. */
  pctChange: number;
  /** Percentile against the comparison group (ranked lifts only). */
  thenPct: number | null;
  nowPct: number | null;
}

export type Direction = 'up' | 'flat' | 'down';

export interface ThenNow {
  then: IronRankResult;
  now: IronRankResult;
  unit: Unit;
  scoreDelta: number;
  direction: Direction;
  thenType: ArchetypeId | null;
  nowType: ArchetypeId | null;
  typeChanged: boolean;
  /** Lifts entered on both sides, in the order they were entered now. */
  lifts: LiftChange[];
  /** The largest gain by percentage (so a leg press can't win on raw kilos). */
  biggest: LiftChange | null;
  /** Clubs earned now that weren't earned then, most impressive first. */
  newClubs: string[];
  /** Bodyweight change in the lifter's unit, rounded to 0.1. */
  bwDelta: number;
}

/** A score move this small reads as "held steady", not as a gain or a loss. */
export const FLAT_BAND = 10;

const round = (n: number) => Math.round(n);

export function compareThenNow(thenRaw: IronRankResult, now: IronRankResult): ThenNow {
  // Rank both sides against the same comparison group, or the deltas lie.
  const then = repopulate(thenRaw, now.input.population);
  const unit = now.input.unit;
  const thenEntries = new Map(then.input.entries.map((e) => [e.id, e]));
  const thenPct = new Map(then.lifts.map((l) => [l.id, l.percentile]));
  const nowPct = new Map(now.lifts.map((l) => [l.id, l.percentile]));

  const lifts: LiftChange[] = [];
  for (const e of now.input.entries) {
    const t = thenEntries.get(e.id);
    if (!t || !LIFT_BY_ID[e.id]) continue;
    const thenMax = round(fromKg(oneRM(t.weightKg, t.reps), unit));
    const nowMax = round(fromKg(oneRM(e.weightKg, e.reps), unit));
    lifts.push({
      id: e.id,
      name: LIFT_BY_ID[e.id].name,
      scored: isScored(e.id),
      thenMax,
      nowMax,
      delta: nowMax - thenMax,
      pctChange: thenMax > 0 ? (nowMax - thenMax) / thenMax : 0,
      thenPct: thenPct.get(e.id) ?? null,
      nowPct: nowPct.get(e.id) ?? null,
    });
  }

  const gains = lifts.filter((l) => l.delta > 0);
  const pool = gains.some((l) => l.scored) ? gains.filter((l) => l.scored) : gains;
  const biggest = pool.length
    ? pool.reduce((best, l) => (l.pctChange > best.pctChange || (l.pctChange === best.pctChange && l.delta > best.delta) ? l : best))
    : null;

  const earnedThen = new Set(clubsFor(then.input).filter((c) => c.earned).map((c) => c.label));
  const newClubs = clubsFor(now.input)
    .filter((c) => c.earned && !earnedThen.has(c.label))
    .sort((a, b) => b.prestige - a.prestige)
    .map((c) => c.label);

  const scoreDelta = now.composite.strengthScore - then.composite.strengthScore;
  const thenType = then.archetype?.id ?? null;
  const nowType = now.archetype?.id ?? null;

  return {
    then,
    now,
    unit,
    scoreDelta,
    direction: scoreDelta >= FLAT_BAND ? 'up' : scoreDelta <= -FLAT_BAND ? 'down' : 'flat',
    thenType,
    nowType,
    typeChanged: thenType !== nowType,
    lifts,
    biggest,
    newClubs,
    bwDelta: Math.round((fromKg(now.input.bodyweightKg, unit) - fromKg(then.input.bodyweightKg, unit)) * 10) / 10,
  };
}

/* ----------------------------------- Copy ----------------------------------- */

const typeName = (id: ArchetypeId | null) => (id ? ARCHETYPES[id].name : null);

/** "+214", "−30", "±0". */
export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '±0';
}

/** The card and page headline: the transformation in a few words. */
export function headline(tn: ThenNow, s?: Season): string {
  const from = typeName(tn.thenType);
  const to = typeName(tn.nowType);
  if (from && to && tn.typeChanged) return `${from} to ${to}`;
  if (to && !tn.typeChanged) return `Still ${withArticle(to)}`;
  if (to) return `Became ${withArticle(to)}`;
  return tn.direction === 'up' ? `${signed(tn.scoreDelta)} ${s?.month ? 'this month' : 'this year'}` : tn.direction === 'down' ? (s?.month ? 'A rebuilding month' : 'A rebuilding year') : 'Held the line';
}

/** One line under the score change. Never mocks a down year. */
export function scoreSentence(tn: ThenNow): string {
  const a = tn.then.composite.strengthScore;
  const b = tn.now.composite.strengthScore;
  if (tn.direction === 'up') return `Strength Score ${a} to ${b}.`;
  if (tn.direction === 'down') return `Score ${a} to ${b}. Every lifter has a year like that.`;
  return `Held steady around ${b}. Holding strength is a skill.`;
}

/** The text that rides along with a shared Wrapped link. */
export function shareText(tn: ThenNow, s: Season): string {
  const lead = s.month ? `My Caliber ${s.title} report` : s.year ? `My Caliber Wrapped ${s.year}` : 'My Caliber then vs now';
  const delta = tn.direction === 'flat' ? '' : `, ${signed(tn.scoreDelta)}`;
  return `${lead}: ${headline(tn, s)}${delta}. ${s.thenQuestion}`;
}

/* ------------------------------ Building "then" ------------------------------ */

/** The earlier side, typed in: same lifter (sex, age, group, unit), older numbers. */
export function buildThen(now: IronRankResult, bodyweightKg: number, entries: LiftEntry[]): IronRankResult | null {
  const ranked = entries.filter((e) => isScored(e.id));
  if (ranked.length === 0) return null;
  return buildResult({ ...now.input, bodyweightKg, entries });
}

/**
 * Older cards on this device that can stand in for "then": same sex, age within
 * a year (so a friend's card on the same phone isn't offered), different lifts,
 * oldest first.
 */
export function thenCandidates<T extends { result: IronRankResult; t: number }>(history: T[]): T[] {
  const [latest, ...older] = history;
  if (!latest) return [];
  const key = inputKey(latest.result.input);
  return older
    .filter(
      (h) =>
        h.result.input.sex === latest.result.input.sex &&
        Math.abs(h.result.input.age - latest.result.input.age) <= 1 &&
        inputKey(h.result.input) !== key &&
        h.t < latest.t,
    )
    .sort((a, b) => a.t - b.t);
}
