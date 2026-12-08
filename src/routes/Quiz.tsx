import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QuizProvider, useQuiz } from '../state/QuizContext';
import { clearPersisted, isStepValid, parseNum, STEP_COUNT } from '../state/quizReducer';
import { trackEvent } from '../lib/analytics';
import { resultEventProps } from '../lib/analytics-result';
import { Progress } from '../components/Progress';
import { PrimaryButton, GhostButton } from '../components/ui';
import { Profile } from '../components/steps/Profile';
import { Lifts } from '../components/steps/Lifts';
import { Analyzing } from '../components/Analyzing';
import { ResultView } from '../components/ResultView';
import { Shell } from '../components/Shell';
import { buildResult, repopulate, resolveQuiz, type IronRankResult } from '../lib/result';
import { decodeResult, rememberOwn, resultPathVs } from '../lib/share';
import { navState, peekChallenger, pushQuizStep, takeChallenger } from '../lib/nav';
import type { Population } from '../data/standards';

const STEP_COMPONENTS = [Profile, Lifts];
const STEP_NAMES = ['profile', 'lifts'];

type Phase = 'quiz' | 'analyzing' | 'result';

/**
 * The 2-step funnel (you → lifts) + analyzing + result. Lazy-loaded by App.
 * Browser Back/Forward walk the steps; the draft survives refresh and edits.
 */
function QuizFlow() {
  const { state, dispatch } = useQuiz();
  const [phase, setPhase] = useState<Phase>('quiz');
  const [result, setResult] = useState<IronRankResult | null>(null);
  const [opponent, setOpponent] = useState<IronRankResult | null>(null);
  // True once this mount has pushed a step entry, so in-app Back can pop it.
  const pushed = useRef(false);

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    trackEvent('onboarding_started', {
      starting_step: STEP_NAMES[state.step],
      units: state.unit,
      resumed: state.step > 0 || state.sex !== null,
      via_challenge: !!peekChallenger(),
    });
  }, [state.step, state.unit, state.sex]);

  // Landed on the lifts step (refresh/history) without a valid profile? Start at 1.
  useEffect(() => {
    if (state.step > 0 && !isStepValid({ ...state, step: 0 })) {
      dispatch({ type: 'GOTO', step: 0 });
      window.history.replaceState({ cal: 'quiz', step: 0 }, '', '/');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Per-step view event → step-level drop-off in the funnel.
  useEffect(() => {
    if (phase === 'quiz') trackEvent('step_viewed', { step_name: STEP_NAMES[state.step], step_index: state.step });
  }, [phase, state.step]);

  // Browser Back/Forward between steps (and from the result back to the lifts).
  useEffect(() => {
    const onPop = () => {
      const nav = navState();
      if (nav.cal !== 'quiz') return; // App switches route
      setPhase('quiz');
      dispatch({ type: 'GOTO', step: nav.step ?? 0 });
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [dispatch]);

  const valid = useMemo(() => isStepValid(state), [state]);
  const isLast = state.step === STEP_COUNT - 1;
  const StepComp = STEP_COMPONENTS[state.step];

  const onContinue = () => {
    if (!valid) return;
    trackEvent('step_completed', {
      step_name: STEP_NAMES[state.step],
      step_index: state.step,
      units: state.unit,
      sex: state.sex ?? undefined,
      age: Number.isFinite(parseNum(state.age)) ? parseNum(state.age) : undefined,
    });
    if (isLast) {
      setPhase('analyzing');
      window.scrollTo(0, 0);
    } else {
      dispatch({ type: 'NEXT' });
      pushQuizStep(state.step + 1);
      pushed.current = true;
      window.scrollTo(0, 0);
    }
  };

  const onBack = () => {
    trackEvent('step_back', { from_step: STEP_NAMES[state.step] });
    if (pushed.current && navState().step === state.step) {
      window.history.back(); // popstate handler moves the step
    } else {
      const step = state.step - 1;
      dispatch({ type: 'GOTO', step });
      window.history.replaceState({ cal: 'quiz', step }, '', '/');
    }
  };

  const finishAnalyzing = () => {
    const input = resolveQuiz(state);
    if (!input) {
      setPhase('quiz');
      return;
    }
    const r = buildResult(input);
    // If this run was a response to a challenge, attach the challenger (consumed).
    const challengerEnc = takeChallenger();
    const opp = challengerEnc ? decodeResult(new URLSearchParams(challengerEnc)) : null;
    rememberOwn(input);
    setResult(r);
    setOpponent(opp);
    trackEvent('result_generated', { ...resultEventProps(r), source: opp ? 'challenge_response' : 'self' });
    // URL carries the result (+ head-to-head) so it's refresh-safe and shareable (§6.2).
    window.history.pushState({}, '', resultPathVs(r, opp));
    setPhase('result');
    window.scrollTo(0, 0);
  };

  const editLifts = () => {
    trackEvent('edit_lifts_clicked', result ? { previous_strength_score: result.composite.strengthScore } : {});
    setPhase('quiz');
    dispatch({ type: 'GOTO', step: 1 });
    pushQuizStep(1);
    pushed.current = false;
    window.scrollTo(0, 0);
  };

  const startOver = () => {
    clearPersisted();
    dispatch({ type: 'RESET' });
    setResult(null);
    setOpponent(null);
    window.history.pushState({ cal: 'quiz', step: 0 }, '', '/');
    pushed.current = false;
    setPhase('quiz');
    window.scrollTo(0, 0);
  };

  const changePopulation = useCallback(
    (population: Population) => {
      if (!result) return;
      const r = repopulate(result, population);
      dispatch({ type: 'SET_POPULATION', population });
      setResult(r);
      window.history.replaceState({}, '', resultPathVs(r, opponent));
    },
    [result, opponent, dispatch],
  );

  if (phase === 'analyzing') {
    return (
      <Shell>
        <Analyzing onDone={finishAnalyzing} />
      </Shell>
    );
  }

  if (phase === 'result' && result) {
    return (
      <Shell>
        <div className="pt-4 pb-10">
          <ResultView
            result={result}
            opponent={opponent}
            onStartOver={startOver}
            onEdit={editLifts}
            onPopulationChange={changePopulation}
          />
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="pt-3">
        <Progress step={state.step} total={STEP_COUNT} />
      </div>

      {/* pb clears the sticky footer so the last lift card is never covered. */}
      <main className="flex-1 pt-6 pb-28">
        <StepComp />
      </main>

      <div className="sticky bottom-0 -mx-5 border-t border-line bg-bg/95 px-5 pt-4 backdrop-blur pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex gap-2.5">
          {state.step > 0 && <GhostButton onClick={onBack}>Back</GhostButton>}
          <PrimaryButton onClick={onContinue} disabled={!valid}>
            {isLast ? 'Reveal my type →' : 'Continue'}
          </PrimaryButton>
        </div>
      </div>
    </Shell>
  );
}

export default function Quiz() {
  return (
    <QuizProvider initialStep={navState().step}>
      <QuizFlow />
    </QuizProvider>
  );
}
