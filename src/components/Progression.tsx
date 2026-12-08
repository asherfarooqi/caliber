import { useMemo, useState } from 'react';
import { ARCHETYPES, typeSlug } from '../data/archetypes';
import { rankUpSentence, type IronRankResult } from '../lib/result';
import { everyLiftRoad, liftList, regionRoads, roadSentence, roadToTypes, type RoadStep } from '../lib/road';
import { earnedClubs, nextClubs } from '../lib/clubs';
import { downloadIcs, readGoal, retestIcs, saveGoal } from '../lib/goal';
import { trackEvent } from '../lib/analytics';
import { shareOrigin } from '../config';
import { LIFT_BY_ID } from '../data/standards';
import { Link } from './Link';
import { TypeMark } from './brand';

/**
 * "Road to your next type": the cheapest single-lift change that flips the
 * classifier, found by re-scoring (lib/road). Plus the next tier and a
 * calendar nudge to re-test. Saved goals live on this device only.
 */
export function RoadToType({ result, source }: { result: IronRankResult; source: 'result' | 'me' }) {
  const steps = useMemo(() => roadToTypes(result), [result]);
  const allRoundRaw = useMemo(() => everyLiftRoad(result), [result]);
  // Half-body routes only when they reach a type no single lift does.
  const regions = useMemo(
    () => regionRoads(result).filter((r) => !steps.some((s) => s.target === r.target)),
    [result, steps],
  );
  // The all-round line only when it says something the others don't.
  const allRound = allRoundRaw && !regions.some((r) => r.target === allRoundRaw.target) && !steps.some((s) => s.target === allRoundRaw.target) ? allRoundRaw : null;
  const rankUp = rankUpSentence(result);
  const [goal, setGoal] = useState(readGoal);

  if (!result.archetype) return null;
  if (steps.length === 0 && regions.length === 0 && !allRound && !rankUp) return null;

  const isGoal = (s: RoadStep) => !!goal && goal.target === s.target && goal.lift === s.lift && goal.newWeight === s.newWeight;

  const setAsGoal = (s: RoadStep) => {
    const g = {
      target: s.target,
      lift: s.lift,
      newWeight: s.newWeight,
      reps: s.reps,
      unit: s.unit,
      fromType: result.archetype?.id ?? null,
      fromScore: result.composite.strengthScore,
      t: Date.now(),
    };
    saveGoal(g);
    setGoal(g);
    trackEvent('goal_saved', { target: ARCHETYPES[s.target].name, lift: LIFT_BY_ID[s.lift].name, delta: s.delta, source });
  };

  const remind = () => {
    const g = goal ?? (steps[0] ? { target: steps[0].target, lift: steps[0].lift, newWeight: steps[0].newWeight, reps: steps[0].reps, unit: steps[0].unit } : null);
    const title = g ? `Re-test on Caliber: road to ${ARCHETYPES[g.target].name}` : 'Re-test on Caliber';
    const details = g
      ? `Goal: ${LIFT_BY_ID[g.lift].name} ${g.newWeight} ${g.unit} for ${g.reps} rep${g.reps > 1 ? 's' : ''}.`
      : 'Six weeks since your last card. See what changed.';
    downloadIcs(retestIcs(title, details, `${shareOrigin()}/test`));
    trackEvent('retest_reminder_added', { has_goal: !!g, source });
  };

  return (
    <section className="w-full rounded-3xl border border-line bg-surface p-5" aria-labelledby={`road-${source}`}>
      <h2 id={`road-${source}`} className="font-display text-[32px] font-extrabold uppercase leading-none text-text">
        Road to your next type
      </h2>
      <p className="mt-2 text-[14px] text-textmut">
        {steps.length > 0 ? 'Same reps, one lift heavier.' : 'Same reps, heavier weights.'} Worked out by rescoring you, not guessed.
      </p>

      {steps.length > 0 && (
        <ul className="mt-4 flex flex-col">
          {steps.map((s) => {
            const t = ARCHETYPES[s.target];
            const saved = isGoal(s);
            return (
              <li key={`${s.target}-${s.lift}`} className="flex items-start gap-3 border-t border-line py-4">
                <TypeMark signature={t.signature} color={t.color} size={26} style={{ marginTop: 2, flexShrink: 0 }} />
                <div className="min-w-0 flex-1">
                  <Link to={`/types/${typeSlug(t.id)}`} className="font-display text-[26px] font-extrabold uppercase leading-none text-text hover:underline">
                    {t.name}
                  </Link>
                  <p className="mt-1.5 text-[14px] leading-snug text-text2">{roadSentence(s)}.</p>
                </div>
                <button
                  onClick={() => setAsGoal(s)}
                  aria-pressed={saved}
                  className={
                    'shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors ' +
                    (saved ? 'border-accent bg-accent text-ink' : 'border-line text-text2 hover:border-textmut hover:text-text')
                  }
                >
                  {saved ? 'My goal' : 'Set goal'}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {regions.map((r) => {
        const t = ARCHETYPES[r.target];
        return (
          <div key={r.region} className="flex items-start gap-3 border-t border-line py-4">
            <TypeMark signature={t.signature} color={t.color} size={26} style={{ marginTop: 2, flexShrink: 0 }} />
            <div className="min-w-0 flex-1">
              <Link to={`/types/${typeSlug(t.id)}`} className="font-display text-[26px] font-extrabold uppercase leading-none text-text hover:underline">
                {t.name}
              </Link>
              <p className="mt-1.5 text-[14px] leading-snug text-text2">
                Add {r.percent}% to your {liftList(r.lifts)}.
              </p>
            </div>
          </div>
        );
      })}

      {allRound && (
        <p className="border-t border-line py-4 text-[14px] leading-snug text-text2">
          <span className="font-semibold text-text">All-round:</span> add {allRound.percent}% to every lift and you're{' '}
          <Link to={`/types/${typeSlug(allRound.target)}`} className="font-semibold text-text underline-offset-4 hover:underline">
            {ARCHETYPES[allRound.target].name}
          </Link>
          .
        </p>
      )}

      {rankUp && (
        <p className="border-t border-line py-4 text-[14px] leading-snug text-text2">
          <span className="font-semibold text-text">Next tier:</span> {rankUp}
        </p>
      )}

      <button
        onClick={remind}
        className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line text-[14px] font-semibold text-text transition-colors hover:border-textmut"
      >
        <CalendarIcon /> Remind me to re-test in 6 weeks
      </button>
    </section>
  );
}

/** Earned clubs as stamps, then the closest ones with progress. */
export function ClubsPanel({ result }: { result: IronRankResult }) {
  const earned = useMemo(() => earnedClubs(result.input), [result]);
  const next = useMemo(() => nextClubs(result.input), [result]);
  if (earned.length === 0 && next.length === 0) return null;
  return (
    <section className="w-full rounded-3xl border border-line bg-surface p-5" aria-label="Clubs">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-[32px] font-extrabold uppercase leading-none text-text">Clubs</h2>
        <Link to="/standards/1000-lb-club" className="text-[13px] font-semibold text-textmut hover:text-text">
          Plate math
        </Link>
      </div>
      {earned.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Earned">
          {earned.map((c) => (
            <li key={c.id} className="rounded-md border-[1.5px] border-text px-2 py-1 text-[12px] font-bold uppercase tracking-[0.05em] text-text" title={c.detail}>
              {c.label}
            </li>
          ))}
        </ul>
      )}
      {next.length > 0 && (
        <ul className="mt-4 flex flex-col gap-3" aria-label="Next up">
          {next.map((c) => (
            <li key={c.id}>
              <div className="flex items-baseline justify-between gap-3 text-[14px]">
                <span className="font-semibold text-text">{c.label}</span>
                <span className="tnum text-[13px] text-textmut">{c.detail}</span>
              </div>
              <div className="mt-1.5 h-[6px] w-full overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-text2" style={{ width: `${Math.round(c.progress * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-[12px] leading-snug text-textmut">
        Totals and bodyweight multiples use your estimated max. Plate counts use the weight on the bar.
      </p>
    </section>
  );
}

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
