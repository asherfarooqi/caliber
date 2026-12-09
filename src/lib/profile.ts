/**
 * The strength profile: everything the saved cards say about one lifter over
 * time. Personal records, the score line, how the type evolved and the monthly
 * report all come from the same history list (device-only today, synced to an
 * account when signed in), so the profile grows as the lifter does.
 */
import { LIFT_BY_ID, isScored, type LiftId } from '../data/standards';
import type { ArchetypeId } from '../data/archetypes';
import type { IronRankResult } from './result';
import { oneRM } from './scoring';
import { rungFor, rungName } from './divisions';
import { fromKg, type Unit } from './units';
import { encodeResult } from './share';
import { THEN_PARAM } from './wrapped';

export interface Card {
  result: IronRankResult;
  t: number;
  q: string;
}

/**
 * Cards that belong to the same lifter as the newest one: same sex, and an age
 * that fits (birthdays happen, a friend's card on the same phone usually
 * doesn't). Newest first, like the input.
 */
export function ownCards<T extends Card>(history: T[]): T[] {
  const [latest, ...rest] = history;
  if (!latest) return [];
  const { sex, age } = latest.result.input;
  return [latest, ...rest.filter((h) => h.result.input.sex === sex && h.result.input.age <= age && age - h.result.input.age <= 3)];
}

/* ---------------------------------- Records --------------------------------- */

export interface PersonalRecord {
  id: LiftId;
  name: string;
  ranked: boolean;
  /** Best estimated max ever, in the newest card's unit, rounded. */
  best: number;
  unit: Unit;
  /** The set that made it. */
  weight: number;
  reps: number;
  /** When it was first hit. */
  t: number;
  /** Set on the newest card, beating every older one. */
  isNew: boolean;
  /** Gain over the previous best, when there was one. */
  gain: number | null;
}

/** Best estimated max per lift across every card, ranked lifts first. */
export function personalRecords(cards: Card[]): PersonalRecord[] {
  if (cards.length === 0) return [];
  const unit = cards[0].result.input.unit;
  const oldestFirst = [...cards].sort((a, b) => a.t - b.t);
  const best = new Map<LiftId, { kg: number; weightKg: number; reps: number; t: number; prevKg: number | null }>();
  for (const c of oldestFirst) {
    for (const e of c.result.input.entries) {
      if (!LIFT_BY_ID[e.id]) continue;
      const kg = oneRM(e.weightKg, e.reps);
      const cur = best.get(e.id);
      // Must beat the record by a real margin (0.5 kg) so a re-save isn't a "PR".
      if (!cur || kg > cur.kg + 0.5) best.set(e.id, { kg, weightKg: e.weightKg, reps: e.reps, t: c.t, prevKg: cur ? cur.kg : null });
    }
  }
  const newest = cards[0].t;
  const out: PersonalRecord[] = [];
  for (const [id, b] of best) {
    out.push({
      id,
      name: LIFT_BY_ID[id].name,
      ranked: isScored(id),
      best: Math.round(fromKg(b.kg, unit)),
      unit,
      weight: Math.round(fromKg(b.weightKg, unit) * 10) / 10,
      reps: b.reps,
      t: b.t,
      isNew: b.t === newest && b.prevKg !== null && cards.length > 1,
      gain: b.prevKg !== null ? Math.round(fromKg(b.kg, unit)) - Math.round(fromKg(b.prevKg, unit)) : null,
    });
  }
  return out.sort((a, b) => Number(b.ranked) - Number(a.ranked) || b.best - a.best);
}

/* ------------------------------- Progression -------------------------------- */

export interface Point {
  t: number;
  score: number;
  pct: number;
  type: ArchetypeId | null;
  rung: string;
}

/** One point per card, oldest first. */
export function progression(cards: Card[]): Point[] {
  return [...cards]
    .sort((a, b) => a.t - b.t)
    .map((c) => ({
      t: c.t,
      score: c.result.composite.strengthScore,
      pct: c.result.composite.overallPct,
      type: c.result.archetype?.id ?? null,
      rung: rungName(rungFor(c.result.composite.strengthScore)),
    }));
}

export interface TypeEra {
  type: ArchetypeId | null;
  from: number;
  /** Cards in a row with this type. */
  cards: number;
}

/** The type over time, consecutive repeats merged: how the identity evolved. */
export function typeEras(points: Point[]): TypeEra[] {
  const out: TypeEra[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && last.type === p.type) last.cards++;
    else out.push({ type: p.type, from: p.t, cards: 1 });
  }
  return out;
}

export function peakScore(points: Point[]): Point | null {
  return points.reduce<Point | null>((best, p) => (!best || p.score > best.score ? p : best), null);
}

/* ------------------------------ Monthly report ------------------------------ */

export const MONTH_PARAM = 'm';
const DAY = 86_400_000;
/** "Then" must be at least this much older than "now" for a monthly report. */
export const MIN_GAP_DAYS = 21;

export interface MonthlyPick {
  now: Card;
  then: Card;
  /** "2026-12": the month of the newest card. */
  month: string;
  days: number;
}

export function monthKey(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** "December 2026" from "2026-12", or null if malformed. */
export function monthLabel(key: string | null): string | null {
  const m = key?.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  if (y < 2024 || y > 2100 || mo < 1 || mo > 12) return null;
  return new Date(y, mo - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

/**
 * The monthly report pair: the newest card against the newest card from at
 * least three weeks before it (roughly a month of training). Null when there
 * isn't one yet.
 */
export function monthlyPick<T extends Card>(cards: T[]): MonthlyPick | null {
  const [now, ...older] = cards;
  if (!now) return null;
  const then = older.filter((c) => now.t - c.t >= MIN_GAP_DAYS * DAY).sort((a, b) => b.t - a.t)[0];
  if (!then) return null;
  return { now, then, month: monthKey(now.t), days: Math.round((now.t - then.t) / DAY) };
}

/** The shareable report link: the Wrapped story, framed as a month. */
export function monthlyPath(pick: MonthlyPick): string {
  return `/wrapped?${encodeResult(pick.now.result)}&${THEN_PARAM}=${encodeURIComponent(encodeResult(pick.then.result))}&${MONTH_PARAM}=${pick.month}`;
}
