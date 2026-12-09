import { useEffect, useMemo, useRef } from 'react';
import { type IronRankResult } from '../lib/result';
import { ARCHETYPES, typeSlug, withArticle } from '../data/archetypes';
import { POP_LABEL, type Population } from '../data/standards';
import { trackEvent } from '../lib/analytics';
import { shareEventProps } from '../lib/analytics-result';
import { ResultCard, CARD_WIDTH } from './ResultCard';
import { HeadToHead } from './HeadToHead';
import { ShareActions } from './ShareActions';
import { FitWidth } from './FitWidth';
import { RoadToType, ClubsPanel } from './Progression';
import { WrappedBand } from './WrappedBand';
import { DivisionPanel, DnaPanel, SimulatorLink } from './StrengthProfile';
import { AccountNudge } from './AccountNudge';
import { encodeResult } from '../lib/share';
import { Link } from './Link';
import { TypeMark } from './brand';
import { primaryCls } from './ui';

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
    <div className="flex w-full flex-col items-center gap-6 lg:grid lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start lg:gap-x-12">
      {/* Desktop: the card and its actions on the left, the breakdown on the
          right. One column on phones. */}
      <div className="flex w-full flex-col items-center gap-6">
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

      {viewer ? (
        <div className="w-full">
          <button onClick={viewer.onFindMine} className={primaryCls} style={{ minHeight: 56 }}>
            Get my type and compare
          </button>
          <p className="mt-2 text-center text-[13px] text-textmut">Free. No signup. Two quick screens.</p>
        </div>
      ) : (
        <ShareActions result={result} cardRef={heroRef} opponent={opponent} ready={settledRef.current.promise} />
      )}

      {/* Comparison group: a toggle here instead of a whole quiz screen. */}
      {!opponent && onPopulationChange && (
        <div className="w-full">
          <div className="flex items-baseline justify-between">
            <p className="eyebrow">Ranked against</p>
            <p className="text-[13px] text-textmut">{POP_LABEL[result.input.population]}</p>
          </div>
          <div role="radiogroup" aria-label="Compare me against" className="mt-2 grid grid-cols-3 gap-1 rounded-sm border border-line bg-surface p-1">
            {POP_OPTIONS.map((o) => {
              const on = o.value === result.input.population;
              return (
                <button
                  key={o.value}
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPop(o.value)}
                  className={
                    'rounded-sm py-2 text-[14px] font-semibold transition-colors ' +
                    (on ? 'bg-accent text-ink' : 'text-textmut hover:text-text')
                  }
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      </div>

      <div className="flex w-full flex-col items-center gap-6">
      {!viewer && !opponent && <WrappedBand from="result" nowQ={encodeResult(result)} />}
      {!viewer && !opponent && <AccountNudge />}

      {!(viewer && opponent) && arch && (
        <section className="flex w-full flex-col gap-4 pt-2" aria-labelledby="meaning-h">
          <h2 id="meaning-h" className="eyebrow">
            {viewer ? arch.name : `Why you're ${withArticle(arch.name)}`}
          </h2>
          <p className="-mt-1 text-[16px] leading-relaxed text-text2">{arch.description}</p>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-1.5 border-y border-line py-4">
            <dt className="eyebrow">Flex</dt>
            <dt className="eyebrow">Flaw</dt>
            <dd className="text-[14px] font-semibold leading-snug text-text">{arch.flex}</dd>
            <dd className="text-[14px] font-semibold leading-snug text-text">{arch.flaw}</dd>
          </dl>
          <Link
            to={`/types/${typeSlug(arch.rival)}`}
            className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-textmut"
          >
            <TypeMark signature={ARCHETYPES[arch.rival].signature} color={ARCHETYPES[arch.rival].light} size={24} />
            <span className="min-w-0 flex-1 text-[14px] text-text2">
              Natural rival
              <span className="font-display block text-[23px] font-semibold leading-none text-text">{ARCHETYPES[arch.rival].name}</span>
            </span>
            <span className="text-[13px] font-semibold text-textmut">{viewer ? 'About' : 'Find one'}</span>
          </Link>
        </section>
      )}

      {!viewer && !opponent && <DivisionPanel result={result} source="result" />}
      {!opponent && <DnaPanel result={result} source="result" />}
      {!viewer && !opponent && <SimulatorLink q={encodeResult(result)} from="result" />}
      {!viewer && !opponent && <RoadToType result={result} source="result" />}
      {!viewer && !opponent && <ClubsPanel result={result} />}

      <details className="w-full rounded-2xl border border-line bg-surface px-4 py-3">
        <summary className="cursor-pointer text-[15px] font-semibold text-text2">How is this calculated?</summary>
        <div className="mt-2 flex flex-col gap-2 text-[14px] leading-relaxed text-text2">
          <p>
            Each set becomes an estimated one-rep max (Epley formula), divided by your bodyweight, then age-adjusted
            toward peak-age strength. That ratio is placed on published bodyweight strength standards for your sex to
            get a percentile per lift.
          </p>
          <p>
            Your headline percentile is the average across your ranked lifts; the Strength Score is that percentile
            × 10 (0–1000). Tiers: Novice from the 20th percentile, Intermediate 50th, Advanced 80th, Elite 95th, World
            Class 99th.
          </p>
          <p>
            Your type comes from compound lifts only: how your upper-body lifts compare with your lower-body lifts,
            and whether one lift stands far above the rest. <Link to="/types" className="font-semibold text-text underline-offset-4 hover:underline">See all ten</Link>.
          </p>
          <p>
            <Link to="/faq" className="font-semibold text-text underline-offset-4 hover:underline">More answers</Link> on kg vs lb, estimated maxes and your data.
          </p>
        </div>
      </details>

      <div className="flex w-full items-center justify-center gap-6 pt-1">
        {viewer && (
          <button onClick={viewer.onFindMine} className="text-[15px] font-semibold text-text2 underline-offset-4 hover:text-text hover:underline">
            Get my own type
          </button>
        )}
        {onEdit && (
          <button onClick={onEdit} className="text-[15px] font-semibold text-text2 underline-offset-4 hover:text-text hover:underline">
            Edit my lifts
          </button>
        )}
        {!viewer && (
          <button onClick={rankAgain} className="text-[15px] text-textmut underline-offset-4 hover:text-text hover:underline">
            Start over
          </button>
        )}
      </div>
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
