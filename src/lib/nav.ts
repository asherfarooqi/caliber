/**
 * Tiny SPA navigation. App derives its route from the URL + history.state and
 * listens for popstate, so the browser's own Back/Forward buttons move through
 * landing → profile → lifts → result without leaving the site or losing input.
 *
 * Quiz screens live on "/test" with `history.state = { cal: 'quiz', step }`
 * (history.state survives reloads, so a refresh keeps the step).
 */
export interface NavState {
  cal?: 'quiz';
  step?: number;
  /** The quiz step this entry was pushed from — lets in-app Back pop it. */
  from?: number;
}

export const QUIZ_PATH = '/test';

export function navState(): NavState {
  try {
    return (window.history.state as NavState) ?? {};
  } catch {
    return {};
  }
}

function notify() {
  window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }));
}

export function goToLanding(): void {
  takeChallenger(); // leaving the funnel abandons any pending challenge
  window.history.pushState({}, '', '/');
  notify();
  window.scrollTo(0, 0);
}

/** Enter (or re-enter) the quiz at a step; adds a history entry. */
export function goToQuiz(step = 0): void {
  window.history.pushState({ cal: 'quiz', step } satisfies NavState, '', QUIZ_PATH);
  notify();
  window.scrollTo(0, 0);
}

/** Advance to a quiz step without leaving the quiz route (no popstate). */
export function pushQuizStep(step: number, from?: number): void {
  window.history.pushState({ cal: 'quiz', step, from } satisfies NavState, '', QUIZ_PATH);
}

/**
 * Session bridge for the challenge loop: when someone accepts a challenge we stash
 * the challenger's encoded result, and the funnel reads (and consumes) it on
 * finish to render the head-to-head. Kept out of the URL so it survives the
 * multi-step quiz; the result URL then carries it via `vs` for shareability.
 */
const CHALLENGER_KEY = 'caliber_challenger';

export function stashChallenger(encoded: string): void {
  try {
    sessionStorage.setItem(CHALLENGER_KEY, encoded);
  } catch {
    /* private mode / no storage — challenge just won't compare, still ranks */
  }
}

/** Read and clear the stashed challenger (consume-once). */
export function takeChallenger(): string | null {
  try {
    const v = sessionStorage.getItem(CHALLENGER_KEY);
    if (v) sessionStorage.removeItem(CHALLENGER_KEY);
    return v;
  } catch {
    return null;
  }
}

/** Peek without consuming (so a refresh mid-quiz keeps the challenge). */
export function peekChallenger(): string | null {
  try {
    return sessionStorage.getItem(CHALLENGER_KEY);
  } catch {
    return null;
  }
}
