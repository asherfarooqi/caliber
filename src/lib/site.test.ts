import { beforeEach, describe, expect, it } from 'vitest';
import { installStorage } from '../test/storage';
import { buildResult, type ResolvedInput } from './result';
import { cardStamps, clubsFor, earnedClubs, nextClubs, plateLoad } from './clubs';
import { everyLiftRoad, liftList, regionRoads, roadSentence, roadToTypes } from './road';
import { clearHistory, hasHistory, latestSummary, read, write } from './history';
import { historyResults, saveHistory } from './history-results';
import { parseRoute, tabOf, STANDARDS_TOOLS } from './router';
import { clearGoal, readGoal, retestIcs, saveGoal } from './goal';
import { lbToKg } from './units';
import { ARCHETYPES, typeFromSlug, typeSlug, type ArchetypeId } from '../data/archetypes';

const base: ResolvedInput = {
  sex: 'male',
  age: 28,
  bodyweightKg: 84,
  population: 'gym',
  unit: 'kg',
  entries: [
    { id: 'bench_press', weightKg: 100, reps: 5 },
    { id: 'back_squat', weightKg: 140, reps: 5 },
    { id: 'deadlift', weightKg: 180, reps: 5 },
  ],
};

const lb = (n: number) => lbToKg(n);

/* ---------------------------------- Clubs ---------------------------------- */

describe('clubs', () => {
  it('plate loads match the gym convention (45 lb bar + 45s, 20 kg bar + 20s)', () => {
    expect([1, 2, 3, 4, 5].map((n) => plateLoad(n, 'lb'))).toEqual([135, 225, 315, 405, 495]);
    expect([1, 2, 3, 4, 5].map((n) => plateLoad(n, 'kg'))).toEqual([60, 100, 140, 180, 220]);
  });

  it('counts plates from the weight on the bar, not the estimated max', () => {
    // 315 × 5 is a 3-plate squat even though the e1RM is ~367 lb.
    const input: ResolvedInput = { ...base, unit: 'lb', entries: [{ id: 'back_squat', weightKg: lb(315), reps: 5 }] };
    const ids = clubsFor(input).map((c) => [c.label, c.earned] as const);
    expect(ids).toContainEqual(['3-plate squat', true]);
    expect(ids).toContainEqual(['4-plate squat', false]);
    expect(ids.find(([l]) => l === '4-plate squat')).toBeTruthy();
    // One under the line is not a plate.
    const under: ResolvedInput = { ...input, entries: [{ id: 'back_squat', weightKg: lb(310), reps: 5 }] };
    expect(clubsFor(under).some((c) => c.label === '3-plate squat' && c.earned)).toBe(false);
  });

  it('1,000 lb club uses the estimated S+B+D total and is exact at the line', () => {
    const at = (s: number, b: number, d: number): ResolvedInput => ({
      ...base,
      unit: 'lb',
      entries: [
        { id: 'back_squat', weightKg: lb(s), reps: 1 },
        { id: 'bench_press', weightKg: lb(b), reps: 1 },
        { id: 'deadlift', weightKg: lb(d), reps: 1 },
      ],
    });
    const club = (i: ResolvedInput) => clubsFor(i).find((c) => c.id === '1000')!;
    expect(club(at(350, 250, 400)).earned).toBe(true);
    const short = club(at(340, 250, 400));
    expect(short.earned).toBe(false);
    expect(short.detail).toBe('10 lb to go');
    expect(short.progress).toBeCloseTo(0.99, 2);
  });

  it('no 1,000 lb club without all three of squat, bench and deadlift', () => {
    const input = { ...base, entries: base.entries.slice(0, 2) };
    expect(clubsFor(input).some((c) => c.id === '1000')).toBe(false);
  });

  it('bodyweight multiples use the estimated max over bodyweight', () => {
    // 84 kg lifter, bench 100 × 5 → e1RM ~116.7 kg = 1.39× BW.
    const earned = earnedClubs(base).map((c) => c.label);
    expect(earned).toContain('Bodyweight bench');
    expect(earned).not.toContain('1.5× BW bench');
    const next = clubsFor(base).find((c) => c.label === '1.5× BW bench')!;
    expect(next.earned).toBe(false);
    expect(next.detail).toMatch(/^\d+(\.5)? kg more on your max$/);
  });

  it('card stamps are earned only, most impressive first, capped', () => {
    const strong: ResolvedInput = {
      ...base,
      entries: [
        { id: 'bench_press', weightKg: 130, reps: 1 },
        { id: 'back_squat', weightKg: 180, reps: 1 },
        { id: 'deadlift', weightKg: 220, reps: 1 },
      ],
    };
    const stamps = cardStamps(strong);
    expect(stamps.length).toBeLessThanOrEqual(3);
    expect(stamps[0]).toBe('1,000 lb club');
    for (const s of stamps) expect(earnedClubs(strong).map((c) => c.label)).toContain(s);
  });

  it('next clubs are unearned, at least halfway, nearest first', () => {
    const next = nextClubs(base, 5);
    expect(next.length).toBeGreaterThan(0);
    for (const c of next) {
      expect(c.earned).toBe(false);
      expect(c.progress).toBeGreaterThanOrEqual(0.5);
    }
    for (let i = 1; i < next.length; i++) expect(next[i - 1].progress).toBeGreaterThanOrEqual(next[i].progress);
  });
});

/* ------------------------------ Road to next type ------------------------------ */

describe('road to your next type', () => {
  const mule: ResolvedInput = {
    ...base,
    entries: [
      { id: 'bench_press', weightKg: 80, reps: 5 },
      { id: 'overhead_press', weightKg: 50, reps: 5 },
      { id: 'back_squat', weightKg: 170, reps: 5 },
      { id: 'deadlift', weightKg: 220, reps: 5 },
    ],
  };

  it('every step is a real re-score that lands the promised type', () => {
    for (const input of [base, mule, { ...mule, unit: 'lb' as const }]) {
      const r = buildResult(input);
      const steps = roadToTypes(r);
      for (const s of steps) {
        expect(s.target).not.toBe(r.archetype?.id);
        const moved = buildResult({
          ...input,
          entries: input.entries.map((e) =>
            e.id === s.lift ? { ...e, weightKg: s.unit === 'kg' ? s.newWeight : lbToKg(s.newWeight) } : e,
          ),
        });
        expect(moved.archetype?.id).toBe(s.target);
      }
    }
  });

  it('a lopsided lifter gets a half-body route when no single lift is enough', () => {
    const r = buildResult(mule);
    expect(r.archetype?.id).toBe('the_mule');
    expect(roadToTypes(r)).toEqual([]);
    const routes = regionRoads(r);
    const upper = routes.find((x) => x.region === 'upper')!;
    expect(upper.lifts).toEqual(['bench_press', 'overhead_press']);
    const f = 1 + upper.percent / 100;
    const moved = buildResult({
      ...mule,
      entries: mule.entries.map((e) => (upper.lifts.includes(e.id) ? { ...e, weightKg: e.weightKg * f } : e)),
    });
    expect(moved.archetype?.id).toBe(upper.target);
    expect(liftList(upper.lifts)).toBe('bench press and overhead press');
  });

  it('steps are clean plate increments, cheapest first, one per target', () => {
    const r = buildResult(base);
    const steps = roadToTypes(r, 5);
    expect(steps.length).toBeGreaterThan(0);
    for (const s of steps) expect((s.newWeight * 10) % 25).toBe(0); // 2.5 kg grid
    for (let i = 1; i < steps.length; i++) expect(steps[i].delta).toBeGreaterThanOrEqual(steps[i - 1].delta);
    expect(new Set(steps.map((s) => s.target)).size).toBe(steps.length);
  });

  it('pounds users get 5 lb steps', () => {
    const r = buildResult({ ...base, unit: 'lb' });
    const steps = roadToTypes(r);
    expect(steps.length).toBeGreaterThan(0);
    for (const s of steps) expect(s.newWeight % 5).toBe(0);
  });

  it('the all-round route also re-scores honestly', () => {
    const r = buildResult(mule);
    const all = everyLiftRoad(r);
    if (all) {
      const f = 1 + all.percent / 100;
      const moved = buildResult({ ...mule, entries: mule.entries.map((e) => ({ ...e, weightKg: e.weightKg * f })) });
      expect(moved.archetype?.id).toBe(all.target);
    }
  });

  it('no type yet means no road (the teaser asks for more lifts instead)', () => {
    const r = buildResult({ ...base, entries: [{ id: 'bench_press', weightKg: 100, reps: 5 }] });
    expect(r.archetype).toBeNull();
    expect(roadToTypes(r)).toEqual([]);
  });

  it('reads as a plain sentence', () => {
    expect(
      roadSentence({ target: 'powerbuilder', lift: 'back_squat', delta: 12.5, unit: 'kg', reps: 5, newWeight: 152.5 }),
    ).toBe('Add 12.5 kg to your back squat (5 reps at 152.5 kg)');
    expect(roadSentence({ target: 'powerbuilder', lift: 'deadlift', delta: 10, unit: 'lb', reps: 1, newWeight: 500 })).toBe(
      'Add 10 lb to your deadlift (a single at 500 lb)',
    );
  });
});

/* --------------------------------- History --------------------------------- */

describe('history (My card)', () => {
  beforeEach(() => installStorage());

  it('saves newest first and decodes back to the same card', () => {
    const a = buildResult(base);
    const b = buildResult({ ...base, entries: [...base.entries, { id: 'overhead_press', weightKg: 60, reps: 5 }] });
    saveHistory(a, 1000);
    saveHistory(b, 2000);
    const list = historyResults();
    expect(list.map((e) => e.t)).toEqual([2000, 1000]);
    expect(list[0].result.composite).toEqual(b.composite);
    expect(hasHistory()).toBe(true);
  });

  it('re-saving the same lifts moves it to the top instead of duplicating', () => {
    const a = buildResult(base);
    const b = buildResult({ ...base, age: 30 });
    saveHistory(a, 1);
    saveHistory(b, 2);
    saveHistory(buildResult({ ...base, population: 'general' }), 3); // a population switch is the same card
    expect(read().map((e) => e.t)).toEqual([3, 2]);
  });

  it('keeps at most 20 entries', () => {
    for (let i = 0; i < 25; i++) saveHistory(buildResult({ ...base, age: 20 + i }), i);
    expect(read()).toHaveLength(20);
    expect(read()[0].t).toBe(24);
  });

  it('the home summary reads type, percentile and score without the engine', () => {
    const r = buildResult(base);
    saveHistory(r, 5);
    const s = latestSummary()!;
    expect(s.archetype).toBe(r.archetype?.id);
    expect(s.score).toBe(r.composite.strengthScore);
    expect(s.pct).toBeCloseTo(r.composite.overallPct, 0);
  });

  it('survives junk in storage and clears', () => {
    window.localStorage.setItem('caliber_history_v1', '{not json');
    expect(read()).toEqual([]);
    write([{ q: 'x', t: 1 }, { nope: true } as never]);
    expect(read()).toHaveLength(1);
    expect(historyResults()).toEqual([]); // undecodable entries are skipped
    clearHistory();
    expect(hasHistory()).toBe(false);
    expect(latestSummary()).toBeNull();
  });
});

/* --------------------------------- Routing --------------------------------- */

describe('routes', () => {
  const r = (path: string, search = '', state: unknown = null) => parseRoute(path, search, state);

  it('maps every page', () => {
    expect(r('/')).toEqual({ name: 'home' });
    expect(r('/test')).toEqual({ name: 'quiz' });
    expect(r('/r', '?s=m&L=bench_press~100~5')).toEqual({ name: 'result' });
    expect(r('/types')).toEqual({ name: 'types' });
    expect(r('/types/glass-cannon')).toEqual({ name: 'type', id: 'glass_cannon' });
    expect(r('/standards')).toEqual({ name: 'standards', tool: 'bench' });
    expect(r('/standards/1000-lb-club')).toEqual({ name: 'standards', tool: '1000-lb-club' });
    expect(r('/me')).toEqual({ name: 'me' });
    expect(r('/faq')).toEqual({ name: 'faq' });
  });

  it('every standards tool and type slug resolves', () => {
    for (const t of STANDARDS_TOOLS) expect(r(`/standards/${t}`)).toEqual({ name: 'standards', tool: t });
    for (const id of Object.keys(ARCHETYPES) as ArchetypeId[]) {
      expect(typeFromSlug(typeSlug(id))).toBe(id);
      expect(r(`/types/${typeSlug(id)}`)).toEqual({ name: 'type', id });
    }
  });

  it('tolerates a trailing slash and keeps old links working', () => {
    expect(r('/types/')).toEqual({ name: 'types' });
    expect(r('/', '', { cal: 'quiz' })).toEqual({ name: 'quiz' }); // history entry from before /test
    expect(r('/', '?s=m&L=bench_press~100~5')).toEqual({ name: 'result' }); // edge-function fallback
  });

  it('unknown paths are a 404, not the home page', () => {
    expect(r('/nope')).toEqual({ name: 'notfound' });
    expect(r('/types/the-goat')).toEqual({ name: 'notfound' });
    expect(r('/standards/curl')).toEqual({ name: 'notfound' });
    expect(r('/types/glass_cannon')).toEqual({ name: 'type', id: 'glass_cannon' }); // forgiving of underscores
  });

  it('lights the right tab', () => {
    expect(tabOf({ name: 'type', id: 'bench_boss' })).toBe('types');
    expect(tabOf({ name: 'standards', tool: 'squat' })).toBe('standards');
    expect(tabOf({ name: 'quiz' })).toBeNull();
    expect(tabOf({ name: 'result' })).toBeNull();
  });
});

/* ---------------------------------- Goal ---------------------------------- */

describe('goal and re-test reminder', () => {
  beforeEach(() => installStorage());

  it('saves, reads and clears one goal', () => {
    expect(readGoal()).toBeNull();
    saveGoal({ target: 'powerbuilder', lift: 'back_squat', newWeight: 152.5, reps: 5, unit: 'kg', fromType: 'bench_boss', fromScore: 61, t: 1 });
    expect(readGoal()?.newWeight).toBe(152.5);
    clearGoal();
    expect(readGoal()).toBeNull();
  });

  it('builds a valid all-day event six weeks out', () => {
    const ics = retestIcs('Re-test, Caliber', 'Road to Powerbuilder; squat 152.5 kg', 'https://caliberlifts.app/test', 6, new Date('2026-12-08T15:00:00Z'));
    const lines = ics.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('DTSTART;VALUE=DATE:20270119');
    expect(lines).toContain('DTEND;VALUE=DATE:20270120');
    expect(lines).toContain('SUMMARY:Re-test\\, Caliber');
    expect(ics).toContain('DESCRIPTION:Road to Powerbuilder\\; squat 152.5 kg\\nhttps://caliberlifts.app/test');
    expect(lines.filter((l) => l === 'END:VCALENDAR')).toHaveLength(1);
  });
});

/* ------------------------------ Copy consistency ------------------------------ */

import { strongerPct, topPercent } from './result';

describe('"top X%" and "stronger than Y%" agree', () => {
  it('add up to 100 whenever the top figure is whole', () => {
    for (let p = 1; p <= 89.9; p += 0.1) {
      const top = Number(topPercent(p).match(/top ([\d.]+)%/)![1]);
      expect(top + strongerPct(p)).toBe(100);
    }
  });
  it('never claims more than 99%', () => {
    expect(strongerPct(99.95)).toBe(99);
  });
});
