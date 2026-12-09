import { useMemo } from 'react';
import { ARCHETYPES, typeSlug } from '../data/archetypes';
import { LIFT_BY_ID } from '../data/standards';
import type { IronRankResult } from '../lib/result';
import { topPercent } from '../lib/result';
import { LADDER, divisionRoad, routeSentence, rungFor, rungName, rungProgress, type Requirement, type Rung } from '../lib/divisions';
import { AXIS_HINT, AXIS_LABEL, dnaValue, strengthDna, type Axis, type Dna } from '../lib/dna';
import { monthLabel, monthlyPath, type MonthlyPick, type PersonalRecord, type Point, type TypeEra } from '../lib/profile';
import { compareThenNow, signed } from '../lib/wrapped';
import { trackEvent } from '../lib/analytics';
import { Link } from './Link';
import { TypeMark } from './brand';

const dateFmt = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const shortDate = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

const ordinal = (n: number) => {
  const t = n % 100;
  const suf = t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${suf}`;
};

const panel = 'w-full rounded-3xl border border-line bg-surface p-5';
const h2 = 'font-display text-[26px] font-semibold leading-none text-text';

/* --------------------------------- Divisions -------------------------------- */

/** A small chevron stack: one chevron per step inside the division (III = 1, I = 3, Titan = a crown bar). */
export function DivisionMark({ rung, size = 28 }: { rung: Rung; size?: number }) {
  const n = rung.step === 'I' ? 3 : rung.step === 'II' ? 2 : rung.step === 'III' ? 1 : 0;
  const c = rung.division.color;
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden style={{ flexShrink: 0 }}>
      <path d="M14 1.5 25 7.5v13L14 26.5 3 20.5v-13Z" fill="none" stroke={c} strokeWidth="1.6" />
      {n === 0 ? (
        <path d="M8 17.5h12M9 13.5l2.5-4 2.5 3 2.5-3 2.5 4" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        Array.from({ length: n }, (_, i) => {
          const y = 18 - i * 4 + (n - 1) * 2;
          return <path key={i} d={`M9 ${y}l5-3.2 5 3.2`} fill="none" stroke={c} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />;
        })
      )}
    </svg>
  );
}

/** Inline badge: mark + "Gold II". */
export function DivisionBadge({ score, className = '' }: { score: number; className?: string }) {
  const r = rungFor(score);
  return (
    <span className={'inline-flex items-center gap-1.5 text-[14px] font-semibold ' + className} style={{ color: r.division.color }}>
      <DivisionMark rung={r} size={20} />
      {rungName(r)}
    </span>
  );
}

function RequirementBlock({ req, label }: { req: Requirement; label: string }) {
  return (
    <div className="border-t border-line py-4">
      <p className="text-[14px] text-text2">
        <span className="font-semibold text-text">{label}: </span>
        <span style={{ color: req.target.division.color }} className="font-semibold">
          {rungName(req.target)}
        </span>{' '}
        at {req.target.min}, {req.points} point{req.points === 1 ? '' : 's'} away.
      </p>
      {req.routes.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1.5">
          {req.routes.map((r) => (
            <li key={r.lift} className="text-[14px] leading-snug text-text2">
              {routeSentence(r)}.
            </li>
          ))}
        </ul>
      )}
      {req.everyLift !== null && (
        <p className="mt-1.5 text-[14px] leading-snug text-textmut">Or add {req.everyLift}% to every ranked lift.</p>
      )}
    </div>
  );
}

/** Division, progress through the rung, and exactly what the next rung and division take. */
export function DivisionPanel({ result, source }: { result: IronRankResult; source: 'result' | 'me' | 'sim' }) {
  const road = useMemo(() => divisionRoad(result), [result]);
  const score = result.composite.strengthScore;
  const { rung } = road;
  const progress = rungProgress(score);
  return (
    <section className={panel} aria-labelledby={`div-${source}`}>
      <div className="flex items-center gap-3">
        <DivisionMark rung={rung} size={44} />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Division</p>
          <h2 id={`div-${source}`} className="font-display mt-1 text-[30px] font-semibold leading-none" style={{ color: rung.division.color }}>
            {rungName(rung)}
          </h2>
        </div>
        <span className="tnum font-display text-[26px] font-semibold leading-none text-text">{score}</span>
      </div>
      <div className="mt-4">
        <div className="h-[6px] w-full overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full" style={{ width: `${Math.round(progress * 100)}%`, background: rung.division.color }} />
        </div>
        <div className="tnum mt-1.5 flex justify-between text-[12px] text-textmut">
          <span>{rung.min}</span>
          <span>{rung.next ?? 1000}</span>
        </div>
      </div>
      {road.nextRung ? (
        <div className="mt-2">
          <RequirementBlock req={road.nextRung} label="Next" />
          {road.nextDivision && <RequirementBlock req={road.nextDivision} label="Next division" />}
        </div>
      ) : (
        <p className="mt-4 border-t border-line pt-4 text-[14px] text-text2">Top of the ladder. Titan is the top 5% for your age and bodyweight.</p>
      )}
      <p className="mt-1 text-[12px] leading-snug text-textmut">
        Same reps, re-scored. Divisions split the Strength Score: Gold starts at the median, Diamond is the top 20%.
      </p>
    </section>
  );
}

/** The whole ladder, compact: where you are among the seven divisions. */
export function LadderStrip({ score }: { score: number }) {
  const cur = rungFor(score);
  return (
    <ol className="flex gap-[3px]" aria-label={`Division ladder, you are ${rungName(cur)}`}>
      {LADDER.map((r) => (
        <li
          key={r.index}
          className="h-[5px] flex-1 rounded-full"
          style={{ background: r.index <= cur.index ? r.division.color : 'var(--color-line)', opacity: r.index === cur.index ? 1 : r.index < cur.index ? 0.55 : 1 }}
          title={rungName(r)}
        />
      ))}
    </ol>
  );
}

/* ----------------------------------- DNA ------------------------------------ */

const AXES: (Axis | 'balance')[] = ['lower', 'upper', 'press', 'pull', 'balance'];

/** Strength DNA as five bars. `compare` draws a ghost marker (the simulator's starting point). */
export function DnaPanel({ result, compare, source }: { result: IronRankResult; compare?: Dna; source: 'result' | 'me' | 'sim' }) {
  const dna = useMemo(() => strengthDna(result), [result]);
  return (
    <section className={panel} aria-labelledby={`dna-${source}`}>
      <h2 id={`dna-${source}`} className={h2}>
        Strength DNA
      </h2>
      <p className="mt-2 text-[15px] font-semibold text-text2">{dna.trait}.</p>
      <ul className="mt-4 flex flex-col gap-3.5">
        {AXES.map((a) => {
          const v = dnaValue(dna[a]);
          const was = compare ? dnaValue(compare[a]) : null;
          return (
            <li key={a}>
              <div className="flex items-baseline justify-between gap-3 text-[14px]">
                <span className="font-semibold text-text">{AXIS_LABEL[a]}</span>
                <span className="tnum text-[13px] text-textmut">
                  {v === null ? (a === 'balance' ? 'Needs two areas' : AXIS_HINT[a as Axis]) : a === 'balance' ? `${v}/100` : `${ordinal(v)} pct`}
                  {v !== null && was !== null && was !== v && (
                    <span className="ml-1.5 font-semibold text-text2">
                      {v > was ? '+' : '−'}
                      {Math.abs(v - was)}
                    </span>
                  )}
                </span>
              </div>
              <div className="relative mt-1.5 h-[6px] w-full overflow-hidden rounded-full bg-line">
                {v !== null && <div className="h-full rounded-full bg-text2" style={{ width: `${v}%`, transition: 'width 240ms ease' }} />}
                {was !== null && was !== v && (
                  <div className="absolute top-0 h-full w-[2px] bg-gold" style={{ left: `calc(${was}% - 1px)` }} aria-hidden />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[12px] leading-snug text-textmut">
        Percentiles of your ranked lifts, grouped. Pressing is chest, shoulders and triceps; pulling is back and biceps. Balance is 100 minus the gap
        between your strongest and weakest area.
      </p>
    </section>
  );
}

/* -------------------------------- Score chart ------------------------------- */

/** The Strength Score over time, with division bands behind it. */
export function ScoreChart({ points }: { points: Point[] }) {
  if (points.length < 2) return null;
  const W = 320;
  const H = 120;
  const pad = 6;
  const scores = points.map((p) => p.score);
  const lo = Math.max(0, Math.floor((Math.min(...scores) - 40) / 50) * 50);
  const hi = Math.min(1000, Math.ceil((Math.max(...scores) + 40) / 50) * 50);
  const t0 = points[0].t;
  const t1 = points[points.length - 1].t;
  const x = (t: number) => pad + ((t - t0) / Math.max(1, t1 - t0)) * (W - pad * 2);
  const y = (s: number) => H - pad - ((s - lo) / Math.max(1, hi - lo)) * (H - pad * 2);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.score).toFixed(1)}`).join(' ');
  const bands = LADDER.filter((r) => r.step === 'III' || r.step === null).filter((r) => r.division.min > lo && r.division.min < hi);
  return (
    <figure className="mt-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Strength Score from ${scores[0]} to ${scores[scores.length - 1]}`}>
        {bands.map((r) => (
          <g key={r.index}>
            <line x1={0} x2={W} y1={y(r.min)} y2={y(r.min)} stroke={r.division.color} strokeOpacity={0.35} strokeDasharray="3 4" />
            <text x={W - 2} y={y(r.min) - 3} textAnchor="end" fontSize="9" fill={r.division.color} fillOpacity={0.8}>
              {r.division.name}
            </text>
          </g>
        ))}
        <path d={d} fill="none" stroke="var(--color-text)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p) => (
          <circle key={p.t} cx={x(p.t)} cy={y(p.score)} r="3" fill="var(--color-bg)" stroke="var(--color-text)" strokeWidth="1.6" />
        ))}
      </svg>
      <figcaption className="tnum mt-1 flex justify-between text-[12px] text-textmut">
        <span>{shortDate(t0)}</span>
        <span>{shortDate(t1)}</span>
      </figcaption>
    </figure>
  );
}

/* ---------------------------------- Records --------------------------------- */

export function RecordsPanel({ records }: { records: PersonalRecord[] }) {
  if (records.length === 0) return null;
  return (
    <section className={panel} aria-labelledby="prs-h">
      <h2 id="prs-h" className={h2}>
        Personal records
      </h2>
      <p className="mt-2 text-[14px] text-textmut">Best estimated max per lift across every card you've saved.</p>
      <ul className="mt-3">
        {records.map((p) => (
          <li key={p.id} className="flex items-center gap-3 border-t border-line py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-text">
                {p.name}
                {p.isNew && (
                  <span className="ml-2 rounded-md border-[1.5px] border-gold px-1.5 py-px align-[2px] text-[10px] font-bold uppercase tracking-[0.06em] text-gold">
                    New PR
                  </span>
                )}
              </span>
              <span className="block text-[13px] text-textmut">
                {p.reps > 1 ? `${p.reps} × ${p.weight} ${p.unit}` : `Single at ${p.weight} ${p.unit}`} · {dateFmt(p.t)}
                {!p.ranked && ' · tracked'}
              </span>
            </span>
            <span className="tnum text-right">
              <span className="font-display block text-[19px] font-semibold leading-none text-text">
                {p.best}
                <span className="ml-1 text-[13px] text-textmut">{p.unit}</span>
              </span>
              {p.gain !== null && p.gain > 0 && <span className="block text-[12px] font-semibold text-text2">+{p.gain}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------ Identity timeline --------------------------- */

export function TypeTimeline({ eras }: { eras: TypeEra[] }) {
  if (eras.length < 2) return null;
  return (
    <div className="mt-5 border-t border-line pt-4">
      <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-textmut">How your type evolved</p>
      <ol className="mt-3 flex flex-col gap-2.5">
        {eras.map((e, i) => {
          const a = e.type ? ARCHETYPES[e.type] : null;
          return (
            <li key={e.from} className="flex items-center gap-3">
              {a ? <TypeMark signature={a.signature} color={a.light} size={20} /> : <span className="h-[20px] w-[20px] rounded bg-line" />}
              <span className="min-w-0 flex-1 text-[15px] text-text">
                {a ? (
                  <Link to={`/types/${typeSlug(a.id)}`} className="font-semibold hover:underline">
                    {a.name}
                  </Link>
                ) : (
                  'No type yet'
                )}
                {i === eras.length - 1 && <span className="ml-2 text-[12px] font-semibold text-text2">Now</span>}
              </span>
              <span className="text-[13px] text-textmut">since {shortDate(e.from)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ------------------------------ Monthly report ------------------------------ */

export function MonthlyPanel({ pick }: { pick: MonthlyPick | null }) {
  const tn = useMemo(() => (pick ? compareThenNow(pick.then.result, pick.now.result) : null), [pick]);
  if (!pick || !tn) {
    return (
      <section className={panel} aria-labelledby="month-h">
        <p className="eyebrow">Monthly report</p>
        <h2 id="month-h" className="font-display mt-1.5 text-[22px] font-semibold leading-[1.05] text-text">
          Your first report unlocks in three weeks.
        </h2>
        <p className="mt-2 text-[14px] leading-snug text-text2">
          Retest at least three weeks after a saved card and you get a recap: new PRs, score and percentile change, division and type.
        </p>
      </section>
    );
  }
  const label = monthLabel(pick.month) ?? 'This month';
  const thenR = tn.then;
  const nowR = tn.now;
  const prs = tn.lifts.filter((l) => l.delta > 0).length;
  const thenRung = rungName(rungFor(thenR.composite.strengthScore));
  const nowRung = rungName(rungFor(nowR.composite.strengthScore));
  const path = monthlyPath(pick);
  const stats: { k: string; v: string }[] = [
    { k: 'Score', v: signed(tn.scoreDelta) },
    { k: 'Percentile', v: `${topPercent(thenR.composite.overallPct)} → ${topPercent(nowR.composite.overallPct)}` },
    { k: 'Lifts up', v: `${prs} of ${tn.lifts.length}` },
    { k: 'Division', v: thenRung === nowRung ? nowRung : `${thenRung} → ${nowRung}` },
  ];
  return (
    <Link
      to={path}
      onClick={() => trackEvent('monthly_report_opened', { month: pick.month, score_delta: tn.scoreDelta, days: pick.days })}
      className="metal group block w-full rounded-3xl"
    >
      <div
        className="rounded-[23px] p-5"
        style={{ background: 'radial-gradient(90% 120% at 100% 0%, rgba(200,169,106,0.16), transparent 60%), linear-gradient(165deg, #151514, #0c0c0c)' }}
      >
        <p className="eyebrow" style={{ color: 'var(--color-gold)' }}>
          {label} report
        </p>
        <p className="font-display mt-1.5 text-[22px] font-semibold leading-[1.05] text-text">
          {tn.typeChanged && tn.thenType && tn.nowType
            ? `${ARCHETYPES[tn.thenType].name} to ${ARCHETYPES[tn.nowType].name}`
            : tn.direction === 'up'
              ? `${signed(tn.scoreDelta)} in ${pick.days} days`
              : tn.direction === 'down'
                ? 'A rebuilding month'
                : 'Held the line'}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
          {stats.map((s) => (
            <div key={s.k}>
              <dt className="text-[12px] text-textmut">{s.k}</dt>
              <dd className="tnum text-[15px] font-semibold text-text">{s.v}</dd>
            </div>
          ))}
        </dl>
        {tn.biggest && (
          <p className="mt-3 text-[14px] text-text2">
            Biggest jump: {LIFT_BY_ID[tn.biggest.id].name.toLowerCase()}, {tn.biggest.thenMax} → {tn.biggest.nowMax} {tn.unit}.
          </p>
        )}
        <span className="mt-4 inline-flex h-11 items-center rounded-full border border-[#4a453d] px-5 text-[15px] font-semibold text-text transition-colors group-hover:border-textmut">
          Play and share the report
        </span>
        <p className="mt-2 text-[12px] text-textmut">Compared with your card from {dateFmt(pick.then.t)}.</p>
      </div>
    </Link>
  );
}

/* --------------------------------- Simulator -------------------------------- */

/** The way into /simulate for the card on screen. */
export function SimulatorLink({ q, from }: { q: string; from: 'result' | 'me' }) {
  return (
    <Link
      to={`/simulate?${q}`}
      onClick={() => trackEvent('simulator_cta_clicked', { from })}
      className="flex w-full items-center gap-4 rounded-3xl border border-line bg-surface p-5 transition-colors hover:border-textmut"
    >
      <span className="min-w-0 flex-1">
        <span className="eyebrow block">Strength simulator</span>
        <span className="font-display mt-1.5 block text-[21px] font-semibold leading-[1.05] text-text">What would your next PR do?</span>
        <span className="mt-1.5 block text-[14px] leading-snug text-text2">Change any lift and watch your score, division and type move. No max needed.</span>
      </span>
      <span className="inline-flex h-11 shrink-0 items-center rounded-full border border-line px-5 text-[15px] font-semibold text-text">Try it</span>
    </Link>
  );
}
