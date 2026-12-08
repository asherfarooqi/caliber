import { useEffect, useRef } from 'react';
import type { IronRankResult } from '../lib/result';
import { topPercent } from '../lib/result';
import { ARCHETYPES, withArticle } from '../data/archetypes';
import { trackEvent } from '../lib/analytics';
import { shareEventProps } from '../lib/analytics-result';
import { ResultCard, CARD_WIDTH } from './ResultCard';
import { FitWidth } from './FitWidth';
import { primaryCls } from './ui';

/**
 * What a friend sees when they open a "Challenge a friend" link. The challenger's
 * card is shown up front, framed as a dare, with one obvious response: take the
 * test and beat it. Pure URL-state — the challenger's result came in the link.
 */
export function ChallengeView({
  challenger,
  dared = true,
  onTakeTest,
  onJustRank,
}: {
  challenger: IronRankResult;
  /** true for a "beat this" link; false for a plain result someone passed along. */
  dared?: boolean;
  onTakeTest: () => void;
  onJustRank: () => void;
}) {
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    trackEvent('challenge_viewed', { ...shareEventProps(challenger), dared });
  }, [challenger, dared]);

  const arch = challenger.archetype ? ARCHETYPES[challenger.archetype.id] : null;
  const score = challenger.composite.strengthScore;
  const top = topPercent(challenger.composite.overallPct);

  const take = () => {
    trackEvent('take_challenge_clicked', shareEventProps(challenger));
    onTakeTest();
  };

  return (
    <div className="flex w-full flex-col items-center">
      <p className="eyebrow mt-2">{dared ? 'You’ve been challenged' : 'Someone shared their Caliber'}</p>
      <h1 className="font-display mt-2 text-center text-[44px] font-extrabold uppercase leading-[0.9] text-text">
        {dared
          ? `${arch ? withArticle(arch.name, true) : 'They'} says beat this.`
          : `They’re ${arch ? withArticle(arch.name) : top}. What are you?`}
      </h1>
      <p className="mt-2 text-center text-[15px] text-text2">
        Score <span className="tnum font-semibold text-text">{score}</span> · {top}. Enter your lifts
        and see who comes out on top.
      </p>

      <div className="mt-5 w-full">
        <button onClick={take} className={primaryCls} style={{ minHeight: 56 }}>
          {dared ? 'Take the test and beat this' : 'Find my type and compare'}
        </button>
        <p className="mt-2 text-center text-[13px] text-text2">Free · No signup · Two quick screens</p>
      </div>

      <div className="mt-6 w-full">
        <FitWidth width={CARD_WIDTH}>
          <ResultCard result={challenger} animate={false} />
        </FitWidth>
      </div>

      <div className="mt-6 w-full">
        <button onClick={take} className={primaryCls} style={{ minHeight: 56 }}>
          {dared ? 'Take the test and beat this' : 'Find my type and compare'}
        </button>
        <p className="mt-2 text-center text-[13px] text-text2">Free · No signup · Two quick screens</p>
      </div>

      <button
        onClick={onJustRank}
        className="mt-3 mb-6 text-[15px] text-textmut underline-offset-4 transition-colors hover:text-text hover:underline"
      >
        Just rank myself, no comparison
      </button>
    </div>
  );
}
