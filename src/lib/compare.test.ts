import { describe, expect, it } from 'vitest';
import { buildResult, type ResolvedInput } from './result';
import { compareResults } from './compare';

const mk = (bench: number, squat?: number): ResolvedInput => ({
  sex: 'male',
  age: 28,
  bodyweightKg: 84,
  population: 'gym',
  unit: 'kg',
  entries: [
    { id: 'bench_press', weightKg: bench, reps: 5 },
    ...(squat ? [{ id: 'back_squat', weightKg: squat, reps: 5 }] : []),
  ],
});

describe('head-to-head', () => {
  it('higher Strength Score wins, from each side', () => {
    const strong = buildResult(mk(120, 160));
    const weak = buildResult(mk(80, 100));
    expect(compareResults(strong, weak).outcome).toBe('win');
    expect(compareResults(weak, strong).outcome).toBe('lose');
  });

  it('identical lifters tie', () => {
    expect(compareResults(buildResult(mk(100)), buildResult(mk(100))).outcome).toBe('tie');
  });

  it('only duels lifts both people entered', () => {
    const c = compareResults(buildResult(mk(100, 140)), buildResult(mk(110)));
    expect(c.lifts.map((l) => l.id)).toEqual(['bench_press']);
    expect(c.lifts[0].winner).toBe('them');
  });
});

describe('head-to-head fairness', () => {
  it('identical lifters tie even if one switched their comparison group', () => {
    const me = buildResult(mk(100, 140));
    const rival = buildResult({ ...mk(100, 140), population: 'general' }); // easier group, higher raw score
    expect(rival.composite.strengthScore).toBeGreaterThan(me.composite.strengthScore);
    expect(compareResults(me, rival).outcome).toBe('tie');
  });
});
