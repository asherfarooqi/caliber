import { describe, expect, it } from 'vitest';
import { buildResult, type ResolvedInput } from './result';
import { encodeResult } from './share';
import { CODE_RE, normalizeCode, standings, type MemberRow } from './league-rank';
import { parseRoute } from './router';

const base: Omit<ResolvedInput, 'entries'> = { sex: 'male', age: 26, bodyweightKg: 80, population: 'gym', unit: 'kg' };
const card = (bench: number, squat: number, pop: ResolvedInput['population'] = 'gym') =>
  encodeResult(
    buildResult({
      ...base,
      population: pop,
      entries: [
        { id: 'bench_press', weightKg: bench, reps: 5 },
        { id: 'back_squat', weightKg: squat, reps: 5 },
      ],
    }),
  );
const row = (id: string, q: string | null, b: string | null = q, t = 2, bt = 1): MemberRow => ({
  user_id: id,
  name: id,
  card_q: q,
  card_t: q ? t : null,
  base_q: b,
  base_t: b ? bt : null,
});

describe('league standings', () => {
  it('ranks by score with ties sharing a rank, members without cards last', () => {
    const rows = [row('a', card(80, 120)), row('b', card(100, 140)), row('c', card(80, 120)), row('d', null)];
    const s = standings(rows, 'score', 'kg');
    expect(s.map((x) => x.user_id)).toEqual(['b', 'a', 'c', 'd']);
    expect(s.map((x) => x.rank)).toEqual([1, 2, 2, 0]);
  });

  it('ranks everyone against the same group, whatever they picked', () => {
    const easy = standings([row('a', card(80, 120, 'general'))], 'score', 'kg')[0];
    const gym = standings([row('a', card(80, 120, 'gym'))], 'score', 'kg')[0];
    expect(easy.value).toBe(gym.value);
  });

  it('most improved uses the join baseline and skips people who have not retested', () => {
    const rows = [row('a', card(90, 130), card(80, 120)), row('b', card(100, 150), card(100, 150), 1, 1)];
    const s = standings(rows, 'progress', 'kg');
    expect(s[0].user_id).toBe('a');
    expect(s[0].value).toBeGreaterThan(0);
    expect(s[1].rank).toBe(0);
  });

  it('lift boards rank by percentile and skip members without the lift', () => {
    const rows = [row('a', card(80, 120)), row('b', card(110, 100))];
    const s = standings(rows, 'bench', 'kg');
    expect(s[0].user_id).toBe('b');
    expect(standings(rows, 'deadlift', 'kg').every((x) => x.rank === 0)).toBe(true);
  });

  it('codes and routes', () => {
    expect(normalizeCode(' abc-23x ')).toBe('ABC23X');
    expect(CODE_RE.test('ABC23X')).toBe(true);
    expect(CODE_RE.test('ABCO1X')).toBe(false);
    expect(parseRoute('/leagues', '', null)).toEqual({ name: 'leagues' });
    expect(parseRoute('/join/abc23x', '', null)).toEqual({ name: 'join', code: 'ABC23X' });
    expect(parseRoute('/leagues/2f1c1f4e-0f7e-4b39-9d2b-2c2f6a6f5c10', '', null)).toEqual({
      name: 'league',
      leagueId: '2f1c1f4e-0f7e-4b39-9d2b-2c2f6a6f5c10',
    });
    expect(parseRoute('/leagues/nope', '', null)).toEqual({ name: 'notfound' });
  });
});
