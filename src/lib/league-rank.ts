/**
 * Ranking for private leagues. Pure: takes member rows (each carrying an
 * encoded card) and returns standings. Every score is recomputed from the
 * lifts in the card, and every member is ranked against the same comparison
 * group ("gym"), so nobody gains by picking an easier group.
 */
import type { LiftId } from '../data/standards';
import type { ArchetypeId } from '../data/archetypes';
import { repopulate, type IronRankResult } from './result';
import { decodeResult } from './share';
import { oneRM } from './scoring';
import { fromKg, type Unit } from './units';

export type Metric = 'score' | 'progress' | 'bench' | 'squat' | 'deadlift';

export const METRICS: { id: Metric; label: string; lift?: LiftId }[] = [
  { id: 'score', label: 'Strength Score' },
  { id: 'progress', label: 'Most improved' },
  { id: 'bench', label: 'Bench', lift: 'bench_press' },
  { id: 'squat', label: 'Squat', lift: 'back_squat' },
  { id: 'deadlift', label: 'Deadlift', lift: 'deadlift' },
];

export interface MemberRow {
  user_id: string;
  card_q: string | null;
  card_t: number | null;
  base_q: string | null;
  base_t: number | null;
  name: string;
}

export interface Standing {
  user_id: string;
  name: string;
  rank: number;
  /** The number the board sorts by (score, points gained, or lift percentile). */
  value: number;
  /** The big number on the right. */
  display: string;
  /** What to print under the name, e.g. "Top 12% · 140 kg". */
  detail: string;
  type: ArchetypeId | null;
  score: number | null;
  cardT: number | null;
}

const FAIR_GROUP = 'gym' as const;

export function decodeCard(q: string | null): IronRankResult | null {
  if (!q) return null;
  try {
    const r = decodeResult(new URLSearchParams(q));
    return r ? repopulate(r, FAIR_GROUP) : null;
  } catch {
    return null;
  }
}

const topText = (pct: number) => {
  const top = Math.min(99, Math.max(0.1, 100 - pct));
  return top >= 10 ? `Top ${Math.round(top)}%` : `Top ${top.toFixed(1)}%`;
};

/**
 * Standings for one metric. Members without a usable number for it (no card,
 * no such lift, no baseline) are listed after the ranked ones with rank 0.
 */
export function standings(rows: MemberRow[], metric: Metric, unit: Unit): Standing[] {
  const lift = METRICS.find((m) => m.id === metric)?.lift;
  const ranked: Standing[] = [];
  const unranked: Standing[] = [];

  for (const row of rows) {
    const r = decodeCard(row.card_q);
    const base: Omit<Standing, 'rank' | 'value' | 'detail' | 'display'> = {
      user_id: row.user_id,
      name: row.name,
      type: r?.archetype?.id ?? null,
      score: r ? r.composite.strengthScore : null,
      cardT: row.card_t,
    };
    if (!r) {
      unranked.push({ ...base, rank: 0, value: 0, display: '', detail: 'No card yet' });
      continue;
    }
    if (metric === 'score') {
      ranked.push({ ...base, rank: 0, value: r.composite.strengthScore, display: String(r.composite.strengthScore), detail: topText(r.composite.overallPct) });
    } else if (metric === 'progress') {
      const b = decodeCard(row.base_q);
      if (!b || row.base_t === row.card_t) {
        unranked.push({ ...base, rank: 0, value: 0, display: '', detail: 'No retest since joining' });
        continue;
      }
      const d = r.composite.strengthScore - b.composite.strengthScore;
      ranked.push({ ...base, rank: 0, value: d, display: d > 0 ? `+${d}` : d < 0 ? `−${Math.abs(d)}` : '±0', detail: `${b.composite.strengthScore} → ${r.composite.strengthScore}` });
    } else if (lift) {
      const l = r.lifts.find((x) => x.id === lift);
      const e = r.input.entries.find((x) => x.id === lift);
      if (!l || !e) {
        unranked.push({ ...base, rank: 0, value: 0, display: '', detail: 'Lift not on their card' });
        continue;
      }
      const max = Math.round(fromKg(oneRM(e.weightKg, e.reps), unit));
      ranked.push({ ...base, rank: 0, value: l.percentile, display: topText(l.percentile), detail: `${max} ${unit} est. max` });
    }
  }

  ranked.sort((a, b) => b.value - a.value || (a.cardT ?? 0) - (b.cardT ?? 0));
  // Ties share a rank (1, 2, 2, 4).
  ranked.forEach((s, i) => {
    s.rank = i > 0 && Math.abs(ranked[i - 1].value - s.value) < 1e-9 ? ranked[i - 1].rank : i + 1;
  });
  return [...ranked, ...unranked.sort((a, b) => a.name.localeCompare(b.name))];
}

/** Invite codes: six characters, no 0/O/1/I/L. */
export const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
export const normalizeCode = (raw: string): string => raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
