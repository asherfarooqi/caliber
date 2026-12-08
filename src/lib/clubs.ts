/**
 * Clubs: the milestones lifters already talk about. "1,000 lb club", plate
 * counts ("3-plate squat"), bodyweight multiples ("2× BW deadlift").
 *
 * Honest by construction:
 *  - Totals and bodyweight multiples use the estimated 1RM (Epley), and say so.
 *  - Plate counts use the weight actually on the bar for the entered set, since
 *    "I squatted 3 plates" means the bar, not an estimate. A plate is a 45 lb
 *    plate per side on a 45 lb bar (135/225/315/405/495), or 20 kg per side on
 *    a 20 kg bar (60/100/140/180/220) for kg users.
 */
import type { LiftId } from '../data/standards';
import type { ResolvedInput } from './result';
import { oneRM } from './scoring';
import { fromKg, kgToLb, lbToKg, type Unit } from './units';

export interface Club {
  id: string;
  /** Card stamp + list label, e.g. "1,000 lb club". */
  label: string;
  earned: boolean;
  /** 0–1 toward earning it. */
  progress: number;
  /** Plain words: "85 lb to go" / "Done". */
  detail: string;
  /** Higher = shown first on the card. */
  prestige: number;
}

const THOUSAND_LB_KG = lbToKg(1000);

const PLATE_LIFTS: { id: LiftId; noun: string }[] = [
  { id: 'bench_press', noun: 'bench' },
  { id: 'back_squat', noun: 'squat' },
  { id: 'deadlift', noun: 'deadlift' },
  { id: 'overhead_press', noun: 'overhead press' },
];

const RATIO_CLUBS: { id: LiftId; ratio: number; label: string; prestige: number }[] = [
  { id: 'bench_press', ratio: 1, label: 'Bodyweight bench', prestige: 60 },
  { id: 'bench_press', ratio: 1.5, label: '1.5× BW bench', prestige: 88 },
  { id: 'back_squat', ratio: 1.5, label: '1.5× BW squat', prestige: 62 },
  { id: 'back_squat', ratio: 2, label: '2× BW squat', prestige: 86 },
  { id: 'deadlift', ratio: 2, label: '2× BW deadlift', prestige: 70 },
  { id: 'deadlift', ratio: 2.5, label: '2.5× BW deadlift', prestige: 90 },
  { id: 'overhead_press', ratio: 1, label: 'Bodyweight overhead press', prestige: 94 },
];

/** Bar weight for n plates per side, in the user's unit. */
export function plateLoad(n: number, unit: Unit): number {
  return unit === 'lb' ? 45 + 90 * n : 20 + 40 * n;
}

function fmt(value: number, unit: Unit): string {
  const v = unit === 'lb' ? Math.ceil(value) : Math.ceil(value * 2) / 2;
  return `${v.toLocaleString('en-US')} ${unit}`;
}

/** Every club this lifter can be measured against, earned or not. */
export function clubsFor(input: ResolvedInput): Club[] {
  const byId = new Map(input.entries.map((e) => [e.id, e]));
  const est = (id: LiftId) => {
    const e = byId.get(id);
    return e ? oneRM(e.weightKg, e.reps) : null;
  };
  const out: Club[] = [];

  // 1,000 lb club: estimated squat + bench + deadlift.
  const s = est('back_squat');
  const b = est('bench_press');
  const d = est('deadlift');
  if (s !== null && b !== null && d !== null) {
    const total = s + b + d;
    const earned = total >= THOUSAND_LB_KG;
    out.push({
      id: '1000',
      label: '1,000 lb club',
      earned,
      progress: Math.min(1, total / THOUSAND_LB_KG),
      detail: earned
        ? `${Math.round(kgToLb(total)).toLocaleString('en-US')} lb est. total`
        : `${Math.ceil(kgToLb(THOUSAND_LB_KG - total))} lb to go`,
      prestige: 100,
    });
  }

  // Bodyweight multiples (estimated 1RM ÷ bodyweight).
  for (const c of RATIO_CLUBS) {
    const one = est(c.id);
    if (one === null) continue;
    const need = c.ratio * input.bodyweightKg;
    const earned = one >= need;
    out.push({
      id: `${c.id}-${c.ratio}x`,
      label: c.label,
      earned,
      progress: Math.min(1, one / need),
      detail: earned ? 'Done' : `${fmt(fromKg(need - one, input.unit), input.unit)} more on your max`,
      prestige: c.prestige,
    });
  }

  // Plate counts (weight on the bar for the entered set).
  for (const pl of PLATE_LIFTS) {
    const e = byId.get(pl.id);
    if (!e) continue;
    const bar = fromKg(e.weightKg, input.unit);
    let n = 0;
    while (n < 8 && bar + 0.01 >= plateLoad(n + 1, input.unit)) n++;
    if (n >= 1) {
      out.push({
        id: `${pl.id}-${n}p`,
        label: `${n}-plate ${pl.noun}`,
        earned: true,
        progress: 1,
        detail: `${fmt(plateLoad(n, input.unit), input.unit)} on the bar`,
        prestige: 20 + n * 12 + (pl.id === 'overhead_press' ? 15 : 0),
      });
    }
    const next = plateLoad(n + 1, input.unit);
    out.push({
      id: `${pl.id}-${n + 1}p`,
      label: `${n + 1}-plate ${pl.noun}`,
      earned: false,
      progress: Math.min(1, bar / next),
      detail: `${fmt(next - bar, input.unit)} more on the bar`,
      prestige: 20 + (n + 1) * 12,
    });
  }

  return out;
}

/** Up to `max` earned clubs for the card, most impressive first. */
export function cardStamps(input: ResolvedInput, max = 3): string[] {
  return clubsFor(input)
    .filter((c) => c.earned)
    .sort((a, b) => b.prestige - a.prestige)
    .slice(0, max)
    .map((c) => c.label);
}

/** The closest unearned clubs, nearest first. */
export function nextClubs(input: ResolvedInput, max = 3): Club[] {
  return clubsFor(input)
    .filter((c) => !c.earned && c.progress >= 0.5)
    .sort((a, b) => b.progress - a.progress || b.prestige - a.prestige)
    .slice(0, max);
}

/** Earned clubs, most impressive first. */
export function earnedClubs(input: ResolvedInput): Club[] {
  return clubsFor(input)
    .filter((c) => c.earned)
    .sort((a, b) => b.prestige - a.prestige);
}
