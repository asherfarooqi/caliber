import { HANDLE, shareHost } from '../config';
import { ARCHETYPES, type ArchetypeId } from '../data/archetypes';

/**
 * The landing preview: the same layout as the real result card (ResultCard),
 * hand-rolled with sample numbers so the landing never loads the scoring engine
 * or html-to-image (P0: speed). Controlled — the landing cycles it and the
 * type list drives it — so what you preview is exactly what you'll get.
 *
 * Sample percentiles are chosen so each one would really classify as its type
 * under src/lib/classify.ts (sample data, not a real person).
 */
interface Sample {
  lifts: [string, number][]; // [lift, percentile]
  chip: string;
}

export const SAMPLES: Record<ArchetypeId, Sample> = {
  glass_cannon: { chip: 'M · 23 · 78KG', lifts: [['Bench Press', 88], ['Back Squat', 52], ['Deadlift', 66]] },
  the_mule: { chip: 'M · 29 · 92KG', lifts: [['Bench Press', 52], ['Back Squat', 88], ['Deadlift', 92]] },
  different_breed: { chip: 'M · 27 · 88KG', lifts: [['Bench Press', 95], ['Back Squat', 96], ['Deadlift', 97]] },
  deadlift_demon: { chip: 'F · 31 · 64KG', lifts: [['Bench Press', 55], ['Back Squat', 60], ['Deadlift', 96]] },
  powerbuilder: { chip: 'M · 28 · 84KG', lifts: [['Bench Press', 70], ['Back Squat', 74], ['Deadlift', 72]] },
  mirror_athlete: { chip: 'F · 24 · 59KG', lifts: [['Bench Press', 82], ['Back Squat', 68], ['Deadlift', 70]] },
  squat_monster: { chip: 'F · 26 · 70KG', lifts: [['Bench Press', 52], ['Back Squat', 94], ['Deadlift', 58]] },
  bench_boss: { chip: 'M · 22 · 81KG', lifts: [['Bench Press', 92], ['Back Squat', 55], ['Deadlift', 60]] },
  press_machine: { chip: 'M · 33 · 86KG', lifts: [['Overhead Press', 93], ['Bench Press', 60], ['Back Squat', 58]] },
  prospect: { chip: 'M · 19 · 70KG', lifts: [['Bench Press', 30], ['Back Squat', 22], ['Deadlift', 28]] },
};

const tierOf = (p: number) =>
  p >= 99 ? 'World Class' : p >= 95 ? 'Elite' : p >= 80 ? 'Advanced' : p >= 50 ? 'Intermediate' : p >= 20 ? 'Novice' : 'Untrained';

export function LandingCard({ id }: { id: ArchetypeId }) {
  const a = ARCHETYPES[id];
  const s = SAMPLES[id];
  const mean = s.lifts.reduce((t, [, p]) => t + p, 0) / s.lifts.length;
  const top = Math.min(99, Math.max(0.1, 100 - mean));
  const topTxt = top >= 10 ? `${Math.round(top)}%` : `${top.toFixed(1)}%`;
  const score = Math.round(mean * 10);
  const longest = Math.max(...a.name.split(' ').map((w) => w.length));
  const nameSize = longest >= 11 ? 30 : longest >= 9 ? 36 : 42;

  return (
    <div
      className="relative w-full overflow-hidden"
      aria-label={`Example result card: ${a.name}`}
      role="img"
      style={{
        borderRadius: 22,
        border: '1px solid var(--color-line)',
        background: `radial-gradient(120% 70% at 50% 0%, ${hexA(a.color, a.glow * 0.45)} 0%, transparent 62%), #111216`,
        transition: 'background 0.5s ease',
      }}
    >
      <div aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: a.color, transition: 'background 0.5s ease' }} />
      <div className="flex flex-col p-5 sm:p-6">
        <div className="mt-1 flex items-center justify-between">
          <span className="font-display text-[17px] font-extrabold tracking-tight text-text">
            CALIBER<span className="text-accent">.</span>
          </span>
          <span className="font-mono rounded-full bg-raised px-2.5 py-1 text-[10px] font-bold text-text2">{s.chip}</span>
        </div>

        {/* key → re-mount = the same stamp-in as the real reveal */}
        <div key={id} className="ir-fade-up mt-5 flex flex-col items-center text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-textmut">My lifter type</p>
          <span aria-hidden className="mt-2 font-sans text-[22px] leading-none" style={{ color: a.color }}>
            {a.icon}
          </span>
          <p
            className="font-display mt-1.5 flex min-h-[2.1em] items-center font-black uppercase leading-[0.92]"
            style={{ color: a.color, fontSize: nameSize, letterSpacing: '-0.02em' }}
          >
            {a.name}
          </p>
          <p className="font-display mt-2 text-[17px] font-extrabold tracking-tight" style={{ color: a.color }}>
            {a.tagline}
          </p>
          <p className="font-display mt-4 text-[2rem] font-black leading-none text-text">Top {topTxt}</p>
          <p className="mt-1.5 text-[13px] text-text2">
            stronger than <span className="font-bold text-text">{Math.min(99, Math.floor(mean))}%</span> of{' '}
            {s.chip.startsWith('F') ? 'women' : 'men'} who lift
          </p>
        </div>

        <div className="my-4 h-px w-full bg-line" />

        <div className="flex flex-col gap-2.5">
          {s.lifts.map(([name, p]) => (
            <div key={name}>
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wide text-text">{name}</span>
                <span className="font-mono text-[10px] text-textmut">{tierOf(p)}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${p}%`, background: a.color, transition: 'width 0.6s ease, background 0.5s ease' }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-line pt-3 text-center">
          <p className="font-display text-[14px] font-black tracking-tight" style={{ color: a.color }}>
            Beat my {score} → {shareHost()}
          </p>
          <p className="font-mono mt-1 text-[10px] text-textmut">{HANDLE}</p>
        </div>
      </div>
    </div>
  );
}

/** #RRGGBB + alpha → rgba() string. */
function hexA(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
