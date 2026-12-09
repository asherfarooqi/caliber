/**
 * Strength DNA: how a lifter's strength is spread, not how much of it there is.
 * Five readings, each a percentile (0–100) against the same comparison group
 * as the card:
 *
 *   Lower body · Upper body · Pressing · Pulling · Balance
 *
 * Lower / upper / pressing / pulling are the weighted mean percentile of the
 * ranked lifts in that group (a reading is null when no ranked lift covers it,
 * and the UI says what to add). Balance is 100 minus the spread between the
 * strongest and weakest of those readings, so 100 means every part of you is
 * equally strong. Nothing here is guessed: it is a different cut of the same
 * per-lift percentiles the card already shows.
 */
import { LIFT_BY_ID, WEIGHT, isScored, type LiftId } from '../data/standards';
import type { IronRankResult } from './result';
import type { LiftResult } from './scoring';

export type Pattern = 'press' | 'pull' | 'legs';

/**
 * Movement pattern of each ranked lift. Chest, shoulders and triceps press;
 * back and biceps pull. Lateral raises neither press nor pull.
 */
export function patternOf(id: LiftId): Pattern | null {
  const m = LIFT_BY_ID[id];
  if (!m) return null;
  if (m.group === 'lower') return 'legs';
  if (id === 'lateral_raise') return null;
  if (m.bodyPart === 'Chest' || m.bodyPart === 'Shoulders') return 'press';
  if (m.bodyPart === 'Back') return 'pull';
  if (m.bodyPart === 'Arms') return /curl/.test(id) ? 'pull' : 'press';
  return null;
}

export type Axis = 'lower' | 'upper' | 'press' | 'pull';

export const AXIS_LABEL: Record<Axis | 'balance', string> = {
  lower: 'Lower body',
  upper: 'Upper body',
  press: 'Pressing',
  pull: 'Pulling',
  balance: 'Balance',
};

/** What to add when a reading is empty. */
export const AXIS_HINT: Record<Axis, string> = {
  lower: 'Add a squat or deadlift',
  upper: 'Add a bench, press or row',
  press: 'Add a bench or overhead press',
  pull: 'Add a row or pulldown',
};

export interface Dna {
  lower: number | null;
  upper: number | null;
  press: number | null;
  pull: number | null;
  /** 0–100; null with fewer than two readings. */
  balance: number | null;
  /** Upper minus lower, in percentile points (positive = upper-body dominant). */
  upperBias: number | null;
  /** Press minus pull. */
  pressBias: number | null;
  /** One line that names the trait, e.g. "Lower-body dominant". */
  trait: string;
}

function mean(lifts: LiftResult[]): number | null {
  let w = 0;
  let acc = 0;
  for (const l of lifts) {
    const lw = WEIGHT[l.id] ?? 0.5;
    w += lw;
    acc += lw * l.percentile;
  }
  return w > 0 ? acc / w : null;
}

/** A clear lean: this many percentile points between two halves. */
export const DOMINANT_GAP = 10;

export function strengthDna(result: IronRankResult): Dna {
  const ranked = result.lifts.filter((l) => isScored(l.id) && LIFT_BY_ID[l.id]);
  const lower = mean(ranked.filter((l) => LIFT_BY_ID[l.id].group === 'lower'));
  const upper = mean(ranked.filter((l) => LIFT_BY_ID[l.id].group === 'upper'));
  const press = mean(ranked.filter((l) => patternOf(l.id) === 'press'));
  const pull = mean(ranked.filter((l) => patternOf(l.id) === 'pull'));

  const readings = [lower, upper, press, pull].filter((v): v is number => v !== null);
  const balance = readings.length >= 2 ? Math.max(0, 100 - (Math.max(...readings) - Math.min(...readings))) : null;
  const upperBias = upper !== null && lower !== null ? upper - lower : null;
  const pressBias = press !== null && pull !== null ? press - pull : null;

  return { lower, upper, press, pull, balance, upperBias, pressBias, trait: traitLine(upperBias, pressBias, balance) };
}

function traitLine(upperBias: number | null, pressBias: number | null, balance: number | null): string {
  const parts: string[] = [];
  if (upperBias !== null && Math.abs(upperBias) >= DOMINANT_GAP) parts.push(upperBias > 0 ? 'Upper-body dominant' : 'Lower-body dominant');
  if (pressBias !== null && Math.abs(pressBias) >= DOMINANT_GAP) parts.push(pressBias > 0 ? 'a presser more than a puller' : 'a puller more than a presser');
  if (parts.length === 0) {
    if (balance === null) return 'Add more lifts to read your DNA';
    return balance >= 85 ? 'Evenly built, head to toe' : 'Fairly even, with no clear lean';
  }
  const line = parts.join(', ');
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** Rounded reading for display, or null. */
export const dnaValue = (v: number | null): number | null => (v === null ? null : Math.round(v));
