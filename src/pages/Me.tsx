import { useEffect, useMemo, useState } from 'react';
import { SiteShell } from '../components/SiteShell';
import { ResultCard, CARD_WIDTH } from '../components/ResultCard';
import { FitWidth } from '../components/FitWidth';
import { Link } from '../components/Link';
import { TypeMark } from '../components/brand';
import { RoadToType, ClubsPanel } from '../components/Progression';
import { ARCHETYPES, typeSlug } from '../data/archetypes';
import { LIFT_BY_ID } from '../data/standards';
import { historyResults } from '../lib/history-results';
import { clearHistory } from '../lib/history';
import { clearGoal, readGoal } from '../lib/goal';
import { topPercent } from '../lib/result';
import { encodeResult } from '../lib/share';
import { trackEvent } from '../lib/analytics';
import { goToQuiz } from '../lib/nav';
import { navigate } from '../lib/router';
import { persist, stateFromInput } from '../state/quizReducer';
import { primaryCls, secondaryCls } from '../components/ui';

const dateFmt = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

/**
 * /me: your card, kept on this device (no account). The latest card, the road
 * to your next type, clubs, your saved goal, and every past card with the
 * score change between them.
 */
export function Me({ onStart }: { onStart: () => void }) {
  const [version, setVersion] = useState(0);
  const list = useMemo(() => historyResults(), [version]);
  const [goal, setGoal] = useState(readGoal);
  const latest = list[0];

  useEffect(() => {
    trackEvent('me_viewed', { cards: list.length, has_goal: !!goal });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!latest) {
    return (
      <SiteShell tab="me">
        <section className="pt-12 text-left">
          <p className="eyebrow">My card</p>
          <h1 className="font-display mt-3 text-[64px] font-extrabold uppercase leading-[0.86] text-text">No card yet</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-text2">
            Your cards live here, on this device. No account. Get your type and it shows up here, with the road to
            your next one.
          </p>
          <button onClick={onStart} className={primaryCls + ' mt-8 h-[56px]'}>
            Get my type
          </button>
        </section>
      </SiteShell>
    );
  }

  const r = latest.result;
  const arch = r.archetype ? ARCHETYPES[r.archetype.id] : null;

  const retest = () => {
    trackEvent('retest_clicked', { from: 'me', previous_strength_score: r.composite.strengthScore });
    persist(stateFromInput(r.input));
    goToQuiz(1);
  };

  return (
    <SiteShell tab="me">
      <section className="pt-8">
        <p className="eyebrow">My card · {dateFmt(latest.t)}</p>
        <h1 className="font-display mt-2 text-[52px] font-extrabold uppercase leading-[0.86] text-text">
          {arch ? arch.name : topPercent(r.composite.overallPct)}
        </h1>
      </section>

      <div className="mt-6">
        <FitWidth width={CARD_WIDTH}>
          <ResultCard result={r} animate={false} />
        </FitWidth>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button onClick={retest} className={primaryCls + ' h-[52px]'}>
          Retest
        </button>
        <Link to={`/r?${encodeResult(r)}`} className={secondaryCls + ' h-[52px]'}>
          Share card
        </Link>
      </div>

      {goal && (
        <section className="mt-6 flex items-start gap-3 rounded-3xl bg-text p-5 text-ink">
          <TypeMark signature={ARCHETYPES[goal.target].signature} size={28} color="#0B0B0C" style={{ marginTop: 2, flexShrink: 0 }} />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink/65">My goal</p>
            <p className="font-display mt-1 text-[28px] font-extrabold uppercase leading-none">Road to {ARCHETYPES[goal.target].name}</p>
            <p className="mt-1.5 text-[14px] text-ink/80">
              {LIFT_BY_ID[goal.lift].name}: {goal.newWeight} {goal.unit} for {goal.reps} rep{goal.reps > 1 ? 's' : ''}. Set {dateFmt(goal.t)}.
            </p>
          </div>
          <button
            onClick={() => {
              clearGoal();
              setGoal(null);
              trackEvent('goal_cleared', {});
            }}
            className="shrink-0 text-[13px] font-semibold text-ink/65 underline-offset-4 hover:underline"
          >
            Clear
          </button>
        </section>
      )}

      <div className="mt-6 flex flex-col gap-4">
        <RoadToType result={r} source="me" />
        <ClubsPanel result={r} />
      </div>

      <section className="mt-10" aria-labelledby="history-h">
        <h2 id="history-h" className="font-display text-[32px] font-extrabold uppercase leading-none text-text">
          History
        </h2>
        <p className="mt-2 text-[14px] text-textmut">Saved on this device only.</p>
        <ol className="mt-4 border-t border-line">
          {list.map((h, i) => {
            const a = h.result.archetype ? ARCHETYPES[h.result.archetype.id] : null;
            const prev = list[i + 1];
            const delta = prev ? h.result.composite.strengthScore - prev.result.composite.strengthScore : null;
            return (
              <li key={h.q + h.t} className="border-b border-line">
                <Link to={`/r?${h.q}`} className="flex items-center gap-3 py-4">
                  {a ? <TypeMark signature={a.signature} color={a.color} size={22} /> : <span className="h-[22px] w-[22px] rounded bg-line" />}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold text-text">{a ? a.name : 'No type yet'}</span>
                    <span className="block text-[13px] text-textmut">
                      {dateFmt(h.t)} · {topPercent(h.result.composite.overallPct)}
                    </span>
                  </span>
                  <span className="tnum text-right">
                    <span className="font-display block text-[24px] font-bold leading-none text-text">{h.result.composite.strengthScore}</span>
                    {delta !== null && delta !== 0 && (
                      <span className={'block text-[12px] font-semibold ' + (delta > 0 ? 'text-text2' : 'text-textmut')}>
                        {delta > 0 ? '+' : ''}
                        {delta}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          {arch && (
            <Link to={`/types/${typeSlug(arch.id)}`} className="text-[14px] font-semibold text-text2 hover:text-text">
              About {arch.name}
            </Link>
          )}
          <button
            onClick={() => {
              if (!window.confirm('Remove every saved card from this device?')) return;
              clearHistory();
              clearGoal();
              setGoal(null);
              setVersion((v) => v + 1);
              trackEvent('history_cleared', {});
              navigate('/me', { replace: true });
            }}
            className="text-[13px] text-textmut underline-offset-4 hover:text-text hover:underline"
          >
            Clear this device
          </button>
        </div>
      </section>
    </SiteShell>
  );
}
