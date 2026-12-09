import { describe, expect, it } from 'vitest';
import { buildResult, type ResolvedInput } from './result';
import { encodeResult } from './share';
import { DIVISIONS, LADDER, divisionRoad, requirementFor, rungFor, rungName, rungProgress } from './divisions';
import { patternOf, strengthDna } from './dna';
import { monthLabel, monthlyPath, monthlyPick, ownCards, personalRecords, progression, typeEras } from './profile';
import { decodeWrapped, season, shareText, compareThenNow } from './wrapped';
import { wrappedMeta } from '../../api/r';

const base: Omit<ResolvedInput, 'entries'> = { sex: 'male', age: 26, bodyweightKg: 80, population: 'gym', unit: 'kg' };
const mk = (bench: number, squat: number, dead: number, extra: ResolvedInput['entries'] = []) =>
  buildResult({
    ...base,
    entries: [
      { id: 'bench_press', weightKg: bench, reps: 5 },
      { id: 'back_squat', weightKg: squat, reps: 5 },
      { id: 'deadlift', weightKg: dead, reps: 5 },
      ...extra,
    ],
  });

const DAY = 86_400_000;

describe('divisions', () => {
  it('ladder is ordered, starts at 0 and ends in a single Titan rung', () => {
    expect(LADDER[0].min).toBe(0);
    expect(rungName(LADDER[0])).toBe('Iron III');
    for (let i = 1; i < LADDER.length; i++) expect(LADDER[i].min).toBeGreaterThan(LADDER[i - 1].min);
    const top = LADDER[LADDER.length - 1];
    expect(rungName(top)).toBe('Titan');
    expect(top.next).toBeNull();
    expect(LADDER).toHaveLength((DIVISIONS.length - 1) * 3 + 1);
  });

  it('maps scores to rungs at the edges', () => {
    expect(rungName(rungFor(0))).toBe('Iron III');
    expect(rungName(rungFor(500))).toBe('Gold III');
    expect(rungName(rungFor(649))).toBe('Gold I');
    expect(rungName(rungFor(1000))).toBe('Titan');
    expect(rungProgress(1000)).toBe(1);
    expect(rungProgress(500)).toBe(0);
  });

  it('requirement routes really reach the target when re-scored', () => {
    const r = mk(70, 100, 120);
    const road = divisionRoad(r);
    expect(road.nextRung).not.toBeNull();
    const req = road.nextRung!;
    expect(req.target.min).toBeGreaterThan(r.composite.strengthScore);
    expect(req.routes.length).toBeGreaterThan(0);
    for (const route of req.routes) {
      expect(route.score).toBeGreaterThanOrEqual(req.target.min);
      const again = buildResult({
        ...r.input,
        entries: r.input.entries.map((e) => (e.id === route.lift ? { ...e, weightKg: route.newWeight } : e)),
      });
      expect(again.composite.strengthScore).toBe(route.score);
    }
    expect(req.everyLift).not.toBeNull();
  });

  it('no requirement above Titan', () => {
    const r = mk(250, 330, 380);
    expect(rungName(rungFor(r.composite.strengthScore))).toBe('Titan');
    expect(divisionRoad(r).nextRung).toBeNull();
    expect(requirementFor(r, LADDER[0]).points).toBe(0);
  });
});

describe('strength DNA', () => {
  it('classifies movement patterns', () => {
    expect(patternOf('bench_press')).toBe('press');
    expect(patternOf('overhead_press')).toBe('press');
    expect(patternOf('barbell_row')).toBe('pull');
    expect(patternOf('barbell_curl')).toBe('pull');
    expect(patternOf('tricep_pushdown')).toBe('press');
    expect(patternOf('deadlift')).toBe('legs');
    expect(patternOf('lateral_raise')).toBeNull();
  });

  it('leaves pulling empty without a pull, and reads a lower-body lifter', () => {
    const d = strengthDna(mk(60, 160, 200));
    expect(d.pull).toBeNull();
    expect(d.lower!).toBeGreaterThan(d.upper!);
    expect(d.trait).toMatch(/^Lower-body dominant/);
    expect(d.balance).toBeGreaterThanOrEqual(0);
    expect(d.balance).toBeLessThanOrEqual(100);
  });

  it('balance is 100 minus the spread of readings', () => {
    const d = strengthDna(mk(100, 140, 170, [{ id: 'barbell_row', weightKg: 80, reps: 5 }]));
    const vals = [d.lower, d.upper, d.press, d.pull].filter((v): v is number => v !== null);
    expect(vals).toHaveLength(4);
    expect(d.balance).toBeCloseTo(100 - (Math.max(...vals) - Math.min(...vals)), 6);
  });
});

describe('profile', () => {
  const now = Date.UTC(2026, 11, 8);
  const cards = [
    { result: mk(90, 130, 160), t: now, q: '' },
    { result: mk(85, 120, 165), t: now - 30 * DAY, q: '' },
    { result: mk(80, 110, 150), t: now - 70 * DAY, q: '' },
    { result: buildResult({ ...base, sex: 'female', entries: [{ id: 'bench_press', weightKg: 40, reps: 5 }] }), t: now - 10 * DAY, q: '' },
  ];

  it('keeps only the newest lifter’s cards', () => {
    expect(ownCards(cards)).toHaveLength(3);
  });

  it('finds PRs, when they were set and which are new', () => {
    const prs = personalRecords(ownCards(cards));
    const bench = prs.find((p) => p.id === 'bench_press')!;
    expect(bench.isNew).toBe(true);
    expect(bench.gain).toBeGreaterThan(0);
    const dead = prs.find((p) => p.id === 'deadlift')!;
    expect(dead.t).toBe(now - 30 * DAY);
    expect(dead.isNew).toBe(false);
  });

  it('builds progression oldest first and merges type eras', () => {
    const pts = progression(ownCards(cards));
    expect(pts[0].t).toBeLessThan(pts[2].t);
    const eras = typeEras(pts);
    expect(eras.reduce((n, e) => n + e.cards, 0)).toBe(3);
  });

  it('picks a monthly pair at least three weeks apart and links to a report', () => {
    const own = ownCards(cards).map((c) => ({ ...c, q: encodeResult(c.result) }));
    const pick = monthlyPick(own)!;
    expect(pick.then.t).toBe(now - 30 * DAY);
    expect(pick.month).toMatch(/^2026-12$/);
    expect(monthlyPick([own[0]])).toBeNull();
    const path = monthlyPath(pick);
    const params = new URLSearchParams(path.split('?')[1]);
    const decoded = decodeWrapped(params)!;
    expect(decoded.month).toBe('2026-12');
    expect(decoded.year).toBeNull();
    const s = season(decoded.year, decoded.month);
    expect(s.title).toBe('December 2026');
    expect(s.noun).toBe('report');
    expect(shareText(compareThenNow(decoded.then, decoded.now), s)).toMatch(/December 2026 report/);
    expect(wrappedMeta(params)!.title).toMatch(/December 2026 report/);
  });

  it('month labels reject junk', () => {
    expect(monthLabel('2026-12')).toBe('December 2026');
    expect(monthLabel('2026-13')).toBeNull();
    expect(monthLabel(null)).toBeNull();
  });
});

import { draftFrom, isChanged, scaleDraft, simulate } from './simulator';
import { parseRoute } from './router';

describe('simulator', () => {
  const r = mk(80, 110, 140);
  it('an untouched draft reproduces the card', () => {
    const d = draftFrom(r);
    expect(isChanged(r, d)).toBe(false);
    expect(simulate(r, d).composite.strengthScore).toBe(r.composite.strengthScore);
  });
  it('heavier lifts score higher, lighter bodyweight too', () => {
    const up = scaleDraft(r, 10);
    expect(isChanged(r, up)).toBe(true);
    expect(simulate(r, up).composite.strengthScore).toBeGreaterThan(r.composite.strengthScore);
    const d = draftFrom(r);
    expect(simulate(r, { ...d, bodyweight: d.bodyweight - 5 }).composite.strengthScore).toBeGreaterThan(r.composite.strengthScore);
  });
  it('has a route', () => {
    expect(parseRoute('/simulate', '', null)).toEqual({ name: 'simulate' });
  });
});
