import { describe, expect, it } from 'vitest';
import { mergeGoal, mergeHistory, mergeState } from './sync-merge';
import type { Goal } from './goal';

const id = (q: string) => q;
const goal = (t: number): Goal => ({ target: 'powerbuilder', lift: 'back_squat', newWeight: 150, reps: 5, unit: 'kg', fromType: null, fromScore: 60, t });

describe('mergeHistory', () => {
  it('unions both sides newest first', () => {
    const out = mergeHistory([{ q: 'a', t: 1 }, { q: 'c', t: 3 }], [{ q: 'b', t: 2 }], 0, id, 20);
    expect(out.map((e) => e.q)).toEqual(['c', 'b', 'a']);
  });
  it('keeps one card per key, the newest', () => {
    const key = (q: string) => q.split('#')[0];
    const out = mergeHistory([{ q: 'x#1', t: 1 }], [{ q: 'x#2', t: 5 }], 0, key, 20);
    expect(out).toEqual([{ q: 'x#2', t: 5 }]);
  });
  it('drops cards saved before a clear', () => {
    const out = mergeHistory([{ q: 'a', t: 1 }], [{ q: 'b', t: 9 }], 5, id, 20);
    expect(out.map((e) => e.q)).toEqual(['b']);
  });
  it('caps the list', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ q: `q${i}`, t: i }));
    expect(mergeHistory(many, [], 0, id, 20)).toHaveLength(20);
  });
  it('ignores malformed entries', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(mergeHistory([null as any, { q: 1, t: 2 } as any], [], 0, id, 20)).toEqual([]);
  });
});

describe('mergeGoal', () => {
  it('newest wins, including a clear', () => {
    expect(mergeGoal(goal(1), { cleared: true, t: 2 })).toEqual({ cleared: true, t: 2 });
    expect(mergeGoal({ cleared: true, t: 2 }, goal(3))).toEqual(goal(3));
    expect(mergeGoal(null, goal(1))).toEqual(goal(1));
    expect(mergeGoal(null, null)).toBeNull();
  });
});

describe('mergeState', () => {
  it('takes the later clear from either side', () => {
    const s = mergeState(
      { history: [{ q: 'a', t: 4 }], clearedAt: 0, goal: null },
      { history: [{ q: 'b', t: 8 }], clearedAt: 6, goal: goal(1) },
      id,
      20,
    );
    expect(s).toEqual({ history: [{ q: 'b', t: 8 }], clearedAt: 6, goal: goal(1) });
  });
});
