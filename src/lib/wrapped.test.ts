import { describe, expect, it } from 'vitest';
import { buildResult, type ResolvedInput } from './result';
import { encodeResult } from './share';
import { parseRoute } from './router';
import {
  FLAT_BAND,
  buildThen,
  compareThenNow,
  decodeWrapped,
  headline,
  scoreSentence,
  season,
  seasonYear,
  shareText,
  signed,
  thenCandidates,
  wrappedPath,
} from './wrapped';
import { wrappedMeta } from '../../api/r';

const base: Omit<ResolvedInput, 'entries'> = { sex: 'male', age: 26, bodyweightKg: 80, population: 'gym', unit: 'lb' };
const THEN = buildResult({
  ...base,
  entries: [
    { id: 'bench_press', weightKg: 61, reps: 5 },
    { id: 'back_squat', weightKg: 84, reps: 5 },
    { id: 'deadlift', weightKg: 102, reps: 5 },
  ],
});
const NOW = buildResult({
  ...base,
  bodyweightKg: 82,
  entries: [
    { id: 'bench_press', weightKg: 84, reps: 5 },
    { id: 'back_squat', weightKg: 125, reps: 5 },
    { id: 'deadlift', weightKg: 152, reps: 5 },
  ],
});

describe('season', () => {
  it('December wraps its own year, January the year just gone, other months are Then vs Now', () => {
    expect(seasonYear(new Date(2026, 11, 8))).toBe(2026);
    expect(seasonYear(new Date(2027, 0, 20))).toBe(2026);
    expect(seasonYear(new Date(2027, 5, 1))).toBeNull();
    expect(season(2026).title).toBe('Wrapped 2026');
    expect(season(null).title).toBe('Then vs Now');
    expect(season(null).thenLabel).toBe('Then');
  });
});

describe('wrapped links', () => {
  it('round-trips both sides and the year through the URL', () => {
    const path = wrappedPath(NOW, THEN, 2026);
    expect(path.startsWith('/wrapped?')).toBe(true);
    const url = new URL('https://caliberlifts.app' + path);
    const d = decodeWrapped(url.searchParams)!;
    expect(d).not.toBeNull();
    expect(d.year).toBe(2026);
    expect(d.now.composite.strengthScore).toBe(NOW.composite.strengthScore);
    expect(d.then.composite.strengthScore).toBe(THEN.composite.strengthScore);
    expect(d.then.input.entries).toHaveLength(3);
  });

  it('routes to the Wrapped page, not the plain result, even though it carries a result', () => {
    const path = wrappedPath(NOW, THEN, 2026);
    const [p, q] = path.split('?');
    expect(parseRoute(p, '?' + q, null)).toEqual({ name: 'wrapped' });
    expect(parseRoute('/wrapped', '', null)).toEqual({ name: 'wrapped' });
  });

  it('rejects a missing or broken earlier side, a different lifter, and odd years', () => {
    const now = new URLSearchParams(encodeResult(NOW));
    expect(decodeWrapped(now)).toBeNull();
    now.set('then', 's=m&a=26');
    expect(decodeWrapped(now)).toBeNull();
    const female = buildResult({ ...THEN.input, sex: 'female' });
    now.set('then', encodeResult(female));
    expect(decodeWrapped(now)).toBeNull();
    now.set('then', encodeResult(THEN));
    now.set('y', '1999');
    expect(decodeWrapped(now)!.year).toBeNull();
  });
});

describe('compareThenNow', () => {
  const tn = compareThenNow(THEN, NOW);

  it('compares type, score and every shared lift', () => {
    expect(tn.thenType).toBe('prospect');
    expect(tn.nowType).toBe('powerbuilder');
    expect(tn.typeChanged).toBe(true);
    expect(tn.scoreDelta).toBe(NOW.composite.strengthScore - THEN.composite.strengthScore);
    expect(tn.direction).toBe('up');
    expect(tn.lifts.map((l) => l.id)).toEqual(['bench_press', 'back_squat', 'deadlift']);
    for (const l of tn.lifts) expect(l.delta).toBe(l.nowMax - l.thenMax);
    expect(tn.bwDelta).toBeCloseTo(4.4, 1);
  });

  it('picks the biggest jump by percentage, so heavy lifts do not win on raw weight', () => {
    const pcts = tn.lifts.map((l) => l.pctChange);
    expect(tn.biggest!.pctChange).toBe(Math.max(...pcts));
  });

  it('lists clubs earned since, most impressive first, and none that were already earned', () => {
    expect(tn.newClubs[0]).toBe('2× BW deadlift');
    expect(tn.newClubs).toContain('Bodyweight bench');
    const same = compareThenNow(NOW, NOW);
    expect(same.newClubs).toEqual([]);
    expect(same.direction).toBe('flat');
    expect(same.biggest).toBeNull();
  });

  it('ranks the earlier side in the same comparison group as now', () => {
    const general = buildResult({ ...THEN.input, population: 'general' });
    const a = compareThenNow(general, NOW);
    expect(a.then.input.population).toBe('gym');
    expect(a.scoreDelta).toBe(tn.scoreDelta);
  });

  it('only counts lifts entered on both sides', () => {
    const partial = buildThen(NOW, NOW.input.bodyweightKg, [{ id: 'bench_press', weightKg: 70, reps: 5 }])!;
    const c = compareThenNow(partial, NOW);
    expect(c.lifts.map((l) => l.id)).toEqual(['bench_press']);
    expect(c.thenType).toBeNull();
    expect(headline(c)).toBe('Became a Powerbuilder');
  });

  it('frames a flat or down year kindly', () => {
    const down = compareThenNow(NOW, THEN);
    expect(down.direction).toBe('down');
    expect(scoreSentence(down)).toMatch(/Every lifter has a year like that/);
    const nudge = buildResult({ ...NOW.input, entries: NOW.input.entries.map((e) => ({ ...e, weightKg: e.weightKg - 0.5 })) });
    const flat = compareThenNow(nudge, NOW);
    expect(Math.abs(flat.scoreDelta)).toBeLessThan(FLAT_BAND);
    expect(flat.direction).toBe('flat');
    expect(scoreSentence(flat)).toMatch(/Held steady/);
  });
});

describe('copy', () => {
  it('names the change, or the type you kept', () => {
    expect(headline(compareThenNow(THEN, NOW))).toBe('Prospect to Powerbuilder');
    expect(headline(compareThenNow(NOW, NOW))).toBe('Still a Powerbuilder');
  });

  it('signs numbers with a real minus', () => {
    expect(signed(12)).toBe('+12');
    expect(signed(-7)).toBe('−7');
    expect(signed(0)).toBe('±0');
  });

  it('share text has no arrows or em dashes and asks the question back', () => {
    const t = shareText(compareThenNow(THEN, NOW), season(2026));
    expect(t).toMatch(/^My Caliber Wrapped 2026: Prospect to Powerbuilder, \+\d+\. Where were you in January\?$/);
    expect(t).not.toMatch(/[→—]/);
  });
});

describe('buildThen', () => {
  it('keeps the lifter and needs at least one ranked lift', () => {
    expect(buildThen(NOW, 80, [])).toBeNull();
    const t = buildThen(NOW, 78, [{ id: 'deadlift', weightKg: 100, reps: 3 }])!;
    expect(t.input.sex).toBe('male');
    expect(t.input.age).toBe(26);
    expect(t.input.population).toBe('gym');
    expect(t.input.bodyweightKg).toBe(78);
  });
});

describe('thenCandidates', () => {
  it('offers older cards from the same lifter, oldest first', () => {
    const latest = { result: NOW, t: 3000, q: 'a' };
    const mid = { result: buildResult({ ...THEN.input, age: 25 }), t: 2000, q: 'b' };
    const oldest = { result: THEN, t: 1000, q: 'c' };
    const friend = { result: buildResult({ ...THEN.input, sex: 'female' }), t: 1500, q: 'd' };
    const older = { result: buildResult({ ...THEN.input, age: 40 }), t: 1200, q: 'e' };
    const dupe = { result: NOW, t: 500, q: 'f' };
    expect(thenCandidates([latest, mid, friend, older, oldest, dupe]).map((c) => c.q)).toEqual(['c', 'b']);
    expect(thenCandidates([])).toEqual([]);
    expect(thenCandidates([latest])).toEqual([]);
  });
});

describe('link preview', () => {
  it('titles a Wrapped link with the change and the year', () => {
    const url = new URL('https://caliberlifts.app' + wrappedPath(NOW, THEN, 2026));
    const m = wrappedMeta(url.searchParams)!;
    expect(m.title).toBe('Prospect to Powerbuilder | Caliber Wrapped 2026');
    expect(m.desc).toMatch(/^\+\d+ Strength Score this year/);
  });

  it('handles the same type, no year, and plain result links', () => {
    const url = new URL('https://caliberlifts.app' + wrappedPath(NOW, NOW, null));
    expect(wrappedMeta(url.searchParams)!.title).toBe('Still a Powerbuilder | Caliber then vs now');
    expect(wrappedMeta(new URLSearchParams(encodeResult(NOW)))).toBeNull();
  });
});
