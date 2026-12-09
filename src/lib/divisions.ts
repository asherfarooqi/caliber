/**
 * Divisions: a finer ladder on top of the Strength Score (0–1000), so there is
 * always a next rung close enough to chase. Seven divisions, each split into
 * III, II and I (low to high) except the top one.
 *
 * The bands follow the percentile the score already is (score = percentile x 10):
 * Iron is the bottom 20%, Gold starts at the median, Diamond is the top 20%
 * and Titan the top 5%, so a division never claims more than the tiers do.
 *
 * "What it takes" is found the same way as the road to your next type: by
 * re-scoring the lifter with one lift a plate heavier at a time, never by a
 * rule of thumb.
 */
import { LIFT_BY_ID, isScored, type LiftId } from '../data/standards';
import { buildResult, type IronRankResult, type ResolvedInput } from './result';
import { fromKg, toKg, type Unit } from './units';

export type DivisionId = 'iron' | 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'titan';

export interface DivisionDef {
  id: DivisionId;
  name: string;
  /** Lowest Strength Score in the division. */
  min: number;
  /** Badge colour: a muted metal that reads on the black card. */
  color: string;
}

export const DIVISIONS: DivisionDef[] = [
  { id: 'iron', name: 'Iron', min: 0, color: '#8A8783' },
  { id: 'bronze', name: 'Bronze', min: 200, color: '#B07A4F' },
  { id: 'silver', name: 'Silver', min: 350, color: '#B9BCC0' },
  { id: 'gold', name: 'Gold', min: 500, color: '#C8A96A' },
  { id: 'platinum', name: 'Platinum', min: 650, color: '#9FC4C1' },
  { id: 'diamond', name: 'Diamond', min: 800, color: '#A9B8E8' },
  { id: 'titan', name: 'Titan', min: 950, color: '#E7D3A3' },
];

const ROMAN = ['III', 'II', 'I'] as const;

export interface Rung {
  division: DivisionDef;
  /** 'III' | 'II' | 'I', or null for Titan (one rung). */
  step: (typeof ROMAN)[number] | null;
  /** Lowest score on this rung. */
  min: number;
  /** Lowest score of the next rung, or null at the top. */
  next: number | null;
  /** Position in the full ladder, 0 = Iron III. */
  index: number;
}

/** Every rung from Iron III to Titan, lowest first. */
export const LADDER: Rung[] = (() => {
  const out: Omit<Rung, 'next' | 'index'>[] = [];
  DIVISIONS.forEach((d, i) => {
    const top = DIVISIONS[i + 1]?.min ?? null;
    if (top === null) {
      out.push({ division: d, step: null, min: d.min });
      return;
    }
    const width = (top - d.min) / 3;
    ROMAN.forEach((step, k) => out.push({ division: d, step, min: Math.round(d.min + k * width) }));
  });
  return out.map((r, i) => ({ ...r, next: out[i + 1]?.min ?? null, index: i }));
})();

export function rungFor(score: number): Rung {
  let found = LADDER[0];
  for (const r of LADDER) if (score >= r.min) found = r;
  return found;
}

/** "Gold II", "Titan". */
export function rungName(r: Rung): string {
  return r.step ? `${r.division.name} ${r.step}` : r.division.name;
}

/** Progress through the current rung, 0–1 (1 at the top of the ladder). */
export function rungProgress(score: number): number {
  const r = rungFor(score);
  if (r.next === null) return 1;
  return Math.min(1, Math.max(0, (score - r.min) / (r.next - r.min)));
}

/** The first rung of the next division up, or null in Titan. */
export function nextDivisionRung(r: Rung): Rung | null {
  return LADDER.find((x) => x.division.min > r.division.min) ?? null;
}

/* ------------------------------ What it takes ------------------------------ */

export interface LiftRoute {
  lift: LiftId;
  /** Weight added to the entered set, in the lifter's unit. */
  delta: number;
  newWeight: number;
  reps: number;
  unit: Unit;
  /** The score that set would give. */
  score: number;
}

export interface Requirement {
  target: Rung;
  /** Points of Strength Score still needed. */
  points: number;
  /** Cheapest single-lift routes, smallest relative jump first. */
  routes: LiftRoute[];
  /** Smallest even % on every ranked lift that gets there, or null past +60%. */
  everyLift: number | null;
}

const plate = (unit: Unit) => (unit === 'kg' ? 2.5 : 5);
const MAX_STEPS = 60;

function withWeight(input: ResolvedInput, id: LiftId, weightKg: number): ResolvedInput {
  return { ...input, entries: input.entries.map((e) => (e.id === id ? { ...e, weightKg } : e)) };
}

/** Exactly what it takes to reach `target`: re-scored, per lift and across the board. */
export function requirementFor(result: IronRankResult, target: Rung, maxRoutes = 3): Requirement {
  const { input } = result;
  const score = result.composite.strengthScore;
  const inc = plate(input.unit);
  const routes: LiftRoute[] = [];

  for (const e of input.entries) {
    if (!isScored(e.id)) continue;
    const base = fromKg(e.weightKg, input.unit);
    const start = Math.ceil((base + 0.001) / inc) * inc;
    for (let k = 0; k < MAX_STEPS; k++) {
      const w = start + k * inc;
      const s = buildResult(withWeight(input, e.id, toKg(w, input.unit))).composite.strengthScore;
      if (s >= target.min) {
        routes.push({ lift: e.id, delta: Math.round((w - base) * 10) / 10, newWeight: w, reps: e.reps, unit: input.unit, score: s });
        break;
      }
    }
  }
  // Rank by how big the jump is for that lift, so a leg press doesn't win on raw kilos.
  const rel = (r: LiftRoute) => r.delta / Math.max(1, r.newWeight - r.delta);
  routes.sort((a, b) => rel(a) - rel(b));

  let everyLift: number | null = null;
  for (let pct = 1; pct <= 60; pct += 1) {
    const f = 1 + pct / 100;
    const s = buildResult({
      ...input,
      entries: input.entries.map((e) => (isScored(e.id) ? { ...e, weightKg: e.weightKg * f } : e)),
    }).composite.strengthScore;
    if (s >= target.min) {
      everyLift = pct;
      break;
    }
  }

  return { target, points: Math.max(0, target.min - score), routes: routes.slice(0, maxRoutes), everyLift };
}

/** Next rung and next division requirements (the second is null when they coincide or in Titan). */
export function divisionRoad(result: IronRankResult): { rung: Rung; nextRung: Requirement | null; nextDivision: Requirement | null } {
  const rung = rungFor(result.composite.strengthScore);
  const up = rung.next !== null ? LADDER[rung.index + 1] : null;
  const nd = nextDivisionRung(rung);
  return {
    rung,
    nextRung: up ? requirementFor(result, up) : null,
    nextDivision: nd && up && nd.index !== up.index ? requirementFor(result, nd, 2) : null,
  };
}

/** "Add 7.5 kg to your bench press (5 reps at 107.5 kg)". */
export function routeSentence(r: LiftRoute): string {
  const lift = LIFT_BY_ID[r.lift].name.toLowerCase();
  const fmt = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} ${r.unit}`;
  const set = r.reps > 1 ? `${r.reps} reps at ${fmt(r.newWeight)}` : `a single at ${fmt(r.newWeight)}`;
  return `Add ${fmt(r.delta)} to your ${lift} (${set})`;
}
