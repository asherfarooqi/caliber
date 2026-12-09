/**
 * Strength simulator: the same lifter with hypothetical numbers, scored by the
 * real engine. Weights and bodyweight are in the lifter's unit (what the
 * steppers show); reps stay as entered so a what-if reads like a real set.
 * Nothing is saved: a simulated card never enters history or a share link.
 */
import type { LiftId } from '../data/standards';
import { buildResult, type IronRankResult } from './result';
import { fromKg, toKg, type Unit } from './units';

export interface SimDraft {
  /** Weight per entered lift, in the lifter's unit. */
  weights: Record<LiftId, number>;
  bodyweight: number;
}

export const plateStep = (unit: Unit): number => (unit === 'kg' ? 2.5 : 5);

const tidy = (n: number) => Math.round(n * 10) / 10;

/** The draft that reproduces the real card. */
export function draftFrom(result: IronRankResult): SimDraft {
  const { input } = result;
  const weights: Record<LiftId, number> = {};
  for (const e of input.entries) weights[e.id] = tidy(fromKg(e.weightKg, input.unit));
  return { weights, bodyweight: tidy(fromKg(input.bodyweightKg, input.unit)) };
}

/** Score the draft. Lifts set to 0 or less fall back to a token weight so the card still builds. */
export function simulate(base: IronRankResult, draft: SimDraft): IronRankResult {
  const { input } = base;
  const bw = draft.bodyweight > 0 ? draft.bodyweight : fromKg(input.bodyweightKg, input.unit);
  return buildResult({
    ...input,
    bodyweightKg: toKg(bw, input.unit),
    entries: input.entries.map((e) => {
      const w = draft.weights[e.id];
      return Number.isFinite(w) && w > 0 ? { ...e, weightKg: toKg(w, input.unit) } : e;
    }),
  });
}

/** Every lift scaled by a percentage, rounded to plates. */
export function scaleDraft(base: IronRankResult, pct: number): SimDraft {
  const d = draftFrom(base);
  const inc = plateStep(base.input.unit);
  const weights: Record<LiftId, number> = {};
  for (const [id, w] of Object.entries(d.weights)) weights[id] = Math.max(inc, Math.round((w * (1 + pct / 100)) / inc) * inc);
  return { ...d, weights };
}

export function isChanged(base: IronRankResult, draft: SimDraft): boolean {
  const d = draftFrom(base);
  if (Math.abs(d.bodyweight - draft.bodyweight) > 0.05) return true;
  return Object.keys(d.weights).some((id) => Math.abs(d.weights[id] - (draft.weights[id] ?? 0)) > 0.05);
}
