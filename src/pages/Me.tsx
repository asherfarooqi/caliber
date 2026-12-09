import { useEffect, useMemo, useState } from 'react';
import { SiteShell } from '../components/SiteShell';
import { ResultCard, CARD_WIDTH } from '../components/ResultCard';
import { FitWidth } from '../components/FitWidth';
import { Link } from '../components/Link';
import { TypeMark, typeBlock } from '../components/brand';
import { RoadToType, ClubsPanel } from '../components/Progression';
import { WrappedBand } from '../components/WrappedBand';
import {
  DivisionBadge,
  DivisionPanel,
  DnaPanel,
  LadderStrip,
  MonthlyPanel,
  RecordsPanel,
  ScoreChart,
  SimulatorLink,
  TypeTimeline,
} from '../components/StrengthProfile';
import { monthlyPick, ownCards, peakScore, personalRecords, progression, typeEras } from '../lib/profile';
import { clearLastWrapped } from '../lib/season';
import { ARCHETYPES, typeSlug } from '../data/archetypes';
import { LIFT_BY_ID } from '../data/standards';
import { historyResults } from '../lib/history-results';
import { clearHistory } from '../lib/history';
import { clearGoal, readGoal } from '../lib/goal';
import { topLabel, topPercent } from '../lib/result';
import { encodeResult } from '../lib/share';
import { trackEvent } from '../lib/analytics';
import { goToQuiz } from '../lib/nav';
import { navigate } from '../lib/router';
import { persist, stateFromInput } from '../state/quizReducer';
import { primaryCls, secondaryCls } from '../components/ui';
import { AccountPanel } from '../components/AccountPanel';
import { ACCOUNTS_ENABLED, useAccount } from '../lib/account-lite';

const signedNum = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '±0');
const dateFmt = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

/**
 * /me: your card, kept on this device, and synced if you choose to sign in. The latest card, the road
 * to your next type, clubs, your saved goal, and every past card with the
 * score change between them.
 */
export function Me({ onStart }: { onStart: () => void }) {
  const [version, setVersion] = useState(0);
  const acct = useAccount();
  // dataVersion bumps when a sync brings in cards from another device.
  const list = useMemo(() => historyResults(), [version, acct.dataVersion]);
  const [goal, setGoal] = useState(readGoal);
  useEffect(() => setGoal(readGoal()), [acct.dataVersion]);
  const signedIn = acct.status === 'signed-in';
  const latest = list[0];
  const own = useMemo(() => ownCards(list), [list]);
  const points = useMemo(() => progression(own), [own]);
  const eras = useMemo(() => typeEras(points), [points]);
  const records = useMemo(() => personalRecords(own), [own]);
  const pick = useMemo(() => monthlyPick(own), [own]);
  const peak = peakScore(points);

  useEffect(() => {
    trackEvent('me_viewed', { cards: list.length, has_goal: !!goal });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!latest) {
    return (
      <SiteShell tab="me">
        <section className="pt-12 text-left">
          <p className="eyebrow">My profile</p>
          <h1 className="font-display mt-3 text-[56px] font-semibold leading-[0.98] text-text">No card yet</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-text2">
            {ACCOUNTS_ENABLED
              ? 'Get your type and it shows up here, with the road to your next one. No account needed. Already have one? Sign in below.'
              : 'Your cards live here, on this device. No account. Get your type and it shows up here, with the road to your next one.'}
          </p>
          <button onClick={onStart} className={primaryCls + ' mt-8 h-[56px]'}>
            Get my type
          </button>
        </section>
        <div className="mt-10">
          <AccountPanel cards={0} />
        </div>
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
    <SiteShell tab="me" mid>
      {/* Desktop: who you are + your card on the left, the detail on the right. */}
      <div className="lg:grid lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start lg:gap-x-12">
      <div>
      <section className="pt-8">
        <p className="eyebrow">
          My profile · {points.length > 1 ? `since ${dateFmt(points[0].t)}` : dateFmt(latest.t)}
        </p>
        <h1 className="font-display mt-2 text-[45px] font-semibold leading-[0.98] text-text">
          {arch ? arch.name : topLabel(r.composite.overallPct)}
        </h1>
        <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-text2">
          <DivisionBadge score={r.composite.strengthScore} />
          <span>{topLabel(r.composite.overallPct)} for your age and bodyweight</span>
        </p>
        <div className="mt-3">
          <LadderStrip score={r.composite.strengthScore} />
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-3 border-y border-line py-4">
          <div>
            <dt className="text-[12px] text-textmut">Strength Score</dt>
            <dd className="tnum font-display mt-1 text-[24px] font-semibold leading-none text-text">{r.composite.strengthScore}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-textmut">{points.length > 1 ? 'Since first card' : 'Cards'}</dt>
            <dd className="tnum font-display mt-1 text-[24px] font-semibold leading-none text-text">
              {points.length > 1 ? signedNum(r.composite.strengthScore - points[0].score) : own.length}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-textmut">Peak</dt>
            <dd className="tnum font-display mt-1 text-[24px] font-semibold leading-none text-text">{peak ? peak.score : r.composite.strengthScore}</dd>
          </div>
        </dl>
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
        <section className="mt-6 flex items-start gap-3 rounded-3xl p-5" style={typeBlock(ARCHETYPES[goal.target].color, ARCHETYPES[goal.target].deep)}>
          <TypeMark signature={ARCHETYPES[goal.target].signature} size={26} color="currentColor" style={{ marginTop: 2, flexShrink: 0, opacity: 0.92 }} />
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] opacity-70">My goal</p>
            <p className="font-display mt-1 text-[27px] font-semibold leading-none">Road to {ARCHETYPES[goal.target].name}</p>
            <p className="mt-1.5 text-[14px] opacity-85">
              {LIFT_BY_ID[goal.lift].name}: {goal.newWeight} {goal.unit} for {goal.reps} rep{goal.reps > 1 ? 's' : ''}. Set {dateFmt(goal.t)}.
            </p>
          </div>
          <button
            onClick={() => {
              clearGoal();
              setGoal(null);
              trackEvent('goal_cleared', {});
            }}
            className="shrink-0 text-[13px] font-semibold underline-offset-4 opacity-75 hover:underline"
          >
            Clear
          </button>
        </section>
      )}

      {ACCOUNTS_ENABLED && (
        <div className="mt-6">
          <AccountPanel cards={list.length} />
        </div>
      )}

      </div>

      <div className="lg:pt-8">
      {points.length > 1 && (
        <section className="mt-6 w-full rounded-3xl lg:mt-0 border border-line bg-surface p-5" aria-labelledby="progress-h">
          <h2 id="progress-h" className="font-display text-[26px] font-semibold leading-none text-text">
            Progress
          </h2>
          <p className="mt-2 text-[14px] text-textmut">
            {points.length} cards · Strength Score over time, division lines behind it.
          </p>
          <ScoreChart points={points} />
          <TypeTimeline eras={eras} />
        </section>
      )}

      <div className="mt-6 flex flex-col gap-4">
        <MonthlyPanel pick={pick} />
        <DivisionPanel result={r} source="me" />
        <DnaPanel result={r} source="me" />
        <SimulatorLink q={latest.q} from="me" />
        {ACCOUNTS_ENABLED && (
          <Link
            to="/leagues"
            onClick={() => trackEvent('leagues_cta_clicked', { from: 'me' })}
            className="flex w-full items-center gap-4 rounded-3xl border border-line bg-surface p-5 transition-colors hover:border-textmut"
          >
            <span className="min-w-0 flex-1">
              <span className="eyebrow block">Private leagues</span>
              <span className="font-display mt-1.5 block text-[21px] font-semibold leading-[1.05] text-text">Rank your crew, gym or team</span>
              <span className="mt-1.5 block text-[14px] leading-snug text-text2">Invite-only boards built from everyone's real cards.</span>
            </span>
            <span className="inline-flex h-11 shrink-0 items-center rounded-sm border border-line px-5 text-[15px] font-semibold text-text">Open</span>
          </Link>
        )}
        <RecordsPanel records={records} />
        <WrappedBand from="me" nowQ={latest.q} />
        <RoadToType result={r} source="me" />
        <ClubsPanel result={r} />
      </div>

      <section className="mt-10" aria-labelledby="history-h">
        <h2 id="history-h" className="font-display text-[32px] font-semibold leading-none text-text">
          History
        </h2>
        <p className="mt-2 text-[14px] text-textmut">{signedIn ? 'Synced to your account.' : 'Saved on this device only.'}</p>
        <ol className="mt-4 border-t border-line">
          {list.map((h, i) => {
            const a = h.result.archetype ? ARCHETYPES[h.result.archetype.id] : null;
            const prev = list[i + 1];
            const delta = prev ? h.result.composite.strengthScore - prev.result.composite.strengthScore : null;
            return (
              <li key={h.q + h.t} className="border-b border-line">
                <Link to={`/r?${h.q}`} className="flex items-center gap-3 py-4">
                  {a ? <TypeMark signature={a.signature} color={a.light} size={22} /> : <span className="h-[22px] w-[22px] rounded bg-line" />}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold text-text">{a ? a.name : 'No type yet'}</span>
                    <span className="block text-[13px] text-textmut">
                      {dateFmt(h.t)} · {topPercent(h.result.composite.overallPct)}
                    </span>
                  </span>
                  <span className="tnum text-right">
                    <span className="font-display block text-[23px] font-semibold leading-none text-text">{h.result.composite.strengthScore}</span>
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
              if (!window.confirm(signedIn ? 'Remove every saved card from this device and your account?' : 'Remove every saved card from this device?')) return;
              clearHistory();
              clearGoal();
              clearLastWrapped();
              setGoal(null);
              setVersion((v) => v + 1);
              trackEvent('history_cleared', {});
              navigate('/me', { replace: true });
            }}
            className="text-[13px] text-textmut underline-offset-4 hover:text-text hover:underline"
          >
            {signedIn ? 'Clear my cards' : 'Clear this device'}
          </button>
        </div>
      </section>
      </div>
      </div>
    </SiteShell>
  );
}
