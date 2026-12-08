import { beforeEach, describe, expect, it } from 'vitest';
import { installStorage } from '../test/storage';
import { buildResult, type ResolvedInput } from './result';
import {
  challengeLink,
  decodeInput,
  decodeOpponent,
  decodeResult,
  encodeResult,
  isChallenge,
  isOwn,
  rememberOwn,
  resultPathVs,
  shareLink,
} from './share';
import { MAX_REPS } from '../state/quizReducer';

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

const roundTrip = (input: ResolvedInput) =>
  decodeResult(new URLSearchParams(encodeResult(buildResult(input))))!;

describe('share links reproduce the card exactly', () => {
  it('round-trips score, percentile, tier, type and DOTS', () => {
    const a = buildResult(base);
    const b = roundTrip(base);
    expect(b.composite).toEqual(a.composite);
    expect(b.archetype?.id).toBe(a.archetype?.id);
    expect(b.dots?.score).toBeCloseTo(a.dots!.score, 6);
  });

  it('keeps 13–15 rep sets (regression: links used to cap reps at 12)', () => {
    const input = { ...base, entries: [{ id: 'bench_press', weightKg: 70, reps: MAX_REPS }] };
    const b = roundTrip(input);
    expect(b.input.entries[0].reps).toBe(MAX_REPS);
    expect(b.composite.strengthScore).toBe(buildResult(input).composite.strengthScore);
  });

  it('round-trips a pounds user (display unit preserved, math in kg)', () => {
    const input: ResolvedInput = { ...base, unit: 'lb', bodyweightKg: 90.718, entries: [{ id: 'bench_press', weightKg: 102.058, reps: 1 }] };
    const b = roundTrip(input);
    expect(b.input.unit).toBe('lb');
    expect(b.composite.strengthScore).toBe(buildResult(input).composite.strengthScore);
  });

  it('carries tracked (unranked) lifts without letting them score', () => {
    const input = { ...base, entries: [...base.entries, { id: 'weighted_pullup', weightKg: 20, reps: 5 }] };
    const b = roundTrip(input);
    expect(b.tracked.map((t) => t.id)).toEqual(['weighted_pullup']);
    expect(b.composite).toEqual(buildResult(base).composite);
  });
});

describe('decodeInput rejects links the app could never produce', () => {
  const enc = (patch: Record<string, string>) => {
    const p = new URLSearchParams(encodeResult(buildResult(base)));
    for (const [k, v] of Object.entries(patch)) p.set(k, v);
    return decodeInput(p);
  };
  it.each([
    ['age too low', { a: '5' }],
    ['age too high', { a: '140' }],
    ['bodyweight absurd', { w: '3' }],
    ['bodyweight missing', { w: '' }],
    ['unknown sex', { s: 'x' }],
    ['unknown population', { p: 'zzz' }],
    ['no lifts', { L: '' }],
    ['only unranked lifts', { L: 'weighted_pullup~20~5' }],
    ['only garbage lifts', { L: 'nope~100~5,bench_press~-5~5,deadlift~NaN~3' }],
  ])('%s → null', (_label, patch) => {
    expect(enc(patch)).toBeNull();
  });

  it('drops bad entries but keeps good ones; dedupes repeated lifts', () => {
    const d = enc({ L: 'bench_press~100~5,bench_press~200~5,deadlift~99999~1,back_squat~140~99' })!;
    expect(d.entries.map((e) => e.id)).toEqual(['bench_press', 'back_squat']);
    expect(d.entries[0].weightKg).toBe(100);
    expect(d.entries[1].reps).toBe(MAX_REPS);
  });
});

describe('challenge + head-to-head links', () => {
  const me = buildResult(base);
  const friend = buildResult({ ...base, age: 30, entries: [{ id: 'bench_press', weightKg: 120, reps: 3 }, { id: 'deadlift', weightKg: 150, reps: 5 }] });

  it('challenge links are flagged; plain share links are not', () => {
    const c = new URL(challengeLink(me, 'https://x.app'));
    const s = new URL(shareLink(me, 'https://x.app'));
    expect(isChallenge(c.searchParams)).toBe(true);
    expect(isChallenge(s.searchParams)).toBe(false);
  });

  it('the vs blob decodes back to the opponent', () => {
    const path = resultPathVs(me, friend);
    const params = new URLSearchParams(path.split('?')[1]);
    expect(decodeResult(params)!.composite).toEqual(me.composite);
    expect(decodeOpponent(params)!.composite).toEqual(friend.composite);
  });

  it('a corrupt vs blob is ignored, not fatal', () => {
    const p = new URLSearchParams(encodeResult(me));
    p.set('vs', '%%%garbage');
    expect(decodeOpponent(p)).toBeNull();
    expect(decodeResult(p)).not.toBeNull();
  });
});

describe('own-result recognition', () => {
  beforeEach(() => installStorage());

  it('recognizes a result generated on this device, across population toggles', () => {
    expect(isOwn(base)).toBe(false);
    rememberOwn(base);
    expect(isOwn(base)).toBe(true);
    expect(isOwn({ ...base, population: 'serious' })).toBe(true);
    // after a URL round trip (2-dp rounding) it's still recognized
    expect(isOwn(roundTrip(base).input)).toBe(true);
  });

  it('does not mistake someone else for you', () => {
    rememberOwn(base);
    expect(isOwn({ ...base, age: 29 })).toBe(false);
    expect(isOwn(null)).toBe(false);
  });
});
