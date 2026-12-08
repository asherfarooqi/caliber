import { describe, expect, it } from 'vitest';
import { ARCHETYPES, ARCHETYPE_SHOWCASE, withArticle } from './archetypes';
import { LIFTS, PCT_EDGES, TIERS, TIER_VERDICT, STANDARDS_FEMALE, STANDARDS_MALE } from './standards';
import { ARCH_NAME } from '../../api/r';
import { buildResult } from '../lib/result';
import { rankUpSentence } from '../lib/result';

describe('copy stays consistent with the math', () => {
  it('tier verdicts quote the real "top X%" of each tier band', () => {
    TIERS.forEach((tier, i) => {
      const m = TIER_VERDICT[tier].match(/Top (\d+(?:\.\d+)?)%/);
      if (!m) return; // Untrained/Novice/Intermediate make no numeric claim
      expect(Number(m[1])).toBeCloseTo(100 - PCT_EDGES[i], 5);
    });
  });

  it('link-preview names (api/r) match the archetype table', () => {
    expect(ARCH_NAME).toEqual(Object.fromEntries(Object.values(ARCHETYPES).map((a) => [a.id, a.name])));
  });

  it('the landing showcase lists every type exactly once', () => {
    expect([...ARCHETYPE_SHOWCASE].sort()).toEqual(Object.keys(ARCHETYPES).sort());
  });

  it('articles read naturally', () => {
    expect(withArticle('Powerbuilder')).toBe('a Powerbuilder');
    expect(withArticle('The Mule')).toBe('the Mule');
    expect(withArticle('The Mule', true)).toBe('The Mule');
    expect(withArticle('Powerbuilder', true)).toBe('A Powerbuilder');
  });
});

describe('standards data integrity', () => {
  it('every scored lift has strictly increasing thresholds for both sexes', () => {
    for (const l of LIFTS.filter((x) => x.scored)) {
      for (const T of [STANDARDS_MALE[l.id], STANDARDS_FEMALE[l.id]]) {
        for (let i = 1; i < T.length; i++) expect(T[i], `${l.id}[${i}]`).toBeGreaterThan(T[i - 1]);
      }
    }
  });

  it('every scored lift has its own female standard (never the male fallback)', () => {
    for (const l of LIFTS.filter((x) => x.scored)) {
      expect(STANDARDS_FEMALE[l.id], l.id).not.toEqual(STANDARDS_MALE[l.id]);
    }
  });
});

describe('rank-up sentence', () => {
  it('names a positive load, the lift and the next tier', () => {
    const r = buildResult({
      sex: 'male', age: 28, bodyweightKg: 84, population: 'gym', unit: 'kg',
      entries: [{ id: 'bench_press', weightKg: 100, reps: 5 }],
    });
    expect(rankUpSentence(r)).toMatch(/^Add \d+ kg to your bench press for the same 5 reps and it reaches \w+/);
  });
});

describe('link-preview images', () => {
  it('every lifter type has a generated og image (run scripts/gen-og.mjs after renaming)', () => {
    const files = Object.keys(import.meta.glob('../../public/og/*.jpg')).map((f) => f.split('/').pop());
    for (const id of [...Object.keys(ARCHETYPES), 'default']) {
      expect(files, id).toContain(`${id}.jpg`);
    }
  });
});

describe('top-% wording is bounded', async () => {
  const { topPercent } = await import('../lib/result');
  it('never says "top 100%" or "top 0%"', () => {
    expect(topPercent(0)).toBe('top 99%');
    expect(topPercent(99.95)).toBe('top 0.1%');
  });
});

describe('landing preview samples are honest', async () => {
  const { SAMPLES } = await import('../components/LandingCard');
  const { classify } = await import('../lib/classify');
  const ID: Record<string, string> = {
    'Bench Press': 'bench_press', 'Back Squat': 'back_squat', Deadlift: 'deadlift', 'Overhead Press': 'overhead_press',
  };
  it.each(Object.entries(SAMPLES))('%s sample really classifies as that type', (id, s) => {
    const lifts = s.lifts.map(([n, p]) => ({ id: ID[n], percentile: p, oneRMkg: 0, ratio: 0, adjustedRatio: 0, tier: 'Intermediate' as const }));
    const overall = lifts.reduce((t, l) => t + l.percentile, 0) / lifts.length;
    expect(classify(lifts, overall)?.id).toBe(id);
  });
});
