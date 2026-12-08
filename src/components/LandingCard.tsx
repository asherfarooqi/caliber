import { ARCHETYPES, type ArchetypeId } from '../data/archetypes';
import type { Tier } from '../data/standards';
import { CardFace } from './CardFace';

/**
 * The landing preview: the real card face (CardFace) with sample numbers so the landing never loads the scoring engine
 * or html-to-image (P0: speed). Controlled — the landing cycles it and the
 * type list drives it — so what you preview is exactly what you'll get.
 *
 * Sample percentiles are chosen so each one would really classify as its type
 * under src/lib/classify.ts (sample data, not a real person).
 */
interface Sample {
  lifts: [string, number][]; // [lift, percentile]
  chip: string;
  stamps?: string[];
}

export const SAMPLES: Record<ArchetypeId, Sample> = {
  glass_cannon: { chip: 'M · 23 · 78 KG', lifts: [['Bench Press', 88], ['Back Squat', 52], ['Deadlift', 66]] },
  the_mule: { chip: 'M · 29 · 92 KG', lifts: [['Bench Press', 52], ['Back Squat', 88], ['Deadlift', 92]], stamps: ['1,000 lb club', '2.5× BW deadlift'] },
  different_breed: { chip: 'M · 27 · 88 KG', lifts: [['Bench Press', 95], ['Back Squat', 96], ['Deadlift', 97]], stamps: ['1,000 lb club', '2.5× BW deadlift', '1.5× BW bench'] },
  deadlift_demon: { chip: 'F · 31 · 64 KG', lifts: [['Bench Press', 55], ['Back Squat', 60], ['Deadlift', 96]] },
  powerbuilder: { chip: 'M · 28 · 84 KG', lifts: [['Bench Press', 70], ['Back Squat', 74], ['Deadlift', 72]] },
  mirror_athlete: { chip: 'F · 24 · 59 KG', lifts: [['Bench Press', 82], ['Back Squat', 68], ['Deadlift', 70]] },
  squat_monster: { chip: 'F · 26 · 70 KG', lifts: [['Bench Press', 52], ['Back Squat', 94], ['Deadlift', 58]] },
  bench_boss: { chip: 'M · 22 · 81 KG', lifts: [['Bench Press', 92], ['Back Squat', 55], ['Deadlift', 60]] },
  press_machine: { chip: 'M · 33 · 86 KG', lifts: [['Overhead Press', 93], ['Bench Press', 60], ['Back Squat', 58]] },
  prospect: { chip: 'M · 19 · 70 KG', lifts: [['Bench Press', 30], ['Back Squat', 22], ['Deadlift', 28]] },
};

const tierOf = (p: number): Tier =>
  p >= 99 ? 'World Class' : p >= 95 ? 'Elite' : p >= 80 ? 'Advanced' : p >= 50 ? 'Intermediate' : p >= 20 ? 'Novice' : 'Untrained';

/** A sample card for the landing and type pages, drawn by the real card face. */
export function LandingCard({ id }: { id: ArchetypeId }) {
  const a = ARCHETYPES[id];
  const s = SAMPLES[id];
  const mean = s.lifts.reduce((t, [, p]) => t + p, 0) / s.lifts.length;
  const top = Math.min(99, Math.max(0.1, 100 - mean));
  const topTxt = top >= 10 ? `${Math.round(top)}%` : `${top.toFixed(1)}%`;
  // Same rule as strongerPct() in lib/result (not imported: the home page stays engine-free).
  const stronger = top >= 10 ? Math.min(99, 100 - Math.round(top)) : Math.min(99, Math.floor(mean));
  const female = s.chip.startsWith('F');
  return (
    <div role="img" aria-label={`Example result card: ${a.name}`}>
      <div key={id} className="ir-fade-up">
        <CardFace
          name={a.name}
          tagline={a.tagline}
          color={a.color}
          deep={a.deep}
          light={a.light}
          signature={a.signature}
          topLabel={`Top ${topTxt}`}
          strongerLine={
            <>
              Stronger than <span className="font-semibold text-text">{stronger}%</span> of{' '}
              {female ? 'women' : 'men'} who lift
            </>
          }
          score={Math.round(mean * 10)}
          chip={s.chip}
          lifts={s.lifts.map(([name, p]) => ({ name, tier: tierOf(p), pct: p }))}
          stamps={s.stamps}
        />
      </div>
    </div>
  );
}
