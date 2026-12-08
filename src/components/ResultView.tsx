import { useEffect, useMemo, useRef } from 'react';
import { rankUpSentence, type IronRankResult } from '../lib/result';
import { ARCHETYPES } from '../data/archetypes';
import { POP_LABEL, type Population } from '../data/standards';
import { trackEvent } from '../lib/analytics';
import { shareEventProps } from '../lib/analytics-result';
import { ResultCard, CARD_WIDTH } from './ResultCard';
import { HeadToHead } from './HeadToHead';
import { ShareActions } from './ShareActions';
import { FitWidth } from './FitWidth';

const POP_OPTIONS: { value: Population; label: string }[] = [
  { value: 'general', label: 'Everyone' },
  { value: 'gym', label: 'Lifters' },
  { value: 'serious', label: 'Serious' },
];

/**
 * Result screen. Hierarchy: the card (identity) → share → "what does it mean"
 * → what's next. Statistics live on the card; the page below it explains and
 * invites, it doesn't pile on more numbers.
 */
export function ResultView({
  result,
  onStartOver,
  onEdit,
  onPopulationChange,
  opponent = null,
  animate = true,
  viewer,
}: {
  result: IronRankResult;
  onStartOver: () => void;
  onEdit?: () => void;
  onPopulationChange?: (p: Population) => void;
  opponent?: IronRankResult | null;
  animate?: boolean;
  /** Someone else's link: read-only, with a "find yours" CTA instead of sharing. */
  viewer?: { onFindMine: () => void };
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const h2hRef = useRef<HTMLDivElement>(null);
  const heroRef = opponent ? h2hRef : cardRef;
  const arch = result.archetype ? ARCHETYPES[result.archetype.id] : null;
  const rankUp = rankUpSentence(result);
  // Resolves once the reveal animation has finished, so exports never capture
  // a half-rolled name or a mid-count score. Head-to-heads don't animate.
  const settledRef = useSettledGate(result, !opponent && animate);

  const firedH2H = useRef(false);
  useEffect(() => {
    if (opponent && !firedH2H.current) {
      firedH2H.current = true;
      trackEvent('head_to_head_generated', {
        ...shareEventProps(result),
        outcome:
          result.composite.strengthScore > opponent.composite.strengthScore
            ? 'win'
            : result.composite.strengthScore < opponent.composite.strengthScore
              ? 'lose'
              : 'tie',
      });
    }
  }, [opponent, result]);

  const rankAgain = () => {
    trackEvent('rank_again_clicked', {
      previous_archetype: arch ? arch.name : 'none',
      previous_strength_score: result.composite.strengthScore,
    });
    onStartOver();
  };

  const setPop = (p: Population) => {
    if (p === result.input.population || !onPopulationChange) return;
    trackEvent('population_changed', { from: result.input.population, to: p, ...shareEventProps(result) });
    onPopulationChange(p);
  };

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <FitWidth width={CARD_WIDTH}>
        {opponent ? (
          <HeadToHead
            ref={h2hRef}
            you={result}
            them={opponent}
            labels={viewer ? ['Accepted', 'Challenger'] : undefined}
          />
        ) : (
          <ResultCard ref={cardRef} result={result} animate={animate} onSettled={settledRef.current.resolve} />
        )}
      </FitWidth>

      {/* Comparison group — a toggle here instead of a whole quiz screen. */}
      {!opponent && onPopulationChange && (
        <div className="w-full">
          <div className="flex items-baseline justify-between">
            <p className="font-mono text-[11px] uppercase tracking-wide text-textmut">Ranked against</p>
            <p className="text-[12px] text-textmut">{POP_LABEL[result.input.population]}</p>
          </div>
          <div role="radiogroup" aria-label="Compare me against" className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl border border-line bg-surface p-1">
            {POP_OPTIONS.map((o) => {
              const on = o.value === result.input.population;
              return (
                <button
                  key={o.value}
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPop(o.value)}
                  className={
                    'rounded-lg py-2 text-[13px] font-semibold transition-colors ' +
                    (on ? 'bg-raised text-text' : 'text-textmut hover:text-text')
                  }
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {viewer ? (
        <div className="w-full">
          <button
            onClick={viewer.onFindMine}
            className="font-display flex w-full items-center justify-center rounded-xl bg-accent px-5 text-[17px] font-black tracking-tight text-[#0E0F12] transition-colors hover:bg-[#ff8a45]"
            style={{ minHeight: 56 }}
          >
            Find my type → compare
          </button>
          <p className="mt-2 text-center text-[13px] text-text2">Free · No signup · Two quick screens</p>
        </div>
      ) : (
        <ShareActions result={result} cardRef={heroRef} opponent={opponent} ready={settledRef.current.promise} />
      )}

      {!(viewer && opponent) && (rankUp || arch) && (
        <section className="flex w-full flex-col gap-3" aria-label="What your result means">
          {arch && (
            <>
              <p className="text-[15px] leading-relaxed text-text2">{arch.description}</p>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 border-y border-line py-3">
                <dt className="font-mono text-[10px] uppercase tracking-wide" style={{ color: arch.color }}>
                  Flex
                </dt>
                <dt className="font-mono text-[10px] uppercase tracking-wide text-textmut">Flaw</dt>
                <dd className="text-[13px] leading-snug text-text">{arch.flex}</dd>
                <dd className="text-[13px] leading-snug text-text2">{arch.flaw}</dd>
              </dl>
              <p className="text-[13px] text-text2">
                Natural rival:{' '}
                <span className="font-semibold" style={{ color: ARCHETYPES[arch.rival].color }}>
                  {ARCHETYPES[arch.rival].name}
                </span>
                {viewer ? '.' : ' — challenge one.'}
              </p>
            </>
          )}
          {rankUp && !viewer && (
            <p className="text-[13px] leading-snug text-text2">
              <span className="font-bold text-accent">Next rank-up · </span>
              {rankUp}
            </p>
          )}
        </section>
      )}

      <details className="w-full rounded-xl border border-line bg-surface px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-text2 marker:text-accent">
          How is this calculated?
        </summary>
        <div className="mt-2 flex flex-col gap-2 text-[13px] leading-relaxed text-text2">
          <p>
            Each set becomes an estimated one-rep max (Epley formula), divided by your bodyweight,
            then age-adjusted toward peak-age strength. That ratio is placed on published
            bodyweight strength standards for your sex to get a percentile per lift.
          </p>
          <p>
            Your headline percentile is the average across your ranked lifts; the Strength Score
            is that percentile × 10 (0–1000). Tiers: Novice from the 20th percentile, Intermediate
            50th, Advanced 80th, Elite 95th, World Class 99th.
          </p>
          <p>
            Your type comes from compound lifts only: how your upper-body lifts compare with your
            lower-body lifts, and whether one lift stands far above the rest.
          </p>
        </div>
      </details>

      <div className="flex w-full items-center justify-center gap-6 pt-1">
        {viewer && (
          <button
            onClick={viewer.onFindMine}
            className="text-[15px] text-text2 underline-offset-4 transition-colors hover:text-text hover:underline"
          >
            Find my own type
          </button>
        )}
        {onEdit && (
          <button
            onClick={onEdit}
            className="text-[15px] text-text2 underline-offset-4 transition-colors hover:text-text hover:underline"
          >
            ✎ Edit my lifts
          </button>
        )}
        {!viewer && <button
          onClick={rankAgain}
          className="text-[15px] text-textmut underline-offset-4 transition-colors hover:text-text hover:underline"
        >
          ↺ Start over
        </button>}
      </div>
    </div>
  );
}

export interface SettledGate {
  promise: Promise<void>;
  resolve: () => void;
}

/** A fresh promise per result; resolved by the card when its reveal finishes. */
function useSettledGate(result: IronRankResult, waits: boolean): { current: SettledGate } {
  const gate = useMemo<SettledGate>(() => {
    let resolve = () => {};
    const promise = new Promise<void>((r) => (resolve = r));
    if (!waits) resolve();
    return { promise, resolve };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, waits]);
  return { current: gate };
}
