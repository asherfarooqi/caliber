import { useEffect, useMemo, useRef, useState } from 'react';
import { SiteShell } from '../components/SiteShell';
import { Link } from '../components/Link';
import { TypeMark } from '../components/brand';
import { DivisionBadge, DivisionPanel, DnaPanel } from '../components/StrengthProfile';
import { primaryCls, secondaryCls } from '../components/ui';
import { ARCHETYPES, typeSlug } from '../data/archetypes';
import { LIFT_BY_ID, isScored } from '../data/standards';
import { decodeResult } from '../lib/share';
import { historyResults } from '../lib/history-results';
import { topLabel, type IronRankResult } from '../lib/result';
import { rungFor, rungName } from '../lib/divisions';
import { strengthDna } from '../lib/dna';
import { draftFrom, isChanged, plateStep, scaleDraft, simulate, type SimDraft } from '../lib/simulator';
import { signed } from '../lib/wrapped';
import { trackEvent } from '../lib/analytics';

/**
 * /simulate: change your lifts and bodyweight and watch the score, division,
 * percentile, type and Strength DNA move. Uses the card in the URL, else the
 * newest saved card. Nothing is saved or shared from here.
 */
export function Simulator({ onStart }: { onStart: () => void }) {
  const base = useMemo<IronRankResult | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return decodeResult(params) ?? historyResults()[0]?.result ?? null;
  }, []);

  if (!base) {
    return (
      <SiteShell tab="me">
        <section className="pt-12">
          <p className="eyebrow">Strength simulator</p>
          <h1 className="font-display mt-3 text-[46px] font-semibold leading-[0.98] text-text">What if you were stronger?</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-text2">
            Get your card first. Then move any lift up or down and see your score, division and type change, with no max-effort lift needed.
          </p>
          <button onClick={onStart} className={primaryCls + ' mt-8 h-[56px]'}>
            Get my type
          </button>
        </section>
      </SiteShell>
    );
  }
  return <SimulatorView base={base} />;
}

function SimulatorView({ base }: { base: IronRankResult }) {
  const unit = base.input.unit;
  const inc = plateStep(unit);
  const [draft, setDraft] = useState<SimDraft>(() => draftFrom(base));
  const sim = useMemo(() => simulate(base, draft), [base, draft]);
  const baseDna = useMemo(() => strengthDna(base), [base]);
  const changed = isChanged(base, draft);
  const tracked = useRef(false);

  useEffect(() => {
    trackEvent('simulator_viewed', { lifts: base.input.entries.length, score: base.composite.strengthScore });
  }, [base]);

  useEffect(() => {
    if (!changed || tracked.current) return;
    tracked.current = true;
    trackEvent('simulator_used', {});
  }, [changed]);

  const setWeight = (id: string, v: number) => setDraft((d) => ({ ...d, weights: { ...d.weights, [id]: Math.max(0, Math.round(v * 10) / 10) } }));
  const preset = (pct: number) => {
    setDraft(scaleDraft(base, pct));
    trackEvent('simulator_preset', { pct });
  };

  const scoreDelta = sim.composite.strengthScore - base.composite.strengthScore;
  const baseRung = rungFor(base.composite.strengthScore);
  const simRung = rungFor(sim.composite.strengthScore);
  const baseType = base.archetype?.id ?? null;
  const simType = sim.archetype?.id ?? null;
  const simA = simType ? ARCHETYPES[simType] : null;

  return (
    <SiteShell tab="me" mid>
      {/* Desktop: controls on the left, what they change on the right. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-x-12">
      <div>
      <section className="pt-8">
        <p className="eyebrow">Strength simulator</p>
        <h1 className="font-display mt-2 text-[37px] font-semibold leading-[0.98] text-text">What if?</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-text2">
          Move any lift and see what it would do to your score, division and type. Same reps, real scoring. Nothing here is saved or shared.
        </p>
      </section>

      {/* Outcome: stays in view while the steppers scroll. */}
      <section
        className="sticky top-14 z-20 mt-5 rounded-3xl border border-line bg-surface/95 p-5 backdrop-blur-md md:top-16"
        aria-live="polite"
        aria-label="Simulated result"
      >
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              {simA ? <TypeMark signature={simA.signature} color={simA.light} size={22} /> : <span className="h-[22px] w-[22px] rounded bg-line" />}
              {simA ? (
                <Link to={`/types/${typeSlug(simA.id)}`} className="font-display truncate text-[22px] font-semibold leading-none text-text hover:underline">
                  {simA.name}
                </Link>
              ) : (
                <span className="font-display text-[22px] font-semibold leading-none text-text">No type yet</span>
              )}
            </div>
            {simType !== baseType && (
              <p className="mt-1.5 text-[13px] font-semibold text-gold">New type, was {baseType ? ARCHETYPES[baseType].name : 'none'}</p>
            )}
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <DivisionBadge score={sim.composite.strengthScore} />
              {simRung.index !== baseRung.index && <span className="text-[12px] text-textmut">from {rungName(baseRung)}</span>}
            </div>
            <p className="mt-1.5 text-[13px] text-textmut">{topLabel(sim.composite.overallPct)} for your age and bodyweight</p>
          </div>
          <div className="tnum text-right">
            <p className="font-display text-[40px] font-semibold leading-none text-text">{sim.composite.strengthScore}</p>
            <p className={'mt-1 text-[14px] font-semibold ' + (scoreDelta > 0 ? 'text-gold' : 'text-textmut')}>
              {scoreDelta === 0 ? 'Your score' : `${signed(scoreDelta)} on ${base.composite.strengthScore}`}
            </p>
          </div>
        </div>
      </section>

      <section className="mt-5" aria-labelledby="sim-lifts">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="sim-lifts" className="sr-only">
            Your lifts
          </h2>
          {[5, 10, 20].map((p) => (
            <button key={p} onClick={() => preset(p)} className={secondaryCls + ' h-10 px-4 text-[14px]'}>
              +{p}% all
            </button>
          ))}
          <button
            onClick={() => setDraft(draftFrom(base))}
            disabled={!changed}
            className="ml-auto h-10 px-2 text-[14px] font-semibold text-textmut underline-offset-4 hover:text-text hover:underline disabled:opacity-40"
          >
            Reset
          </button>
        </div>

        <ul className="mt-3 border-t border-line">
          {base.input.entries.map((e) => {
            const meta = LIFT_BY_ID[e.id];
            if (!meta) return null;
            const was = draftFrom(base).weights[e.id];
            const v = draft.weights[e.id] ?? was;
            const pct = sim.lifts.find((l) => l.id === e.id)?.percentile;
            return (
              <li key={e.id} className="flex items-center gap-3 border-b border-line py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-text">{meta.name}</p>
                  <p className="text-[13px] text-textmut">
                    {e.reps > 1 ? `${e.reps} reps` : 'Single'}
                    {meta.perHand ? ' · per dumbbell' : ''}
                    {isScored(e.id) && pct !== undefined ? ` · ${topLabel(pct).toLowerCase()}` : ' · tracked'}
                    {Math.abs(v - was) > 0.05 && <span className="font-semibold text-text2"> · {signed(Math.round((v - was) * 10) / 10)} {unit}</span>}
                  </p>
                </div>
                <Stepper
                  value={v}
                  unit={unit}
                  step={inc}
                  label={meta.name}
                  onChange={(n) => setWeight(e.id, n)}
                />
              </li>
            );
          })}
          <li className="flex items-center gap-3 border-b border-line py-3.5">
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-text">Bodyweight</p>
              <p className="text-[13px] text-textmut">Lighter at the same lifts ranks higher</p>
            </div>
            <Stepper
              value={draft.bodyweight}
              unit={unit}
              step={unit === 'kg' ? 1 : 2}
              label="Bodyweight"
              onChange={(n) => setDraft((d) => ({ ...d, bodyweight: Math.max(1, Math.round(n * 10) / 10) }))}
            />
          </li>
        </ul>
      </section>

      </div>

      <div className="lg:pt-8">
      <div className="mt-6 flex flex-col gap-4 lg:mt-0">
        <DnaPanel result={sim} compare={changed ? baseDna : undefined} source="sim" />
        <DivisionPanel result={sim} source="sim" />
      </div>

      <p className="mt-6 text-[13px] leading-snug text-textmut">
        Once you change a lift, the tick on each DNA bar marks where you are now. Estimated maxes use the same formula as your card, so a heavier set at the same reps is all
        it takes.
      </p>
      <div className="mt-5 flex gap-2">
        <Link to="/me" className={secondaryCls + ' h-[48px] flex-1'}>
          Back to my profile
        </Link>
      </div>
      </div>
      </div>
    </SiteShell>
  );
}

function Stepper({ value, unit, step, label, onChange }: { value: number; unit: string; step: number; label: string; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const btn =
    'inline-flex h-10 w-10 items-center justify-center rounded-sm border border-line text-[20px] font-semibold text-text transition-colors hover:border-textmut active:scale-95';
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <button aria-label={`${label}: ${step} ${unit} less`} className={btn} onClick={() => onChange(Math.max(0, value - step))}>
        −
      </button>
      <label className="relative">
        <span className="sr-only">
          {label}, {unit}
        </span>
        <input
          inputMode="decimal"
          value={text}
          onChange={(ev) => {
            setText(ev.target.value);
            const n = Number(ev.target.value.replace(',', '.'));
            if (Number.isFinite(n) && n > 0) onChange(n);
          }}
          onBlur={() => setText(String(value))}
          className="tnum h-10 w-[76px] rounded-xl border border-line bg-raised pr-7 text-right text-[16px] font-semibold text-text outline-none focus:border-textmut"
        />
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-textmut">{unit}</span>
      </label>
      <button aria-label={`${label}: ${step} ${unit} more`} className={btn} onClick={() => onChange(value + step)}>
        +
      </button>
    </div>
  );
}
