/**
 * Road to your next type: the smallest single-lift change that would make the
 * classifier call you something else, found by actually re-running it. Nothing
 * here is a rule of thumb; every step is a real re-score at the same reps.
 */
import { ARCHETYPES, type ArchetypeId } from '../data/archetypes';
import { LIFT_BY_ID, isCompound, isScored, type LiftId } from '../data/standards';
import { buildResult, type IronRankResult, type ResolvedInput } from './result';
import { fromKg, toKg, type Unit } from './units';

export interface RoadStep {
  target: ArchetypeId;
  lift: LiftId;
  /** Extra weight on the entered set, in the user's unit (a clean plate step). */
  delta: number;
  unit: Unit;
  reps: number;
  /** The weight that set would need, in the user's unit. */
  newWeight: number;
}

export interface EveryLiftStep {
  target: ArchetypeId;
  /** Percent added to every compound lift. */
  percent: number;
}

export interface RegionStep {
  target: ArchetypeId;
  region: 'upper' | 'lower';
  /** Percent added to every ranked compound lift in that half of the body. */
  percent: number;
  /** The lifts that move, for the sentence. */
  lifts: LiftId[];
}

/** Plate-friendly increments: 2.5 kg or 5 lb. */
const step = (unit: Unit) => (unit === 'kg' ? 2.5 : 5);
const MAX_STEPS = 48; // up to +120 kg / +240 lb on one lift

function withWeight(input: ResolvedInput, id: LiftId, weightKg: number): ResolvedInput {
  return { ...input, entries: input.entries.map((e) => (e.id === id ? { ...e, weightKg } : e)) };
}

/**
 * For each ranked compound lift, add weight one plate step at a time until the
 * type changes. Keeps the cheapest route to each new type, nearest first.
 */
export function roadToTypes(result: IronRankResult, max = 3): RoadStep[] {
  const current = result.archetype?.id;
  if (!current) return [];
  const { input } = result;
  const inc = step(input.unit);
  const best = new Map<ArchetypeId, RoadStep>();

  for (const e of input.entries) {
    if (!isScored(e.id) || !isCompound(e.id)) continue;
    const base = fromKg(e.weightKg, input.unit);
    // Start from the next clean number so the target reads like a real set.
    const start = Math.ceil((base + 0.001) / inc) * inc;
    for (let k = 0; k < MAX_STEPS; k++) {
      const w = start + k * inc;
      const r = buildResult(withWeight(input, e.id, toKg(w, input.unit)));
      const id = r.archetype?.id;
      if (id && id !== current) {
        const delta = Math.round((w - base) * 10) / 10;
        const prev = best.get(id);
        if (!prev || delta < prev.delta) {
          best.set(id, { target: id, lift: e.id, delta, unit: input.unit, reps: e.reps, newWeight: w });
        }
        break;
      }
    }
  }
  return [...best.values()].sort((a, b) => a.delta - b.delta).slice(0, max);
}

/**
 * The all-round route: the smallest even percentage on every compound lift
 * that lands a different type (usually the way to Powerbuilder or Different
 * Breed). Null if nothing changes within +60%.
 */
export function everyLiftRoad(result: IronRankResult): EveryLiftStep | null {
  const current = result.archetype?.id;
  if (!current) return null;
  const { input } = result;
  for (let pct = 2.5; pct <= 60; pct += 2.5) {
    const f = 1 + pct / 100;
    const r = buildResult({
      ...input,
      entries: input.entries.map((e) => (isCompound(e.id) ? { ...e, weightKg: e.weightKg * f } : e)),
    });
    const id = r.archetype?.id;
    if (id && id !== current) return { target: id, percent: pct };
  }
  return null;
}

/**
 * Half-body routes: for a lopsided lifter no single lift flips the type (a Mule
 * needs bench AND press). Scale every ranked compound in one half by the
 * smallest even percentage that lands a different type.
 */
export function regionRoads(result: IronRankResult): RegionStep[] {
  const current = result.archetype?.id;
  if (!current) return [];
  const { input } = result;
  const out: RegionStep[] = [];
  for (const region of ['upper', 'lower'] as const) {
    const moving = input.entries
      .filter((e) => isScored(e.id) && isCompound(e.id) && LIFT_BY_ID[e.id].group === region)
      .map((e) => e.id);
    if (moving.length === 0) continue;
    for (let pct = 2.5; pct <= 60; pct += 2.5) {
      const f = 1 + pct / 100;
      const r = buildResult({
        ...input,
        entries: input.entries.map((e) => (moving.includes(e.id) ? { ...e, weightKg: e.weightKg * f } : e)),
      });
      const id = r.archetype?.id;
      if (id && id !== current) {
        out.push({ target: id, region, percent: pct, lifts: moving });
        break;
      }
    }
  }
  return out.sort((a, b) => a.percent - b.percent);
}

/** "your bench press and overhead press" */
export function liftList(ids: LiftId[]): string {
  const names = ids.map((id) => LIFT_BY_ID[id].name.toLowerCase());
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** "Add 12.5 kg to your back squat (5 reps at 142.5 kg)". */
export function roadSentence(s: RoadStep): string {
  const lift = LIFT_BY_ID[s.lift].name.toLowerCase();
  const fmt = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} ${s.unit}`;
  const set = s.reps > 1 ? `${s.reps} reps at ${fmt(s.newWeight)}` : `a single at ${fmt(s.newWeight)}`;
  return `Add ${fmt(s.delta)} to your ${lift} (${set})`;
}

export function targetName(id: ArchetypeId): string {
  return ARCHETYPES[id].name;
}
