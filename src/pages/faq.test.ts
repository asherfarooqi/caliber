import { describe, it, expect } from 'vitest';
import { FAQ_ITEMS, faqJsonLd } from './Faq';
import { LIFTS, PCT_EDGES, POP_MULT } from '../data/standards';
import { MAX_REPS } from '../state/quizReducer';
import { ageCoeff } from '../lib/scoring';
import { buildResult } from '../lib/result';

const text = (id: string) => FAQ_ITEMS.find((f) => f.id === id)!.text;

describe('FAQ stays true to the scoring', () => {
  it('has unique ids and valid FAQPage JSON-LD', () => {
    const ids = FAQ_ITEMS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    const ld = JSON.parse(faqJsonLd());
    expect(ld['@type']).toBe('FAQPage');
    expect(ld.mainEntity).toHaveLength(FAQ_ITEMS.length);
  });

  it('quotes the real tier edges, comparison groups, rep cap and lift count', () => {
    const t = text('standards');
    expect(t).toContain(`${PCT_EDGES[1]}th`);
    expect(t).toContain(`${PCT_EDGES[2]}th`);
    expect(t).toContain(`${PCT_EDGES[3]}th`);
    expect(t).toContain(`${PCT_EDGES[4]}th`);
    expect(t).toContain(`${PCT_EDGES[5]}th`);
    expect(text('compared-with')).toContain(`${Math.round((POP_MULT.serious - 1) * 100)}%`);
    expect(text('estimated-max')).toContain(`capped at ${MAX_REPS}`);
    expect(LIFTS.length).toBeGreaterThan(60);
    expect(text('machines')).toContain('over 60 lifts');
  });

  it('quotes the real age adjustment', () => {
    const boost = (a: number) => `${Math.round((1 / ageCoeff(a) - 1) * 100)}%`;
    const t = text('age-bodyweight');
    expect(t).toContain(`16-year-old gets about ${boost(16)}`);
    expect(t).toContain(`45-year-old about ${boost(45)}`);
    expect(t).toContain(`70-year-old about ${boost(70)}`);
  });

  it('the deadlift-vs-bench example matches the engine', () => {
    const r = buildResult({
      sex: 'male', age: 26, bodyweightKg: 80, population: 'gym', unit: 'kg',
      entries: [
        { id: 'bench_press', weightKg: 100, reps: 1 },
        { id: 'back_squat', weightKg: 140, reps: 1 },
        { id: 'deadlift', weightKg: 180, reps: 1 },
      ],
    });
    const p = r.lifts.map((l) => Math.round(l.percentile));
    expect(text('deadlift-higher')).toContain(`${p[0]}nd, ${p[1]}th and ${p[2]}th`);
    expect(r.archetype!.id).toBe('powerbuilder');
  });
});
