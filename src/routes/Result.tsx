import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  decodeResult,
  decodeOpponent,
  encodeResult,
  isChallenge,
  isOwn,
  withPopulation,
} from '../lib/share';
import { repopulate, topPercent, type IronRankResult } from '../lib/result';
import { ARCHETYPES, withArticle } from '../data/archetypes';
import { ResultView } from '../components/ResultView';
import { ChallengeView } from '../components/ChallengeView';
import { SiteShell } from '../components/SiteShell';
import { PrimaryButton } from '../components/ui';
import { trackEvent } from '../lib/analytics';
import { resultEventProps } from '../lib/analytics-result';
import { goToLanding, goToQuiz, stashChallenger, takeChallenger } from '../lib/nav';
import { clearPersisted, persist, stateFromInput } from '../state/quizReducer';
import { saveHistory } from '../lib/history-results';
import type { Population } from '../data/standards';

/**
 * /r links. Rebuilds the card from URL params (authoritative recompute) and
 * frames it by whose it is:
 *  - your own result (refresh, Back/Forward)        → full result view + share
 *  - a head-to-head where YOU are the rival         → the matchup from your side
 *  - a `c=1` challenge                              → "beat this" invitation
 *  - any other link (incl. your own on another app/device, which we can't
 *    recognise) → the full card or matchup, read-only, with a "find yours" CTA
 */
export function Result({ onStartQuiz }: { onStartQuiz: () => void }) {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const decoded = useMemo(() => decodeResult(params), [params]);
  const opp = useMemo(() => decodeOpponent(params), [params]);

  const mine = isOwn(decoded?.input);
  // A verdict sent back to you: the link is theirs, the `vs` side is yours.
  const flipped = !mine && !!opp && isOwn(opp.input);
  const challengeMode = !!decoded && !mine && !flipped && isChallenge(params);
  const viewer = !mine && !flipped && !challengeMode;

  const [result, setResult] = useState(flipped ? opp : decoded);
  const opponent = flipped ? decoded : opp;

  const fired = useRef(false);
  useEffect(() => {
    if (result && !fired.current) {
      fired.current = true;
      trackEvent('result_viewed', {
        ...resultEventProps(result),
        source: mine
          ? 'own_revisit'
          : flipped
            ? 'verdict_received'
            : isChallenge(params)
              ? 'challenge_link'
              : 'shared_link',
      });
    }
  }, [result, mine, flipped, params]);

  const changePopulation = useCallback(
    (population: Population) => {
      if (!result) return;
      const r = repopulate(result, population);
      setResult(r);
      if (mine) saveHistory(r);
      window.history.replaceState({}, '', withPopulation(params, r));
    },
    [result, params, mine],
  );

  const editLifts = () => {
    if (!result) return;
    trackEvent('edit_lifts_clicked', { previous_strength_score: result.composite.strengthScore });
    persist(stateFromInput(result.input));
    // Keep the rival so the re-reveal is still a head-to-head.
    if (opponent) stashChallenger(encodeResult(opponent));
    goToQuiz(1);
  };

  if (!result) {
    return (
      <SiteShell tab={null}>
        <div className="flex flex-col items-start gap-5 pt-16">
          <p className="eyebrow">Broken link</p>
          <h1 className="font-display text-[56px] font-extrabold uppercase leading-[0.88] text-text">That card didn't load.</h1>
          <p className="text-text2">The link is broken or incomplete. Ask for it again, or get your own.</p>
          <div className="w-full max-w-[280px]">
            <PrimaryButton onClick={goToLanding}>Get my type</PrimaryButton>
          </div>
        </div>
      </SiteShell>
    );
  }

  // Someone else's card → invitation to take the test (and compare).
  if (challengeMode) {
    const takeTest = () => {
      stashChallenger(encodeResult(result));
      onStartQuiz();
    };
    return (
      <SiteShell tab={null} hideCta>
        <main className="py-6">
          <ChallengeView
            challenger={result}
            dared
            onTakeTest={takeTest}
            onJustRank={() => {
              trackEvent('challenge_declined_rank_solo', {});
              takeChallenger(); // drop any stale stash so no head-to-head is attached
              onStartQuiz();
            }}
          />
        </main>
      </SiteShell>
    );
  }

  return (
    <SiteShell tab={mine ? 'me' : null} hideCta={!viewer}>
      <main className="py-6">
        {viewer && <ViewerIntro result={result} opponent={opponent} />}
        <ResultView
          viewer={viewer ? {
            onFindMine: () => {
              trackEvent('viewer_find_mine_clicked', { has_opponent: !!opponent });
              // Compare against the person whose card this is.
              stashChallenger(encodeResult(result));
              onStartQuiz();
            },
          } : undefined}
          result={result}
          opponent={opponent}
          onStartOver={() => {
            clearPersisted();
            goToQuiz(0);
          }}
          onEdit={mine ? editLifts : undefined}
          onPopulationChange={mine ? changePopulation : undefined}
          animate={false}
        />
      </main>
    </SiteShell>
  );
}

/** One line above someone else's card, so it reads as theirs, not yours. */
function ViewerIntro({ result, opponent }: { result: IronRankResult; opponent: IronRankResult | null }) {
  const arch = result.archetype ? ARCHETYPES[result.archetype.id] : null;
  return (
    <div className="mb-6">
      <p className="eyebrow">{opponent ? 'A Caliber head-to-head' : 'Someone shared their Caliber'}</p>
      <h1 className="font-display mt-2 text-[44px] font-extrabold uppercase leading-[0.9] text-text">
        {opponent
          ? 'Who’s actually stronger?'
          : `They’re ${arch ? withArticle(arch.name) : topPercent(result.composite.overallPct)}. What are you?`}
      </h1>
    </div>
  );
}
